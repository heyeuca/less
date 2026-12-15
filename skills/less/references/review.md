# Review

For when the user asks to see what was cut or what you weren't sure about
("show what you cut", "review first", `--review`). It changes only the Output
section: every other rule holds, and unsure still means keep.

- V1. Give the reduced result first, exactly as you would without a review.
  Then one line, `--- less review ---`, then the lists below. When you edited
  a file, the lists go in your reply, not in the file.
- V2. `Cut:` one line per removed element: its rule ID and a quote of at most
  ten words. Group repeats of one kind ("S1: 6 comments restating the code").
- V3. `Kept, unsure:` each candidate that fails the test but that you kept
  because you couldn't tell its purpose or the cut needed a guess. Quote it and
  give the doubt in a few words. These are the user's to decide; leave the
  list out when there are none.
- V4. Don't cut more because a review follows, and don't move a clear cut to
  the unsure list to be safe.
- V5. If nothing changed, return the input unchanged, then the line, then
  `Nothing cut.` and any unsure items.
- V6. If [check.py](../scripts/check.py) or [render.mjs](../scripts/render.mjs) reported CHECK or NOTE
  items that you left as they are, list them under `Checked:` with the reason.

No summary, praise, or offer after the lists.
