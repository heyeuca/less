# Restructure

For when the user asks to reorganize or rewrite something so it is shorter
("restructure", "reorganize", "rewrite this shorter", `--restructure`), within
the sections, files, or functions they name. It lifts three limits: removal
only, no merging or rephrasing of the user's sentences, and keeping every
heading. Everything under "Never remove" still holds.

Before you start, list what the source carries: every number, date,
condition, exception, negation, qualifier, obligation, warning, and citation;
for code, every input case, output, side effect, and error. Each must be in
the result.

- X1. Order and merge: lead with what the reader acts on. Merge sections or
  paragraphs that cover one thing, keeping every fact from each. Keep headings
  and anchors that something links to.
- X2. Change form when the new form is shorter and at least as clear:
  parallel prose becomes a table or list, a chain of conditions becomes steps.
  Never for looks.
- X3. Rewrite sentences into shorter ones that say the same thing. In the
  user's text keep their terms, register, and person; add no new voice.
- X4. Code: merge duplicated branches or functions, flatten nesting with early
  returns, and replace hand-written logic with a call the codebase already
  uses. Behavior, errors, and public signatures stay. Run the tests before and
  after; where there are none, restructure only what is evidently equivalent
  and name what you left.
- X5. Keep the original wherever the new version isn't shorter, loses an item
  from your list, or needs a guess. If that is everywhere, return the input
  unchanged.

Add no claims, examples, features, or options. Don't strengthen or weaken a
claim while rewording it.

Where you can run scripts, run [check.py](../scripts/check.py)
`--restructure SOURCE RESULT` in place of the plain check: it reports
numbers, negations, and qualifiers the result no longer has.
