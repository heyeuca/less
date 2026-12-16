#!/usr/bin/env node
// Compare a rendered page before and after a less edit.
//
//   node render.mjs measure TARGET SNAPSHOT   before editing: writes SNAPSHOT (JSON)
//   node render.mjs compare SNAPSHOT TARGET   after editing: prints findings
//
// TARGET is an HTML file or a URL (a dev server for JSX or Tailwind). Needs Playwright in the
// project it runs from; without it, prints one line and exits 0. @axe-core/playwright is used
// when present. Exits 1 only for FIX items:
//
//   FIX     a new accessibility violation, a lost focus ring, a target under 24px,
//           sideways scrolling at 320px, text over content with no opaque fill or blur
//   CHECK   a control that is gone (fine if you meant to remove it);
//           a block that is emptier than before (space kept for removed content);
//           a word, color, or font the page did not have
//
// It measures two widths of one static load. A clean report is not proof the page is right.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';

const VIEWPORTS = [{ width: 1280, height: 800 }, { width: 320, height: 640 }];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];
const INTERACTIVE = /^(button|link|textbox|searchbox|checkbox|radio|combobox|slider|spinbutton|switch|tab|menuitem|option|listbox)$/;
const MIN_BLUR = 4;    // smallest backdrop blur (px) accepted in place of an opaque fill
const BAND = 120;      // a block must gain this much empty height (px) to be reported,
const HALF = 0.5;      // and go from at least half covered to less than half covered
const MIN_BLOCK = 160; // blocks shorter than this are not measured

// Playwright belongs to the user's project, not to the skill.
export async function tools(from = process.cwd()) {
  const require = createRequire(resolve(from, 'package.json'));
  const load = async name => { try { return await import(pathToFileURL(require.resolve(name)).href); } catch { return null; } };
  const playwright = await load('playwright');
  const axe = await load('@axe-core/playwright');
  return { chromium: playwright?.chromium ?? playwright?.default?.chromium, AxeBuilder: axe?.AxeBuilder ?? axe?.default?.AxeBuilder ?? axe?.default };
}

const address = target => /^https?:\/\//.test(target) ? target : pathToFileURL(resolve(target)).href;

