# Building: accessibility and front end

## Accessibility, built in

- Real elements: `button` for actions, `a href` for destinations, headings by level, `nav` and `main`. A clickable `div` loses keyboard, middle-click and screen readers. [12863] [13874]
- Every input labelled; every icon-only button named by its purpose ("Search"). Decorative images `alt=""`. [15630] [13929]
- DOM order equals visual order. Don't reorder with CSS. [16764] [13919]
- `:focus-visible` outline of at least 2px at 3:1, offset, checked on every background and inside scrolling containers. [13898]
- Hit areas at least 24px, 44px for touch. [13874] [14635]
- Works at 320px width, 200% text zoom, keyboard only; never disable zoom. [14996] [312]
- Nothing available only on hover. Put hover styles in `@media (hover: hover)`. [13874] [13929]
- Announce changes: `role="status"` for routine, `role="alert"` for urgent. [13874]
- Move focus deliberately after a user action (step change, dialog), never on first load. [11021]
- Custom controls need role, value, state and keyboard behaviour; a headless library gives these without a look. [3813] [8611]
- Automated checks find only part of the problem [7100], and overlay widgets don't make a site accessible. [13849]

## Prefer the platform

| Need | Use |
|---|---|
| Dialog | `<dialog>` with `showModal()`, a visible close control [13923] |
| Menu, tooltip, popover | `popover` plus anchor positioning, with fallback; check support [13885] [13892] |
| Disclosure | `details` [13885] |
| Cards whose rows should align | `subgrid` [8575] [13904] |
| Layout that adapts without breakpoints | `repeat(auto-fill, minmax(…, 1fr))` [16379] [13900] |
| Component adapting to its slot | container queries (the container needs a size from outside) [13900] |
| Native controls matching the theme | `color-scheme`, `accent-color` [13905] |

## Fixes for common jank

- `min-height: 100dvh` or `svh` instead of `100vh`; `scrollbar-gutter: stable`; `scroll-margin-top` under sticky headers; `overscroll-behavior: contain` in drawers. [13885] [13905]
- `min-width: 0` on flex children that should scroll or truncate. [14673]
- `position: sticky` needs an inset, room in the parent and often `align-self: start`. [13888] [13909]
- Give media known dimensions (`width` and `height` or `aspect-ratio`) to prevent layout shift; aim for CLS of 0.1 or less. [16032]
- Use SVG icons, not icon fonts. [14449] [16113]
- `font-display: swap` or `optional`, with a metric-matched fallback. [16770] [13343]
- Apply the theme before first paint so it does not flash. [8642] [13848]
- Break long IDs and URLs (`overflow-wrap`); `nowrap` short badges. [13874]

## Prototypes

A prototype exists to answer a question; write the question at the top. Default to the lightest thing that can answer it. Use one self-contained HTML file for layout and interaction. Use the project's own stack when the prototype must live beside real code, and Pencil or Figma when the user works there. Fake the data and the backend, keep the content realistic, and list what is fake.
