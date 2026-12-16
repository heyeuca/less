# Decisions

## 2026-11-04: The editing skill runs on request; always-on is a separate rule set

**Context.** `SKILL.md` applied less "only on request or a clear cue". The
README also suggested an `AGENTS.md` line telling agents to apply the skill to
everything they write. An agent given both couldn't tell which wins. The two
modes also fail in different ways: editing risks over-cutting existing text,
while always-on writing risks leaving out explanation the reader needed. Only
editing was evaluated (#41).

**Decision.** The skill stays on request. The README's line is replaced by
[`always-on/AGENTS.md`](../always-on/AGENTS.md), a short rule set for new
output. It names what to include as well as what to leave out, and says to use
the skill for cutting existing text. It has its own cases
([`evals/always.json`](../evals/always.json), run with `evals/always.py`) and a
120-word budget.

**Revisit when** always-on runs are measured. Drop or rewrite the rule set if
it misses any `must_include` item that the plain arm includes. Also drop it if
it removes no more filler than the plain arm in at least two model families.

## 2026-11-05: Design edits may consolidate and restructure, not only remove

**Context.** `references/design.md` was removal-only: no new aesthetic, fonts,
or palette. Removal alone can leave a reduced page that reads worse than it
should. Flattened cards run together once their borders go, one role keeps
three near-identical colors and two sizes, and a sidebar emptied of
testimonials keeps its column. [impeccable's distill](https://github.com/pbakaus/impeccable/blob/main/skill/reference/distill.md)
was reviewed for ideas; its redesign steps were weighed against this skill's
zero-damage gates.

**Decision.** For UI code only, design edits may do three things besides
removing. They may keep items apart with spacing the code already uses (K14).
Values that serve one role may become one value the code already uses for it
(C14, R8); brand, state, emphasis, and heading levels are separate roles. A
layout left without a job may be collapsed (C15, R7), keeping reading and focus
order (K15). New colors, fonts, spacing values, components, and sections stay
out, as do progressive disclosure and restructuring a layout that still has a
job. Writing and code stay removal-only. The `design.md` budget rises from 750
to 900 words to hold these rules. Cases D27–D31 encode them, with D29 and D31
as protection cases.

**Revisit when** the design cases run on at least two model families. Drop or
narrow C14 or C15 if D29 or D31 fails in either family. Do the same if
graded damage on D cases rises above the removal-only arm.

## 2026-11-05: Layout repair by default, restructuring only on request

**Context.** C15 first covered only a layout left without a job, such as an
emptied column. Removals break layout in other ways too. Text keeps the half
width it shared with a removed illustration, and padding that cleared a
removed icon stays. Restructuring a whole page after every removal was
considered and rejected. It makes every region an edit target, so protection
cases can't hold, and no check can tell whether a whole re-layout is better.

**Decision.** R7 is now "Repair". Without a request, fix only what removals
broke (C15): an emptied column or track, a multi-column grid or row left with
one item, and padding, margin, or a width limit kept for a removed element.
Restructure further only when the user asks, within the sections they name.
Breakpoints that served only removed elements still stay (K9, as with D21).
Cases D32–D35 encode this; D34 and D35 are protection cases.

**Revisit when** design cases are measured. Narrow C15 to the emptied-track
case if D34 or D35 fails in either family.

## 2026-11-05: C15 covers a height kept for removed content

**Context.** In a demo run on a generated bakery page, the skill removed a
hero's illustration, tagline, and button but kept the `min-height` the hero
had been sized to. One heading was left centered in a 620px band. C15 named
padding, margin, and width limits, not heights, so the edit followed the
rule and still left the layout broken.

**Decision.** C15 now names a width or height limit kept for a removed
element. D36 encodes the failure with a reserve that gave an illustration its
size. D37 is its protection case: a banner keeps its min-height when only a
badge goes. The checker gains `must_hug`, which measures how much of a
section's height visible text and media inside it leave uncovered, so a
reserve moved onto a wrapper, or filled with hidden or out-of-box content,
still fails. Not measured yet.

**Revisit when** design cases are measured. Drop "or height" if D37 fails in
either family.

## 2026-12-12: The skill ships a script that compares the result with the source

**Context.** Until now the skill was instructions only, and every check lived
in `evals/`. The v0.3.4 held-out misses were edits the instructions already
forbid: a variable inlined in clean code (H06), a lowered keigo ending (H04),
a needed sentence cut (H01), and clean inputs returned with small changes.
Adding sentences to `SKILL.md` costs budget on every invocation and fixed H06
only on the tune pairs.

**Decision.** `skills/less/scripts/check.py SOURCE RESULT` (Python stdlib)
reports three kinds of finding. FIX: the result differs but removed nothing.
CHECK: a kept sentence lost a number, negation, qualifier, or sentence-final
politeness form; a kept code line changed; words were added. NOTE: a removed
sentence held a number the result lacks or a safety word, or a removed line
was a "why" comment or error handling. Only FIX sets a failing exit code. The
Stop section tells the agent to run it when it edits a file and scripts can
run, against a copy made before the edit; pasted text is left to the
instructions. UI files get the
FIX check only, since design edits may consolidate; `render.mjs` below covers
them. That sentence takes 44 words of the `SKILL.md` budget.

`evals/check_corpus.py` records what it says about known outputs: no FIX on
83 reference answers and a CHECK on 14 of them; a FIX or CHECK on 25 of 37
`bad_after` answers. The archived with-skill replies of the two held-out runs
hold 32 with a recorded problem. Twelve get a FIX for a final newline or code
fence alone, which is a transport artifact that a file edit doesn't produce.
Three get a FIX for text added to a clean input (V08), and eleven get a CHECK:
the inlined variables (H06, V06), the lowered keigo ending (H04), and one
H01 reply that reworded its opening. Six are not flagged. Two only
capitalized a protected span (H01), two cut H01's needed sentence and get a
NOTE, and two cut V02's, which held no number or safety word. Of 76
replies with no recorded problem, the six of one case (H05) get a CHECK, for
a line inlined when its helper was removed. Runs repeat ten cases each, so
these are few distinct cases, and they tuned the word lists: the counts are a
regression record. Whether agents run it, and whether their
output improves, is not measured: `measure.py` runs with tools off.

**Revisit when** repository or organic runs with the skill installed are
measured on fresh cases. Drop the script if damage or lost spans don't fall
against the instructions-only arm, or if agents revert correct removals
because of CHECK or NOTE items.

## 2026-12-12: The skill ships a render check for UI edits

**Context.** `check.py` can only tell whether a UI edit removed anything.
The defects that matter in UI are visible only once the page is rendered: the
bakery demo's empty 620px hero followed every written rule. The eval checker
(`evals/design/check.mjs`) sees them, but it needs each case's annotations and
never runs when the skill is used.

**Decision.** `skills/less/scripts/render.mjs` takes a snapshot of the
rendered page before the edit (`measure`) and compares after (`compare`), at
1280px and 320px. It ports the gates of `check.mjs` that need no annotation
as FIX items: a new axe violation, a lost focus ring, a target under 24px,
sideways scrolling at 320px, and text over content with no opaque fill or
blur. Two things are CHECK items. A control that is gone is one, because the
edit may have meant to remove it. The other is new: a block that was at least
half covered by content and is now less than half covered, having gained 120px
of empty height. It uses the project's own Playwright and exits 0 with one
line where there is none; the skill installs nothing. `design.md` points to
it, and its budget rises from 900 to 950 words.

`evals/design/render_corpus.mjs` records what it says about known pages. No
`after` of the 35 HTML cases gets a FIX or an empty-block CHECK. Of 29
`bad_after` pages, six get a FIX, D36 gets the empty-block CHECK, two get
only a gone-control CHECK, and twenty get nothing: they fail checks that need
the case's annotations, such as a required removal that remains. It reports
the bakery page before its height fix and not after, at 1280px.

Findings are paired with the before page by what an element is, not where it
sits. The first version paired by selector and by text alone, and gave the
four published demo pages seven FIX items; all seven were violations the
before page already had, renamed by a removed sibling, an edited label, or a
second link with the same text. A violation now counts as old under the same
text or the same selector at either width, an overlay by tag and place, and a
control only when its name is used once. With that the demos get no FIX. Each
still gets one empty-block CHECK (a visit section, an hours card, a mobile
hero); those are unreviewed. The thresholds were set on these pages, so this
is a regression record.

**Revisit when** UI runs with the skill installed are measured. Drop the
empty-block check if it reports on correct edits more often than on broken
ones, and drop the script if agents don't run it.

## 2026-12-12: Three modes the user asks for: review, restructure, repository

**Context.** Three limits in `SKILL.md` protect the default edit and also cap
what the skill can do. Output is the result only, so a candidate kept under
"when unsure, keep it" is never shown to the user. Writing and code are
removal-only, so text that needs reordering or a table stays long: the skill
cut 29–31% where the plain arm cut 39%. And only code the user pointed at may
change, though unused code is usually found across files.

**Decision.** Each limit is lifted by its own file under `references/`, loaded
only when the user asks for that mode, with one line each in `SKILL.md`. The
default edit is unchanged.

- `review.md` (V1–V6) appends, after a fixed `--- less review ---` line, what
  was cut and what was kept as unsure. The reduced result still comes first
  and is the same result.
- `restructure.md` (X1–X5) allows reordering, merging, a change of form, and
  rewritten sentences, in the parts the user names. "Never remove" holds, and
  `check.py --restructure` checks that the result is shorter and still has the
  source's numbers, negations, and qualifiers.
- `repo.md` (A1–A6) allows removing unused code across a project. It requires
  passing checks before the first change and after each removal, evidence that
  nothing refers to a candidate, and no commits.

The `SKILL.md` budget rises from 1000 to 1120 words: 44 for the checker
sentence, 64 for the three mode lines, and 17 in the description so the skill
loads for these requests. Each mode file has its own budget.
`run.py` gives a case with `mode` that file and its `request` in both arms.
Cases RV01–RV02, RS01–RS04, and repository cases R04–R05 encode the rules;
V6, A1, A5, and A6 have no case and are listed in `KNOWN_GAPS`.

No measurement has run these rules. One smoke run on 2026-12-15 covered
RV01, RS01, and R04: `claude-opus-5-5` with the plugin and tools on files, and
`claude-opus-5-5` and `gpt-6.2-sol` with the pasted prompt. Replies and diffs
are in `evals/results/1.0-smoke/`; session transcripts were not kept. The
skill loaded the right mode file each time, R04 graded correct, and the review
format was followed. It also showed:

- The restructure session ran `check.py` in two runs of three.
- Both pasted RS01 replies wrote `$9/month`, which misses the protected span
  `$9 per month`; GPT's "annual payment required" misses `must be paid
  annually`. The three file runs kept every span. The meaning was kept, so
  RS01's spans are now `$9`, `$29`, and `annual`; "per month" stays in
  `must_keep` for the grader.
- `check.py` reported `$9/month` as a lost 9. Numbers are now compared by
  their digits.
- GPT cut RV01's admin caveat in two review runs of three, and in three of
  three without review mode, so the mode did not cause the cut. It also cut
  "To rotate the key", inside a protected span, in five of six runs. Whether
  those are misses or the reference answer is too strict is open.

A second round the same day ran every mode case and D36 (about 60 sessions
and replies, `evals/results/1.0-smoke/round2/`) and changed four things:

- `check.py --restructure` refused a table as "not shorter" by counting
  characters, which pushed two sessions to abbreviate `$9 per month`. It now
  counts words.
- The restructure check was skipped in three sessions of seven. The sentence is
  now a last step; after that it ran in six of eight sessions that changed a
  file.
- GPT rewrote RS03, the clean restructure case, in six replies of six. A word
  threshold in X5 made it squeeze harder. X5 now names what restructuring is
  for and leaves plain sentences alone; GPT then kept RS03 in one reply of
  three. Claude kept it unchanged in eleven of thirteen. RS03 still fails for GPT.
- RS04's span `must be pinned to 3.x` is now `3.x`, for the same reason as
  RS01's.

R05 and RV02 passed in both file sessions. D36 did not load the skill from
"Remove the decorative illustration from the hero in hero.html" and left the
28rem height, in two sessions of two. Asked for by name, both sessions ran
`render.mjs`, got the empty-block CHECK after the first edit, and removed the
height. GPT's pasted RV02 replies treated the sample text as a task to run,
which is the case's wording and not the mode.

A third round took the D36 trigger gap alone (`evals/results/1.0-smoke/round3/`).
Three requests that name one element to remove from `hero.html` loaded the
skill in none of nine sessions and left the 28rem height in all nine, though
"remove" was already in the description; "looks cluttered" loaded it in three
of three. The description now says a request covers "even one named UI element
(its reserved space and styles go too)", and gave up nine words elsewhere
to stay in budget (1120 of 1120). With that wording the three requests and a held-out one
("Remove the Popular badge from card.jsx") loaded the skill in twenty of
twenty sessions and removed the reserve (`min-height`, `pt-12`) in all twenty.
"Remove the See the menu link" loaded it in five of five and removed only the
link. Fourteen of the fifteen `hero.html` removals ran `render.mjs measure`
and `compare`; the JSX one cannot be rendered and never did. Removing an
unused import, deleting a paragraph, and six requests that remove nothing
loaded it in none of thirty-six. Two file sessions each of RV01, RS01, and R04
still loaded the skill and their mode file after the rewording. The sessions had only this plugin
installed and ran on one model, so a session with other skills, or another
agent, may trigger differently.

A fourth round took RS03 alone (`evals/results/1.0-smoke/round4/`). All ten
earlier rewrites of RS03 pass `check.py --restructure`: they are shorter and
keep every number. They followed X3, which told the model to rewrite sentences
shorter, while X5 told it to leave plain sentences alone. X3 now applies only
inside what X1 or X2 changed. GPT then returned RS03 unchanged in three replies
of six, up from one of three; Claude in six of six, and in two file sessions of
two. RS01, RS02, and RS04 still came back restructured from both models with
every protected fact (one GPT reply wrote "Annual" with a capital, which the
case-sensitive span check reports as missing). GPT still merges RS03's two
sentences half the time, turning "To skip one, add" into "unless the merge
commit includes". Wording stops here: it is a known GPT limit, seen only in
pasted prompts, where `check.py` never runs.

A fifth change answers "it removes, but the result does not look better"
(`evals/results/compose/`). On a page the agent built, `compose.md` runs after
the removals: keep the page's character, keep what the user gave prominent,
only the user's facts, working controls, fill the width, fit the height, one
form per kind, one scale. It adds no section, image, or claim, and
`render.mjs compare` now reports words, colors, and fonts the page did not
have. Blind judges ranked the result first in eleven of twelve readings across
four pages, two of them held out, against the original, the existing demo
result (a different model), and the skill without the step. A page presented
as the user's own did not get the step. The runs also showed `render.mjs`
skipping whenever an agent ran it from the skill's folder; it now looks for
Playwright beside the page too. One gpt-5.6-sol run per page, in a sandbox that could not render, placed
above the existing demo result in five of eight readings and shipped a
squeezed row on one page; `render.mjs` now reports a child that runs past its
container. Limits are in that directory's README.

A smoke run is not a measurement. Adding five changes at once also gives up the
guide's one change per measurement, so a later measurement can't attribute a
result to one of them unless each is run as its own arm.

**Revisit when** each mode is measured on fresh cases in at least two model
families. Drop restructure if any protected span is lost or damage rises above
the removal-only arm on the same inputs. Drop repository mode if a run removes
code that R04 or R05 marks as kept, or edits without a passing baseline. Drop
review if the reduced result differs from the one given without it.
