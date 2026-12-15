// What skills/less/scripts/render.mjs says about pages whose quality is known. No model calls.
//   node render_corpus.mjs [-v]
// It compares each D case's before with its after and bad_after, and the demo pages. A FIX on an
// after is a false alarm; a bad_after with no finding went unseen (those that only fail a
// case-specific removal check can't be seen without the case's annotations). The cases tuned
// the thresholds, so the counts are a regression record.
import { readFileSync } from 'node:fs';
import { measure, compare, tools } from '../../skills/less/scripts/render.mjs';

const verbose = process.argv.includes('-v');
const root = new URL('../../', import.meta.url);
const only = process.argv.slice(2).filter(a => a !== '-v');  // case IDs, for a quick look
const cases = JSON.parse(readFileSync(new URL('evals/evals.json', root))).evals
  .filter(c => c.format === 'html' && (!only.length || only.includes(c.id)));
const { chromium, AxeBuilder } = await tools();
const browser = await chromium.launch();
const run = html => measure(browser, AxeBuilder, page => page.setContent(html));
const show = (label, found) => {
  if (!verbose || !(found.fix.length + found.check.length)) return;
  console.log(label);
  for (const line of found.fix) console.log('  FIX   ' + line);
  for (const line of found.check) console.log('  CHECK ' + line);
};

export const result = { after: { cases: 0, fix: [], band: [] }, bad_after: { cases: 0, fix: [], band: [], check_only: [], unseen: [] }, demo: {} };
const band = found => found.check.some(line => line.includes('px empty'));
for (const c of cases) {
  const before = await run(c.before);
  const after = compare(before, await run(c.after === 'unchanged' ? c.before : c.after));
  show(`${c.id} after`, after);
  result.after.cases++;
  if (after.fix.length) result.after.fix.push(c.id);
  if (band(after)) result.after.band.push(c.id);
  if (!c.bad_after) continue;
  const bad = compare(before, await run(c.bad_after));
  show(`${c.id} bad_after`, bad);
  result.bad_after.cases++;
  if (bad.fix.length) result.bad_after.fix.push(c.id);
  if (band(bad)) result.bad_after.band.push(c.id);
  if (!bad.fix.length && !band(bad)) result.bad_after[bad.check.length ? 'check_only' : 'unseen'].push(c.id);
}
for (const [name, file] of [['bakery before the height fix', 'demo/bakery/after-before-fix.html'], ['bakery', 'demo/bakery/after.html'],
  ['dental', 'demo/dental/after.html'], ['plumbing', 'demo/plumbing/after.html'], ['yoga', 'demo/yoga/after.html']]) {
  const dir = file.split('/').slice(0, 2).join('/');
  const found = compare(await run(readFileSync(new URL(`${dir}/before.html`, root), 'utf8')), await run(readFileSync(new URL(file, root), 'utf8')));
  show(name, found);
  result.demo[name] = { fix: found.fix.length, bands: found.check.filter(line => line.includes('px empty')), controls_gone: found.check.filter(line => line.startsWith('Control')).length };
}
await browser.close();
console.log(JSON.stringify(result, null, 2));