async function measureOne(page, AxeBuilder, load) {
  await page.mouse.move(-1, -1);
  await load(page);
  // Scroll through the page once so content revealed on scroll is showing, then let entrance
  // animations settle (infinite ones are capped at 2 s).
  await page.evaluate(async () => {
    const root = document.documentElement, step = Math.max(200, innerHeight / 2);
    for (let y = 0; y < root.scrollHeight; y += step) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise(r => requestAnimationFrame(() => setTimeout(r, 20)));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))), new Promise(r => setTimeout(r, 2000))]));
  // A violation is named by its rule and the element's text, not its selector: removing a sibling
  // changes the selector of an element nobody touched.
  let axe = null;
  if (AxeBuilder) {
    const found = (await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations
      .flatMap(v => v.nodes.map(n => ({ rule: v.id, selector: n.target.join(' ') })));
    axe = await page.evaluate(found => found.map(({ rule, selector }) => {
      let text = '';
      try { text = (document.querySelector(selector)?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60); } catch {}
      return { key: rule + ' ' + (text ? `"${text}"` : selector), selector };
    }), found);
  }
  const nodes = (await page.locator('body').ariaSnapshot()).split('\n')
    .map(l => l.match(/^\s*- (\w+)(?: "([^"]*)")?/)).filter(m => m && INTERACTIVE.test(m[1])).map(m => `${m[1]} "${m[2] || ''}"`);
  const focus = [];
  const els = page.locator('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])');
  for (let i = 0; i < await els.count(); i++) {
    const el = els.nth(i);
    if (!(await el.isVisible())) continue;
    const key = await el.evaluate(e => e.tagName + ' ' + (e.getAttribute('aria-label') || e.textContent || e.id).trim().replace(/\s+/g, ' ').slice(0, 60));
    const box = await el.boundingBox();
    if (!box) continue;
    // An outline with style none or zero width is invisible, whatever its width and color.
    const style = () => el.evaluate(e => { const s = getComputedStyle(e);
      const outline = s.outlineStyle === 'none' || parseFloat(s.outlineWidth) === 0 ? 'none' : [s.outlineStyle, s.outlineWidth, s.outlineColor].join(' ');
      return [outline, s.boxShadow, s.borderColor].join('|'); });
    const plain = await style();
    await page.keyboard.press('Tab'); // makes :focus-visible apply
    await el.focus();
    const ring = (await style()) !== plain;
    await el.evaluate(e => e.blur());
    focus.push({ key, ring, target: Math.min(box.width, box.height) >= 24, height: Math.round(box.height) });
  }
  const reflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  // In-flow children that end to the right of the box holding them: a row squeezed past its container.
  const spill = await page.evaluate(() => {
    const plain = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.classList[0] ? '.' + e.classList[0] : '');
    const out = new Set();
    for (const e of document.querySelectorAll('body *')) {
      const p = e.parentElement;
      const es = getComputedStyle(e);
      // A rotated box measures wider than it is laid out.
      if (p === document.body || !e.checkVisibility() || !/^(static|relative)$/.test(es.position) || es.transform !== 'none') continue;
      const ps = getComputedStyle(p);
      if (ps.overflowX !== 'visible' || ps.display === 'inline') continue;
      const box = e.getBoundingClientRect();
      if (box.width && box.right > p.getBoundingClientRect().right + 2) out.add(`${plain(e)} in ${plain(p)}`);
    }
    return [...out];
  });
  // Text on a fixed or sticky element is legible when its fill is opaque or it blurs what is behind it.
  const overlays = await page.evaluate(minBlur => {
    const root = document.documentElement, saved = [root.style.scrollBehavior, document.body.style.scrollBehavior];
    root.style.scrollBehavior = document.body.style.scrollBehavior = 'auto';
    const jump = y => window.scrollTo({ top: Math.max(0, Math.min(y, root.scrollHeight - root.clientHeight)), behavior: 'instant' });
    const out = [];
    for (const e of document.querySelectorAll('body *')) {
      const s = getComputedStyle(e);
      if (!['fixed', 'sticky'].includes(s.position) || !e.innerText.trim()) continue;
      const texts = [...document.querySelectorAll('body *')].filter(u => !e.contains(u) && !u.contains(e)
        && [...u.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).slice(0, 50);
      const overlaps = texts.some(u => {
        jump(u.getBoundingClientRect().top + scrollY - e.offsetHeight / 2);
        const r = e.getBoundingClientRect(), t = u.getBoundingClientRect();
        return t.top < r.bottom && t.bottom > r.top && t.left < r.right && t.right > r.left;
      });
      const alpha = (s.backgroundColor.match(/(?:rgba\([^)]*,\s*|\/\s*)([\d.]+)\)/) || [, 1])[1] * s.opacity;
      const blur = Math.max(0, ...[...s.backdropFilter.matchAll(/blur\(([\d.]+)px\)/g)].map(m => +m[1]));
      jump(0);
      const rect = e.getBoundingClientRect();
      out.push({ key: e.tagName + ' ' + e.innerText.replace(/\s+/g, ' ').trim().slice(0, 40), tag: e.tagName,
        top: rect.top, bottom: rect.bottom, width: rect.width, seeThrough: overlaps && !(alpha >= 0.99 || blur >= minBlur) });
    }
    [root.style.scrollBehavior, document.body.style.scrollBehavior] = saved;
    return out;
  }, MIN_BLUR);
  // Height of each block that visible content inside it leaves uncovered. Content is text, media, controls, and painted elements with no text
  // of their own (a drawn illustration); a background behind text is not content. Only what a
  // visitor sees counts, and space between pieces of content counts as empty like space around it.
  const blocks = await page.evaluate(minBlock => {
    const seen = {}, out = [];
    for (const e of document.querySelectorAll('header,main,section,article,aside,footer,nav,div,form,ul,ol')) {
      const box = e.getBoundingClientRect();
      if (box.height < minBlock || !e.checkVisibility()) continue;
      const spans = [];
      const add = (r, el) => {
        if (!r.width || !r.height || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
        let top = Math.max(r.top, box.top), bottom = Math.min(r.bottom, box.bottom);
        for (let a = el; a && a !== e; a = a.parentElement) {
          const s = getComputedStyle(a);
          if (s.overflowX !== 'visible' || s.overflowY !== 'visible') {
            const c = a.getBoundingClientRect();
            top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom);
          }
        }
        if (bottom > top) spans.push([top, bottom]);
      };
      const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) add(r, n.parentElement);
      }
      for (const m of e.querySelectorAll('*')) {
        const s = getComputedStyle(m);
        const painted = !m.innerText?.trim() && (/url\(|gradient\(/.test(s.backgroundImage)
          || !/^(rgba\(.*,\s*0\)|transparent)$/.test(s.backgroundColor));
        if (painted || m.matches('img,svg,video,canvas,iframe,input,select,textarea,button')) add(m.getBoundingClientRect(), m);
      }
      spans.sort((x, y) => x[0] - y[0]);
      let covered = 0;
      if (spans.length) {
        let [top, bottom] = spans[0];
        for (const [t, b] of spans.slice(1)) {
          if (t > bottom) { covered += bottom - top; [top, bottom] = [t, b]; } else bottom = Math.max(bottom, b);
        }
        covered += bottom - top;
      }
      // Named by its first heading when it has one, so removing a sibling doesn't shift the match.
      const heading = e.querySelector('h1,h2,h3,h4,h5,h6')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 40);
      const plain = e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.classList[0] ? '.' + e.classList[0] : '');
      const name = plain + (heading ? ` "${heading}"` : '');
      seen[name] = (seen[name] || 0) + 1;
      const depth = (() => { let d = 0; for (let a = e; a; a = a.parentElement) d++; return d; })();
      out.push({ key: name + (seen[name] > 1 ? `:${seen[name]}` : ''), plain, depth, height: Math.round(box.height), empty: Math.round(box.height - covered) });
    }
    return out;
  }, MIN_BLOCK);
  // What the page is made of: its words, colors, and font families. The before page counts hidden
  // text too, so moving a label out of a closed menu is not an addition.
  const made = await page.evaluate(() => {
    const tokens = t => [...new Set((t.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’.,:-]*/gu) || []).map(w => w.replace(/[.,:'’-]+$/, '')))];
    // Text nodes are joined with spaces: textContent runs "Filling" and "$180" together.
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let all = document.body.innerText;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!n.parentElement.closest('script,style,noscript,template')) all += ' ' + n.textContent;
    const labels = [...document.querySelectorAll('[aria-label],[alt],[title]')].map(e => [e.getAttribute('aria-label'), e.getAttribute('alt'), e.getAttribute('title')].join(' ')).join(' ');
    const colors = new Set(), fonts = new Set();
    const rgb = v => (v.match(/rgba?\([^)]*\)|color\([^)]*\)|oklch\([^)]*\)/g) || []).filter(c => !/^rgba\([^)]*,\s*0\)$|\/\s*0\)$/.test(c));
    for (const e of document.querySelectorAll('body, body *')) {
      if (!e.checkVisibility()) continue;
      const s = getComputedStyle(e), own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (own) { rgb(s.color).forEach(c => colors.add(c)); fonts.add(s.fontFamily.split(',')[0].trim().replace(/["']/g, '').toLowerCase()); }
      rgb(s.backgroundColor + ' ' + s.backgroundImage).forEach(c => colors.add(c));
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) if (parseFloat(s[`border${side}Width`]) > 0 && s[`border${side}Style`] !== 'none') rgb(s[`border${side}Color`]).forEach(c => colors.add(c));
    }
    return { words: tokens(document.body.innerText), allWords: tokens(all + ' ' + labels), colors: [...colors], fonts: [...fonts] };
  });
  return { axe, nodes, focus, reflow, overlays, blocks, made, spill };
}

