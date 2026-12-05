# Not looking generic or AI-made

The reading behind these skills says little about this directly: a few articles, some of them promotional or praising the very look listed below. Treat this file as mostly judgment, and let `taste.md` correct it.

## Tells

Any one can be right for a reason. Three or more without a reason reads as a template.

**Page shape:** centred headline over a product shot, logo strip, three icon cards, bento grid, quote cards, accordion FAQ, closing call-to-action band. [13835] [13927] Several of these work; the tell is using them unexamined.

**Surface:** dark background with blurred glows, gradient headline text, gradient borders, glass panels, thin 1px lines and grid or dot backgrounds, one sans-serif everywhere, stylised product mock-ups. Trend and technique articles list many of these approvingly [13863] [14934]; calling them tells is judgment.

**Kit:** a component library's or generator's untouched defaults [8611] [13843], an icon in a tinted square above every heading, every section in an identical card.

**Content:** slogans that could belong to any product, "Get started" everywhere, round invented statistics, made-up testimonials, stock people, emoji as icons.

**Behaviour:** only the happy path exists; no empty, error or long-content states.

The question that catches most of it: **what on this screen could only belong to this product?**

## What gives character

1. **Real material.** The product's actual data, interface, photos and worked examples. Specific beats polished.
2. **One idea from the subject, repeated** across a few places: type, dividers, numbering, empty space, colour. A motif lifts a competent design and cannot rescue a weak one. [16103]
3. **Composition chosen for this content.** Decide what matters and what belongs together before picking a grid. [13356]
4. **Type with a reason.** A face whose quirks suit the subject, instead of "clean, modern, friendly". [16439] [13862] (Inter and the system stack are fine for work tools but distinguish nothing.)
5. **Two or three borrowed sources, one dimension each:** colour from one, layout from another, type from a third. Never copy one whole [8611], and look outside software too.
6. **Care in ordinary parts:** focus rings that belong to the identity [13898], list markers [13882], aligned figures, good empty states, well-written errors.
7. **One strict constraint,** held everywhere: one typeface on a character grid [13866], or monochrome with one signal colour.
8. **Feel on the core action.** One interaction that responds in a way people remember. [14958]

Restraint is character too: a fast, focused tool earns affection while looking plain. [15978] But removing ornament without adding substance leaves a page that is merely thin. Replace what you cut with larger type, real content or a stronger composition.

## Keeping generated UI on the system

Without guidance, a generator writes raw markup, invents component props and skips content rules. In a project that will be built on repeatedly: [12830] [13395]

- keep a short design file: tokens, the motif, voice, and rejected-versus-preferred examples [312] [11786]
- make wrong combinations impossible in component APIs, and lint what can be checked (raw hex values)
- allow exceptions only with a written reason
