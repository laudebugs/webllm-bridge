---
name: make-design
description: Use when designing, prototyping, building or restyling anything with a visual interface, or asked for design options or to make something look better.
---

# Make design

A design succeeds when a particular person gets a particular job done without having to think about the interface. Looking good and looking original serve that; they don't replace it.

Left to defaults, a model produces the average of every interface it has seen: the safe layout, the usual component kit, the familiar copy. Nothing is wrong with any single choice, and nothing was decided. Each step below exists to force a decision.

## 0. Size the work

| The request | Do |
|---|---|
| A small change inside an existing product | Steps 1 (three sentences), 3 and 4. Follow the product's existing patterns and tokens. Choose the approach yourself and mention the alternative you rejected. |
| A new screen or feature | All steps. Offer directions and let the user pick. |
| A new product, or "I have this idea" | All steps. Spend most effort on 1 and 2. |
| "Quick prototype" | Steps 1, 3 and 4, with a rough version of 2 in a few lines. In step 4, render it and fix what blocks the job. Say what you faked. |

Read `taste.md` in this folder first. It holds what this user likes and dislikes, and it outranks the general rules.

## 1. Frame the problem

Write these down, short, before drawing anything. Take what you can from the request and the codebase; ask only for what would change the design.

- **Who and when:** the person, their device, and the situation, including the most stressful one that is realistic.
- **Job:** what they are trying to get done, and what they do today instead. Their workaround is the thing to beat.
- **Why switch:** what becomes clearly better. A marginal gain rarely moves someone off a habit. [13857] [13855]
- **Success:** one observable test ("a new user records an expense in under 30 seconds").
- **Frequency:** the one or two actions done constantly, and the rare ones. [15958]
- **Not doing:** what is out of scope, so omissions are decisions. [3179] [11786]

Then try deleting. Remove each feature and each form question [11021] that the success test does not need before arranging what is left.

## 2. Offer different directions

Give two or three directions that differ in **how the thing works**, not in colour or corner radius. If two of them could share the same wireframe, they are one direction. Read `references/directions.md` for ways to force them apart.

For each direction, give:

- a name and one sentence of idea
- a rough sketch (ASCII, or a real mock if cheap) and the implementation route
- what it makes easy, what it makes hard, and who it is wrong for

Recommend one and say why.

When the choice depends on feel (motion, density, an unusual interaction), build the cheapest working version of each instead of describing them. A working prototype turns "should we?" into "how?". [10304]

Wait for a choice on new products and features. Otherwise choose, and say so.

## 3. Build

Read the reference that matches what you are about to do:

| File | Covers |
|---|---|
| `references/intuitive.md` | structure, navigation, controls, forms, states, copy |
| `references/visual.md` | layout, type, colour, motion |
| `references/character.md` | not looking generic or AI-made |
| `references/build.md` | accessibility and front-end implementation |

Work in this order, because each layer depends on the one before: real content, structure and flow, states, hierarchy and type, colour, character, motion.

- Use real or realistic content, including the ugly cases: long names, missing values, 0 items, 1,000 items. Never use lorem ipsum. [8611] [15260] Never invent testimonials, logos or statistics.
- Design loading, empty, error and success states with the main screen, not after it. [8611] [13869]
- Keep behaviour conventional; people should not have to learn your buttons. [14635] [13861] Put originality into content, composition, type and one recurring idea.
- In an existing codebase, reuse its components and tokens. Adding a second button style is a defect.

## 4. Verify what you made

Look at it rendered. Code that is correct can still look and behave wrong. [10304]

Use the `make-design-review` skill on the result, fix what it finds that is serious, and report what you left.

## 5. Suggest what was not asked for

Finish with two to four ideas, each tied to the user's job, with its cost and what it would replace. Find them by asking:

- What would this do if it worked by magic, and how close can we get? [14635]
- What does the person do immediately before and after this? [2958] [11030]
- Which step could disappear because the system already knows the answer?
- What happens the hundredth time? Shortcuts, memory, bulk actions. [13855]
- What would make it fail for someone offline, in a hurry, on a small screen, or using a keyboard?

Offer them. Do not build them unasked.

## Handoff

Report:

- what you built and where it is
- the direction chosen and the main one rejected
- what is faked or untested, and the ideas from step 5
- the single next thing to try with a real user

Watching even one person use it teaches a great deal. [118]

When the user reacts to a design ("I hate that", "more like this site"), add it to `taste.md` with the reason, so the next design starts there.

## About these rules

Written 2026-12-03. Bracketed numbers point to `references/sources.md`, the articles these rules were drawn from. Rules without a number are judgment. Treat all of them as defaults with reasons, and break one when the reason does not apply; say that you did. Browser support claims age quickly, so check them before depending on a feature.

## Deeper tools, when installed

| Skill | For |
|---|---|
| `design-taste-frontend` | art-directing a public marketing page or portfolio |
| `refactoring-ui` | repairing hierarchy |
| `emil-design-eng` | motion polish |
| `ios-hig-design` | Apple platforms |
| `web-typography` | type |
| `dataviz` | charts |
| `shadcn` | that component kit |

Keep steps 1, 2 and 4 from this skill when using any of them.