// load(page) puts the page in place: goto for a target, setContent for a string.
export async function measure(browser, AxeBuilder, load) {
  const out = {};
  for (const viewport of VIEWPORTS) {
    const context = await browser.newContext({ viewport }), page = await context.newPage();
    out[viewport.width] = await measureOne(page, AxeBuilder, load);
    await context.close();
  }
  return out;
}

export function compare(before, after) {
  const fix = new Set(), check = new Set();
  // A violation is old if the before page had it at either width, under the same text or the same
  // selector: an edit can change one of the two, and content revealed on scroll may be measured at
  // one width and not the other.
  const old = Object.values(before).flatMap(m => m.axe || []);
  const known = v => old.some(p => p.key === v.key || (p.selector === v.selector && p.key.split(' ')[0] === v.key.split(' ')[0]));
  for (const width of Object.keys(before)) {
    const b = before[width], a = after[width];
    if (b.axe && a.axe) for (const v of a.axe) if (!known(v))
      fix.add(`New accessibility violation: ${v.key} (${v.selector})`);
    for (const n of b.nodes) if (!a.nodes.includes(n)) check.add(`Control is gone: ${n}`);
    // Two controls with the same text can't be told apart, so only a name used once on each page is compared.
    const single = (list, key) => list.filter(x => x.key === key).length === 1;
    // A label that wrapped or an icon that lost its size makes a control much taller. Controls
    // sharing a name are paired in order when both pages have as many.
    for (const key of new Set(b.focus.map(f => f.key))) {
      const was = b.focus.filter(f => f.key === key), now = a.focus.filter(f => f.key === key);
      if (was.length === now.length) was.forEach((f, i) => {
        if (f.height && now[i].height >= 1.4 * f.height && now[i].height - f.height >= 16) check.add(`Control is now ${now[i].height}px tall (was ${f.height}px) at ${width}px wide: ${key}`);
      });
    }
    for (const f of b.focus) {
      if (!single(b.focus, f.key) || !single(a.focus, f.key)) continue;
      const g = a.focus.find(x => x.key === f.key);
      if (f.ring && !g.ring) fix.add(`Focus ring lost: ${f.key}`);
      if (f.target && !g.target) fix.add(`Target is now under 24px: ${f.key}`);
    }
    if (width === '320' && b.reflow && !a.reflow) fix.add('Page now scrolls sideways at 320px');
    // An overlay that was already see-through is not new, whatever its text is now: it is matched by
    // tag and place (top or bottom edge and width within 16 px).
    const near = (x, y) => Math.abs(x - y) <= 16;
    for (const o of a.overlays) if (o.seeThrough && !b.overlays.some(p => p.seeThrough && p.tag === o.tag
      && (near(p.top, o.top) || near(p.bottom, o.bottom)) && near(p.width, o.width)))
      fix.add(`Text over content has no opaque fill or blur: ${o.key}`);
    // Report the innermost block that grew emptier, not every wrapper around it.
    // Padding and gaps are part of a block's empty height, so a block that was already sparse, or
    // that is still mostly content, is left alone.
    // A block whose heading changed is still matched when its tag and id or class occur once on each page.
    const once = (blocks, plain) => blocks.filter(p => p.plain === plain).length === 1;
    // A numbered key ("div.wrap:3") counts blocks of one name in order, so it only matches while both
    // pages have the same number of them.
    const base = key => key.replace(/:\d+$/, '');
    const same = key => a.blocks.filter(p => base(p.key) === base(key)).length === b.blocks.filter(p => base(p.key) === base(key)).length;
    const match = x => (same(x.key) ? b.blocks.find(p => p.key === x.key) : undefined)
      ?? (once(a.blocks, x.plain) && once(b.blocks, x.plain) ? b.blocks.find(p => p.plain === x.plain) : undefined);
    const grew = a.blocks.filter(x => {
      const y = match(x);
      return y && x.empty - y.empty >= BAND && y.empty <= HALF * y.height && x.empty > HALF * x.height;
    });
    const deepest = Math.max(0, ...grew.map(x => x.depth));
    for (const x of grew.filter(x => x.depth === deepest)) {
      const y = match(x);
      check.add(`${x.key} is ${x.height}px tall with ${x.empty}px empty (was ${y.empty}px empty) at ${width}px wide`);
    }
    if (b.spill && a.spill) for (const key of a.spill) if (!b.spill.includes(key)) fix.add(`${key} now runs past its container at ${width}px wide`);
  }
  // Reducing adds nothing: a word, color, or font the before page did not have at either width.
  const had = key => new Set(Object.values(before).flatMap(m => m.made?.[key] || []));
  const now = key => [...new Set(Object.values(after).flatMap(m => m.made?.[key] || []))];
  if (Object.values(before).every(m => m.made)) {
    const words = now('words').filter(w => !had('allWords').has(w));
    if (words.length) check.add(`Words the page did not have: ${words.slice(0, 20).join(', ')}${words.length > 20 ? ', …' : ''}`);
    const colors = now('colors').filter(c => !had('colors').has(c));
    if (colors.length) check.add(`Colors the page did not have: ${colors.slice(0, 8).join(' ')}`);
    const fonts = now('fonts').filter(f => !had('fonts').has(f));
    if (fonts.length) check.add(`Fonts the page did not have: ${fonts.join(', ')}`);
  }
  return { fix: [...fix], check: [...check] };
}

