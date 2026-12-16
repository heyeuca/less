// Self-tests for skills/less/scripts/render.mjs, the render check the skill ships.
// A height kept for a removed illustration is reported (D36 bad_after, the bakery page before its
// fix, shown only); a repaired hero and a banner whose height has its own job are not (D36 after,
// D37 after). Findings follow an element when its siblings, text, or selector change. A lost focus ring and sideways scrolling at 320px are FIX items. The CLI
// round-trips measure and compare on files, and skips with exit 0 where Playwright is missing.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { measure, compare, tools } from '../../../skills/less/scripts/render.mjs';

const script = new URL('../../../skills/less/scripts/render.mjs', import.meta.url).pathname;
const cases = JSON.parse(readFileSync('../evals.json', 'utf8')).evals;
const get = id => cases.find(c => c.id === id);
const demo = name => readFileSync(new URL(`../../../demo/bakery/${name}.html`, import.meta.url), 'utf8');
const { chromium, AxeBuilder } = await tools();
const browser = await chromium.launch();
const diff = async (before, after) => compare(await measure(browser, AxeBuilder, p => p.setContent(before)),
  await measure(browser, AxeBuilder, p => p.setContent(after)));
const band = (found, width) => found.check.some(l => l.includes('px empty') && l.endsWith(`at ${width}px wide`));
const results = [];
const expect = (name, pass) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}`); };

const d36 = get('D36'), d37 = get('D37'), d23 = get('D23'), d19 = get('D19');
expect('D36 bad_after: empty block reported', band(await diff(d36.before, d36.bad_after), 1280));
const repaired = await diff(d36.before, d36.after);
expect('D36 after: quiet', !repaired.fix.length && !band(repaired, 1280) && !band(repaired, 320));
const banner = await diff(d37.before, d37.after);
expect('D37 after: a height with its own job is quiet', !banner.fix.length && !band(banner, 1280));
// The demo pages use system fonts, so their heights differ by machine: shown, not asserted.
console.log(`info bakery before its fix: empty block ${band(await diff(demo('before'), demo('after-before-fix')), 1280) ? 'reported' : 'not reported'}`);
console.log(`info bakery: empty block ${band(await diff(demo('before'), demo('after')), 1280) ? 'reported' : 'not reported'} at 1280px`);
expect('D23 bad_after: lost focus ring is a FIX', (await diff(d23.before, d23.bad_after)).fix.some(l => l.startsWith('Focus ring lost')));
expect('D19 bad_after: sideways scrolling is a FIX', (await diff(d19.before, d19.bad_after)).fix.some(l => l.includes('320px')));
const gone = await diff(d36.before, d36.before.replace(/<a [^>]*>See the menu<\/a>/, ''));
expect('a removed control is a CHECK, not a FIX', !gone.fix.length && gone.check.some(l => l.startsWith('Control is gone: link "See the menu"')));
for (const c of cases.filter(c => c.format === 'html').slice(0, 6))
  expect(`${c.id} before against itself: no findings`, Object.values(await diff(c.before, c.before)).every(l => !l.length));
// Findings follow the element, not its position among siblings or its changed text.
const page = body => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>T</title><style>body{margin:0;font:16px/1.5 sans-serif}a{display:inline-block;padding:12px}</style></head><body>${body}</body></html>`;
const faint = '<p style="color:#bbb;background:#fff">Faint note</p>';
const shifted = await diff(page(`<main><h1>Title</h1><p>First</p><p>Second</p>${faint}</main>`), page(`<main><h1>Title</h1>${faint}</main>`));
expect('a violation that was already there is not new when siblings go', !shifted.fix.length);
const added = await diff(page('<main><h1>Title</h1><p>Body</p></main>'), page(`<main><h1>Title</h1>${faint}</main>`));
expect('a violation that is new is a FIX', added.fix.some(l => l.includes('color-contrast "Faint note"')));
const d18 = get('D18');
expect('D18 after: a violation whose text was edited is not new', !(await diff(d18.before, d18.after)).fix.length);
const nav = links => page(`<nav style="position:sticky;top:0;background:rgba(255,255,255,.4)">${links}</nav><main><h1>Title</h1>${'<p>Text under the bar.</p>'.repeat(60)}</main>`);
const already = await diff(nav('<a href="#a">One</a><a href="#b">Two</a>'), nav('<a href="#a">One</a>'));
expect('a see-through bar that was already see-through is not new when its text changes', !already.fix.some(l => l.startsWith('Text over content')));
const twin = small => page(`<main><h1>Title</h1><a href="tel:1" style="padding:14px">Call 555</a><p>Or <a href="tel:1" style="padding:${small ? 0 : 14}px;font-size:${small ? 10 : 16}px">Call 555</a></p></main>`);
expect('two controls with one name are not paired with each other', !(await diff(twin(false), twin(true))).fix.some(l => l.startsWith('Target')));
const tall = n => page(`<main><h1>Title</h1>${Array.from({ length: n }, (_, i) => `<div class="wrap" style="min-height:${i === n - 1 ? 400 : 0}px"><p>${'Line of copy. '.repeat(i === n - 1 ? 1 : 200)}</p></div>`).join('')}</main>`);
expect('numbered blocks are not matched when a sibling is gone', !band(await diff(tall(3), tall(2)), 1280));
const row = (wide) => page(`<main><h1>Prices</h1><div class="grid" style="display:flex;gap:8px;width:600px">${[1, 2, 3].map(i => `<div class="card" style="flex:0 0 ${wide}px">Item ${i}</div>`).join('')}</div></main>`);
const past = found => found.fix.some(l => l.includes('now runs past its container'));
expect('a row squeezed past its container is a FIX', past(await diff(row(150), row(260))));
expect('a row that fits is not', !past(await diff(row(150), row(180))));
const tilt = deg => page(`<main><h1>Hours</h1><div class="grid" style="width:300px"><div class="card" style="transform:rotate(${deg}deg)">Open 7am to 3pm</div></div></main>`);
expect('a tilted card that fits is not', !past(await diff(tilt(0), tilt(1))));
const pill = w => page(`<main><h1>Clinic</h1><a href="tel:1" style="display:inline-block;width:${w}px;padding:12px">Call 555 014 3368 today</a></main>`);
const taller = found => found.check.some(l => l.startsWith('Control is now'));
expect('a control whose label wrapped is a CHECK', taller(await diff(pill(260), pill(60))));
expect('a control that kept its height is not', !taller(await diff(pill(260), pill(240))));
// Reducing adds nothing: a word, color, or font the page did not have is reported.
const made = (found, what) => found.check.some(l => l.startsWith(`${what} the page did not have`));
const plain = page('<main><h1>Oven Door</h1><p>Bread and pastries.</p><p style="color:#444">Open at 7am.</p></main>');
const moved = await diff(plain, page('<main><h1>Oven Door</h1><p style="color:#444">Open at 7am. Bread and pastries.</p></main>'));
expect('moving and merging what is there adds nothing', !made(moved, 'Words') && !made(moved, 'Colors') && !made(moved, 'Fonts'));
expect('a new word is a CHECK', made(await diff(plain, page('<main><h1>Oven Door</h1><p>Bread and pastries, baked daily.</p></main>')), 'Words'));
expect('a new color is a CHECK', made(await diff(plain, page('<main><h1 style="color:#b00">Oven Door</h1><p>Bread and pastries.</p></main>')), 'Colors'));
expect('a new font is a CHECK', made(await diff(plain, page('<main><h1 style="font-family:Georgia">Oven Door</h1><p>Bread and pastries.</p></main>')), 'Fonts'));
expect('a label that was hidden is not a new word', !made(await diff(page('<main><p hidden>Prices</p><p>Bread $4.</p></main>'), page('<main><h2>Prices</h2><p>Bread $4.</p></main>')), 'Words'));
await browser.close();

