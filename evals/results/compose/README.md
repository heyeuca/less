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

Rank of C among the four, final draft (`judged/`):

| Page | Judge 1 | Judge 2 | Judge 3 |
|---|---|---|---|
| yoga | 1 | 3 | 1 |
| dental | 1 | 1 | 1 |
| bakery (held out) | 2 | 1 | 1 |
| plumbing (held out) | 1 | 1 | 1 |

Yoga judge 2 described two pages under each other's letters; read literally the
rank is 4, by the content described it is 3.

Earlier drafts: the first draft (plain headings, one list) ranked third with
all four judges, who called it a bare spreadsheet with the hero image gone. The
drafts that followed kept the headline and illustration, kept the offer and
contact prominent, and pointed dead booking buttons at the phone link.

Height at 1280px and visible words, before to C: yoga 4745px/405 to 3034/100,
dental 4753/348 to 2125/73, bakery 3467/222 to 2344/59, plumbing 3343/325 to
1874/79.

What the runs do not show:

- The judged sessions had no Playwright, so `render.mjs` skipped. One yoga
  result kept a color-contrast violation on a new banner button and three
  results kept a block reported as newly empty. With Playwright reachable
  (`render-on/`), seven of eight results had no FIX and yoga's Visit section
  was filled; one yoga session still skipped the check, and plumbing's area
  card stayed half empty in both runs.
- Run again on its own output, the skill changed 18 and 11 lines (leftover
  shadows, a footer logo). That is the removal pass finding more, not compose
  adding, but it is not a no-op.
- Judges are models, three per page, and the pages are four small-business
  sites from one prompt family. No GPT session ran compose.md.