async function main([command, first, second]) {
  if (!['measure', 'compare'].includes(command) || !first || !second) {
    console.log('usage: node render.mjs measure TARGET SNAPSHOT | compare SNAPSHOT TARGET');
    return 2;
  }
  const target = command === 'measure' ? first : second;
  // Look where the command ran, then beside the page: an agent often runs this from the skill's folder.
  let { chromium, AxeBuilder } = await tools();
  if (!chromium && !/^https?:\/\//.test(target)) ({ chromium, AxeBuilder } = await tools(dirname(resolve(target))));
  if (!chromium) { console.log('render check skipped: Playwright is not installed in this project'); return 0; }
  if (!/^https?:\/\//.test(target) && !existsSync(target)) { console.log(`no such file: ${target}`); return 2; }
  let browser;
  try { browser = await chromium.launch(); } catch { console.log('render check skipped: Playwright has no browser installed'); return 0; }
  try {
    const now = await measure(browser, AxeBuilder, page => page.goto(address(target), { waitUntil: 'load' }));
    if (command === 'measure') { writeFileSync(second, JSON.stringify(now) + '\n'); return 0; }
    const { fix, check } = compare(JSON.parse(readFileSync(first, 'utf8')), now);
    for (const line of fix) console.log('FIX   ' + line);
    for (const line of check) console.log('CHECK ' + line);
    return fix.length ? 1 : 0;
  } finally { await browser.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exit(await main(process.argv.slice(2)));
