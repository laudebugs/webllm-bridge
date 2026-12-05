# Visual: layout, type, colour, motion

## Hierarchy and layout

- **Squint test:** blurred, the main action is seen first and the least important last. [15958]
- Rank elements by how often and how much they matter, then give size and position to match. Quieten, hide or remove the rest. [15958] [14635]
- Space between groups at least twice the space within them (8 inside, 16 or more between). [13874] [16101]
- Make things identical or clearly different. 32 beside 36 reads as a mistake; 18 beside 36 reads as intent. Same for weights and greys. [16101] [14878]
- Equal columns claim equal importance. Use unequal proportions when the content is unequal. [13356]
- Nested corners are concentric: outer radius = inner radius + the padding between. [13874]
- Align optically: slightly less padding on the icon side of a button; match icon stroke to text weight. [13874]
- Choose density on purpose: work tools can be dense [13778] [15260]; keep first-time tasks sparse.
- Components respond to their container, not the viewport. [13900] [15946] [8585]
- Check every width between the mocked ones. [8611]

## Type

- Pick the body face first, then add a second only to carry something the first cannot. Each face gets a stated job. [15564] [13862]
- Reading measure about 60 to 75 characters; body line height about 1.5; controls tighter. [14635] [13874] [15260]
- Size text and its vertical spacing in `rem`; never shrink the root. Test with a large browser default (32px) as well as zoom. [8610] [13916]
- Fluid type: `clamp()` with rem bounds and a rem term, and a smaller ratio on small screens (about 1.2) than large (about 1.25). Rem clamps derived from pixel breakpoints can still shrink text for users with a large root, so test. [13889] [13880]
- Avoid several near-identical sizes: collapse 18/16/14 into two. [16273]
- `tabular-nums` for figures that line up or tick. [16521] [13874]
- `text-wrap: balance` for headings, `pretty` for body. [13911]
- Check the fallback font at real heading sizes. [13343]

## Colour

- Build ramps and states in OKLCH; equal HSL lightness is not equal to the eye. Hover is roughly lightness plus or minus 0.1. [14827] [13908]
- Start from backgrounds and surfaces, then choose text and accents that pass on the surface where contrast is lowest. [15260]
- Every palette step has a job, and components use role names (`text-secondary`, `accent-solid`), never `blue-500`. [13874] [15878]
- Text 4.5:1, large text and UI parts 3:1, measured against the surface directly behind. [13874] [15260]
- A brand colour that fails contrast is usually a pairing problem: keep the hue, build tested pairs. [13849]
- Never colour alone for status or selection. [15260] [13929]
- Dark mode is its own palette: raised surfaces lighter, accents retuned, images redrawn where needed, every screen looked at. [10304] [15733] [8659] Show elevation with lighter surfaces rather than shadows [15292], and check logos. One variable often does two opposite jobs. [10304]
- Follow the system theme by default. Add a toggle only if the audience will use it, and never turn a temporary override into a permanent one. [8037] [8036]
- Charts: sequential scale for magnitude, diverging only around a real midpoint, missing data distinct from zero. [11012] [16429]

## Motion

- Motion must explain something: where it came from, where it went, what changed. [15978] [15418]
- Frequent actions are instant or nearly. Pleasant animations stacked on a repeated path feel slow. [15978] [13874]
- Enter with ease-out, leave with ease-in and more quietly; hover in around 125 to 150 ms, out slower. [8627] [13874]
- Grow popovers from their trigger. [13874]
- Interruptible: reversing starts from the current position. [15418]
- Animate `transform` and `opacity`; never `transition: all`. [8627] [13874]
- Put movement inside `prefers-reduced-motion: no-preference`, with a calm fallback such as a fade. [8640] [15292]
- Spend delight on the core action's success, not on errors or routine chrome. [14958] [13869]
