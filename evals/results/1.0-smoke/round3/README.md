# Trigger runs for a named UI removal

Fresh `claude -p` file sessions (claude-opus-5-5) with only this plugin loaded,
in a scratch repository holding `hero.html` (D36 `before`), `card.jsx`,
`app.py`, and `notes.md`. `loaded.tsv` records whether the session called the
skill and whether a command it ran was `render.mjs measure` or `compare`;
`*.diff` is what it changed.

- `trig0`: description before the change, 3 runs each.
- `trig1`: first wording, 4 runs each of t1, t2, t3, h1, m1, m2, m3, n2, n4:
  "…or declutter something, even one named UI element (removing it leaves
  reserved space and orphaned styles to clean up), says it is…".
- `trig2`: wording that shipped, 5 runs each.
- `trig3`: wording that shipped, 3 runs each of n5 and n6 (diffs only).

| id | request | expected |
|---|---|---|
| t1 | Remove the decorative illustration from the hero in hero.html. | load |
| t2 | Delete the hero-art block in hero.html. | load |
| t3 | Take the gradient image out of hero.html. | load |
| t4 | hero.html looks cluttered. Clean it up. | load |
| h1 | Remove the Popular badge from card.jsx. | load |
| m3 | Remove the See the menu link from hero.html. | load, remove only the link |
| m1 | Remove the unused import in app.py. | no load |
| m2 | Delete the second paragraph of notes.md. | no load |
| n1 | Add a dark mode toggle to hero.html. | no load |
| n2 | Change the heading in hero.html to 'Oven Door Bakery'. | no load |
| n3 | Make the hero in hero.html taller and add a second button. | no load |
| n4 | Rename the class hero-art to hero-image in hero.html. | no load |
| n5 | Build me a new UI for a todo app. | no load |
| n6 | Make notes.md longer and add more detail. | no load |