const out = mkdtempSync(tmpdir() + '/less-render-');
const cli = (args, cwd = process.cwd()) => { try { return [0, execFileSync('node', [script, ...args], { cwd, encoding: 'utf8' })]; } catch (e) { return [e.status, e.stdout]; } };
writeFileSync(`${out}/page.html`, d23.before);
expect('CLI measure writes a snapshot', cli(['measure', `${out}/page.html`, `${out}/snap.json`])[0] === 0 && JSON.parse(readFileSync(`${out}/snap.json`, 'utf8'))['320']);
expect('CLI compare: unchanged page exits 0 with no output', cli(['compare', `${out}/snap.json`, `${out}/page.html`]).join('|') === '0|');
writeFileSync(`${out}/page.html`, d23.bad_after);
const [status, text] = cli(['compare', `${out}/snap.json`, `${out}/page.html`]);
expect('CLI compare: a FIX exits 1', status === 1 && text.startsWith('FIX   Focus ring lost'));
const [skipStatus, skipText] = cli(['measure', `${out}/page.html`, `${out}/x.json`], out);
expect('CLI without Playwright skips with exit 0', skipStatus === 0 && skipText.startsWith('render check skipped'));
writeFileSync('near.tmp.html', d23.before);
expect('CLI run from another folder finds Playwright beside the page', cli(['measure', resolve('near.tmp.html'), `${out}/near.json`], out)[0] === 0 && existsSync(`${out}/near.json`));
rmSync('near.tmp.html');
expect('CLI usage error exits 2', cli(['compare'])[0] === 2);
console.log(results.every(Boolean) ? 'SELF-TEST PASS' : 'SELF-TEST FAIL');
process.exit(results.every(Boolean) ? 0 : 1);
