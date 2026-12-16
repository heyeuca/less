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

A last edit (a card does not stretch to match a taller neighbour) and a
gpt-5.6-sol arm were judged together, two judges per page, against the
original and arm A (`latest/`, `gpt/`). Rank among the four:

| Page | Claude with compose | GPT with compose | A (GPT without) |
|---|---|---|---|
| yoga | 1, 1 | 3, 2 | 4, 3 |
| dental | 1, 1 | 4, 4 | 2, 2 |
| bakery | 1, 1 | 2, 2 | 4, 3 |
| plumbing | 1, 1 | 4, 2 | 3, 4 |

Blocks reported as newly empty fell from five of eight Claude results to two.
The GPT sessions read compose.md, but the codex sandbox could not start a
browser, so they never ran the render check. GPT's dental page shipped a row
of five cards running past its container and a header button wrapped over
three lines; GPT's plumbing page dropped the hero headline. `render.mjs` did
not report the row, because it only looked at whole-page sideways scroll. It
now reports an in-flow child that ends past its container.

The card sentence was then shortened to fit the word budget. One Claude run
per page on that text (`final/`) had no FIX, and one block reported as newly
empty (dental's hours and address row). Judged against the original, arm A and arm B, they came first in four of
six readings: dental 1, plumbing 1, yoga 3 and 1, bakery 3 and 1. Both third
places came from the Sonnet judge, which called the page accurate but plain
and put a page with invented copy above it; the Opus judge on the same four
screenshots put it first. A second
GPT run stopped when the codex workspace ran out of credits, with dental
unchanged, so it is not recorded.

P5 then gained a sentence: a much smaller block joins its neighbour instead
of sitting beside it. One Claude run per page on that text (`p5/`) came first on all four pages with
a Sonnet judge, against the original, arm A and arm B: the
dental address card is gone and its row is no longer reported; yoga's Visit
section is still reported as newly empty. The bakery hours card was reported
as running past its container at 320px, which was wrong: the card is tilted
one degree and measures 2px wider than it is laid out. `render.mjs` now skips
transformed boxes and reports a real overrun as FIX; of all recorded results
only GPT's dental row is reported.

Whether a session acts on a FIX: in four of the last 24 Claude sessions
`render.mjs` reported one mid-run (a contrast failure on yoga each time), and
all four ended with none. Given GPT's dental page and the command, an agent cleared the overrun FIX by
letting the price row wrap. The header button that wrapped its number over
three lines stayed, because nothing reported it; `render.mjs` now reports a
control that became much taller as a CHECK, and of all recorded results only
that button is reported. Given that CHECK, an agent restored the icon's size
rule and the button is one line again.

What the runs do not show:

- Two of eight latest results still have a block `render.mjs` reports as
  newly empty (yoga's Visit section, plumbing's Hours section).
- One plumbing result kept a "Select a service above to prepare your call" bar
  that does nothing.
- "Words the page did not have" now fires on most runs because the hero line
  takes hours from the request (8am, noon, mondays). That is allowed, and noisy.
- Run again on its own output, the skill changed 18 and 11 lines (leftover
  shadows, a footer logo). That is the removal pass finding more, not compose
  adding, but it is not a no-op.
- Arm A is gpt-5.6-sol and arms B and C are claude-opus-5-5, so A against C
  mixes model and rule; B against C is the like-for-like comparison. The GPT
  arm is one run per page, without the render check.
- Judges are models, three per page, and the pages are four small-business
  sites from one prompt family. The pasted design cases were not rerun; a
  pasted prompt cannot open compose.md.
