# Review checklist

Each line is a question. A "no" is a candidate finding, not a verdict: check it matters for this person and job. Numbers refer to `../../make-design/references/sources.md`.

## Purpose
- Can a newcomer tell what this is and what to do first, from the screen alone? [15958]
- Is the most frequent action the easiest? [15958]
- Does the main screen show the thing the person came to find out or change? [3340]
- Is any element answering no question? Try removing it. [16273] [11021]
- Is anything copied from a convention or competitor that this person doesn't need? [13852]

## Intuitiveness
- Is each control where its effect appears? [15958] [15973]
- Does everything tappable look tappable, and nothing else? [15100] [13852]
- Does every action visibly do something, quickly? [8037] [16619]
- Are core actions visible without opening a menu? [15100]
- Do names match the person's words, not the system's? [16619] [10270]
- Is the right control used (visible options for few, typed or calendar dates, no number inputs for IDs)? [13845] [15958] [14602]
- Are dangerous actions distinct, undoable or clearly confirmed? [15569] [15846]
- How many taps to get out of any mode? [15978]
- Does anything manipulate: pre-ticked boxes, pre-added extras, hidden exits, stacked pop-ups? [2670] [13927]

## Hierarchy, layout, type
- Squint: does the right thing come first? [15958]
- Is grouping clear from spacing alone? [13874]
- Any near-miss sizes, greys or alignments? [16101] [14878]
- Is too much emphasised? [11051]
- Readable measure, size and line height; still fine with large default text? [8610] [14635]
- Anything clipped, wrapping badly or scrolling sideways at 320? [14996] [312]

## Colour and themes
- Contrast against the surface directly behind, in each theme and state? [13874]
- Is any meaning carried by colour alone? Try grayscale. [13929]
- In dark mode: do surfaces, shadows, images and accents still work? [10304] [8659]

## States and words
- Do loading, empty, error, success and offline states exist and help? [8611] [13869]
- Long names, missing data, 0 and 1,000 items? [8611] [15958]
- Do buttons name outcomes and errors say what to do next? [13874] [13869]
- Could any sentence appear on any other product? Cut or replace it.
- Is anything invented: testimonials, logos, statistics?

## Accessibility
- Keyboard only: reach everything, sensible order, visible focus, no traps, focus returns after dialogs? [13920] [13898] [13923]
- Labels, names, alt text, headings, landmarks? [13929] [14996]
- 200% text zoom and 320 wide without loss? [14996] [312]
- Touch targets large enough and not overlapping? [13874]

## Motion
- Does each animation explain something and stay out of the way of repeated use? [15978]
- Interruptible, and calm under reduced motion? [15418] [8640]
- Does anything move or play on its own? [13864]

## Genericness
- Run the tells in `../../make-design/references/character.md`. Which are present without a reason? [13863]
- What here could only belong to this product? If the answer is "the logo", say so.
- Are library defaults showing through? [8611]
- Is there one recurring idea from the subject? [16103]

## Trust
- Does it ask for anything the job doesn't need, above all payment, identity or health details?

## Speed and stability
- Does anything jump while loading? [16032]
- Does anything lag behind simple input? [15978]
