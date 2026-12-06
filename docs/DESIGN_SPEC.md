# Liq Alarm design spec (v1.6.0)

Principles taken from how premium trading and wallet apps feel (no brand copied):
1. Depth comes from tone, not outlines. Surfaces step lighter as they come closer. No 1px borders anywhere.
2. One hero per screen. Everything else is quiet. The hero gets the biggest type, the most contrast and a soft tint.
3. A strict type scale with tabular figures for every number, so values do not jitter when they update.
4. An 8pt grid. Gaps are 8, 16, 24. Card padding is 16 or 20. Radii: 20 cards, 14 controls, full pills.
5. Custom controls, not stock Android ones: our own switch, sliding segmented control, pull-to-refresh space.
6. Accent (blue) means "you can act". Red, amber and green mean risk only. Nothing else is coloured.
7. Motion explains: numbers count up, the price dot travels, cards expand with a fade, the refresh pushes content down.
8. Labels sit ON the data they describe. A chart never needs a legend to be readable.

## Tokens
- Surfaces: L0 bg #0A0E14, L1 card #111823, L2 raised/control #172131, L3 pressed #1E2A3D. Hero card = L1 plus a risk-coloured gradient (0.22 alpha at top fading to 0).
- Text: primary #F2F5F9, secondary #A9B4C5 (AA on L1). Risk: red #EF4444, amber #F59E0B, green #22C55E. Accent #5B8CFF. Crowd bars #FFB05C.
- Type: display 56/800 (hero number), title 22/800, section 18/700, body 15/400, caption 13 secondary, label 12 caps +0.8 tracking.
- Spacing: 8 / 16 / 24. Header is fixed with a 16px fade scrim under it.

## Components
- Card: L1, radius 20, no border. Inner tiles L2.
- Position card: collapsed = symbol, side pill, status, 40sp number, mini rail. The worst card is a hero surface (gradient, 56sp, starts expanded).
- Chart: the rail with markers labelled in place: "Liq $x" at the tick, "Now $x" at the dot, "Worst day -x%" at the dashed line (with a "Past liq" chip if it crosses), "$x liq" over the two biggest crowd bars. "?" is an extra.
- Alarm: one hero (shield mark, state, what is watched, last check) with our own switch. One feedback channel: the toast under the header.
- Home: headline, one primary action, a live mini card as proof, trader rows with a fixed avatar slot.
- Settings: only useful items: wallet, notifications, version, source link, privacy line.
