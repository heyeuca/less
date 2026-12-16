# Compose

After the removals and repairs in [design.md](design.md), for a page you
built, or when the user asks to improve what is left. A reduced page should
read as finished, not stripped: recognisably the same page, saying only what
the user said. Build it from what the page already has
(its words, colors, fonts, spacing values, and images) and the words of the
user's request. Add no section, image, or claim.

- P1. Keep its character: the palette, the type, the hero headline, and the
  one image or illustration that identifies the page stay. Don't replace
  them with plainer ones.
- P2. Keep what the user gave prominent: an offer, the address, the phone,
  and the hours each keep a place a visitor finds without hunting (the offer
  near the top and on its button or banner, contact and address in a section
  of their own). Don't fold one into a list row or a footer line.
- P3. Only the user's facts: every sentence states or labels something the
  request gave. Descriptions, taglines, and promises you invented go, even
  short ones under a price or a heading. Where the hero loses its line this
  way, say what the business is, where, and when it is open in the
  request's words.
- P4. Working controls: a button with nothing behind it (a booking, a form
  that sends nowhere) points at the page's real contact link and its label
  says so ("Call 555 0100 to book"); with no such link, it goes. A status
  the page does not compute ("Open today") goes too.
- P5. Fill the width: no row with an empty half and no lone card. The
  remaining content takes the row, or a related block of similar size moves beside it. A much smaller one (an address beside the hours) joins that block instead.
- P6. Fit the height: each section is as tall as its content plus the
  page's own spacing. Drop fixed and viewport heights and tracks kept for
  something that is gone. A card ends where its content does, not
  stretched to a taller neighbour.
- P7. One form per kind: items of one kind share
  one list, table, or grid whose rows are full and aligned.
- P8. One scale: bring type sizes, spacing, radii, and weights down to the
  few steps the page uses most. One style for the primary action; the rest
  are quieter.

Then run `render.mjs compare` again and work until it is quiet: no FIX, no
block it reports as newly empty, and each word, color, or font it reports as
new comes from the request. Nothing under "Never remove" changed and every
fact in the request is on the page. If the page already meets P1–P8, change
nothing.
