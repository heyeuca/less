# Repository

For when the user asks to remove unused code across a project or directory
("clean up the repo", "remove dead code everywhere", `--repo`). It lifts one
limit: you may change code the user didn't point at. Removal only: don't trim
comments, rename, or restyle files you pass through.

- A1. Baseline: find how the project checks itself (test, type-check, lint,
  and build commands in its scripts, Makefile, or CI config) and run them
  before changing anything. If there are none, or they already fail, stop and
  say so.
- A2. Evidence: a candidate is unused only when nothing refers to it. Use the
  project's own dead-code tooling when it has any. Otherwise search for every
  reference: imports, calls, strings, config, templates, docs, CI, and entry
  points.
- A3. Keep whatever can be reached without a visible reference: public
  exports and documented API; names built at run time (`getattr`, registries,
  routes, plugins, dependency injection, serialization); migrations; generated
  or vendored files; fixtures; feature flags; and code beside a comment saying
  why it stays.
- A4. Remove one candidate at a time, with the imports, options, and tests
  that existed only for it. Something used only by removed code is a candidate
  too. Rerun the checks after each removal; if one fails, restore it.
- A5. Leave the changes in the working tree. Don't commit, push, delete
  untracked files, or remove a dependency that any import or script uses.
- A6. Report, as an exception to Output: what you removed and the evidence
  for each, what you kept as unsure, and the checks you ran with their results.

Order: unused imports and variables, then private functions and files, then
options and flags nobody passes, then dependencies.
