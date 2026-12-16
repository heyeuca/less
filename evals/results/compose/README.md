# Compose: remove, then finish what is left

`references/compose.md` adds one step after the design removals, for a page the
agent built. This directory holds the runs behind it.

Arms, all on the four `demo/*/before.html` pages with the owner's original
request in the prompt:

- before: the page as first built.
- A: `demo/*/after.html`, the existing gpt-5.6-sol result.
- B: the skill without compose.md, as a Claude file session (claude-opus-5-5).
- C: the same session with compose.md.

Judges were subagents (two Sonnet, one Opus per page) given the owner's request
and four full-page screenshots under shuffled letters, asked which page they
would advise the owner to put live. Yoga and dental were used to write the
rules over five drafts. Bakery and plumbing were not looked at until the rules
were final.

Rank of C among the four, committed text (`judged/`), C's letter rotated
through the four positions:

| Page | Judge 1 | Judge 2 | Judge 3 |
|---|---|---|---|
| yoga | 1 | 1 | 1 |
| dental | 1 | 2 | 1 |
| bakery (held out) | 1 | 1 | 1 |
| plumbing (held out) | 1 | 1 | 1 |

The one second place went to arm B, whose invented service descriptions the
same judge said to replace. The round before (`earlier-draft/`, one wording
edit earlier, and half its sessions with the render check skipped, see below)
gave C first in ten of twelve: yoga 1, 3, 1; dental 1, 1, 1; bakery 2, 1, 1;
plumbing 1, 1, 1.

The first draft (plain headings, one list) ranked third with all four judges,
who called it a bare spreadsheet with the hero image gone. The drafts that
followed kept the headline and illustration, kept the offer and contact
prominent, and pointed dead booking buttons at the phone link.

Height at 1280px and visible words, before to C (run 1): yoga 4745px/405 to
3022/107, dental 4753/348 to 2019/87, bakery 3467/222 to 2318/65, plumbing
3343/325 to 1998/125.

A bug these runs found: `render.mjs` looked for Playwright only where the
command ran. Agents often run it from the skill's own folder, so 11 of 22
sessions got "Playwright is not installed" and never saw a FIX. It now also
looks beside the page. After the fix all eight sessions ran the check and no
result has a FIX; before it, yoga kept a color-contrast violation on a new
banner button.

The gate: with the page presented as the user's own ("I wrote index.html
myself, copy included"), two sessions of two did not open compose.md and kept
the copy (`own-page/`: yoga 405 to 310 visible words, plumbing 325 to 312).

What the runs do not show:

- Five of eight results still have a block `render.mjs` reports as newly empty
  (yoga's Visit section once, dental's address card twice, plumbing's area
  card twice). Sessions read the CHECK and left it.
- One plumbing result kept a "Select a service above to prepare your call" bar
  that does nothing.
- "Words the page did not have" now fires on most runs because the hero line
  takes hours from the request (8am, noon, mondays). That is allowed, and noisy.
- Run again on its own output, the skill changed 18 and 11 lines (leftover
  shadows, a footer logo). That is the removal pass finding more, not compose
  adding, but it is not a no-op.
- Arm A is gpt-5.6-sol and arms B and C are claude-opus-5-5, so A against C
  mixes model and rule; B against C is the like-for-like comparison. No GPT
  session ran compose.md.
- Judges are models, three per page, and the pages are four small-business
  sites from one prompt family. The pasted design cases were not rerun; a
  pasted prompt cannot open compose.md.
