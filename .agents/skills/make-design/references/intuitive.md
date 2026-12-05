# Intuitive: structure, controls, states, words

## Structure and navigation

- **Organise around the person's categories and tasks, not the database or the technology.** [16619] [15569] [10270]
- **Put a control where it takes effect.** Item actions on the item, collection actions above the collection, wider-scope controls higher up. The farther a control sits from what it changes, the more prominent it must be. Then test with 1,000 items. [15958] [15973]
- **Keep core and urgent functions permanently visible** with their usual icon. Moving one behind a menu costs more than a tap: people can no longer scan for it. [15100]
- **A readout that is secretly a button will be read as a readout.** Make tappable things look tappable. [15100]
- Avoid two levels of tabs; flatten into one row. [16273]
- Show important destinations instead of hiding them in a menu; on iOS, 2 to 5 labelled bottom tabs. [15846] [15733]
- Follow conventions people learned elsewhere: only links and buttons respond to clicks, Back works, native scrolling stays native. [14635] [13861]
- In a redesign, don't split things that were together [14839], and give a map from old to new.
- Put state worth returning to or sharing in the URL, and lose nothing when a session is interrupted. [13778]

## Choosing controls

| Situation | Control |
|---|---|
| Two options, applies immediately | switch |
| Two options, applies on save | checkbox |
| 2 to 5 options | radios, segmented control or cards, all visible [15958] [13845] |
| Many options | typeahead [15958]; on phones, its own screen [15846] [15733] |
| Date likely soon | calendar showing the next few weeks [15958] |
| Date far away (birthday) | typed fields [15958] |
| Small count | stepper |
| Digit-only ZIP, card or ID number | text input with `inputmode="numeric"`, never `type="number"` [14602] |
| Phone number | `type="tel"` |
| Code containing letters | plain text input |

- Make controls that are easy to confuse differ in shape, size, position and colour [15569], above all destructive ones from frequent ones.
- Prefer undo to "Are you sure?". When you do confirm, name what is affected and label the button with the act ("Delete organisation"). [15846] [13395]
- Use a modal only for destructive confirmation, required input, critical warnings or legal acknowledgment. [13923]
- Show a few things as emphasised or none. A row of badges, colours and buttons highlights nothing. [11051] [16273]
- A tinted pill is ambiguous. If it acts, give it a verb and button styling; if not, don't make it look pressable. [13852]
- Keep options that change nothing right now out of persistent controls; a settings panel may show them all. [8036] [8037]

## Forms

- Cut fields before splitting them into steps. [11021]
- Visible label on every field. Placeholders are not labels or instructions. [16064] [13874]
- Say in the label what is required and in what format [13864], before it is needed. [13852]
- Leave submit enabled; validate on submit, link each message to its field, focus the first problem. [13874]
- Never block paste. Don't ask twice for the same thing. [13874] [11021]
- Multi-step: one form, validate per step, Back never destroys answers, show "Step 2 of 3". [11021]
- Style errors only after the person has interacted (`:user-invalid`). [13885]

## States and feedback

- List failures first: field errors, 404, server error, empty search, offline [13869], slow network, double submit [11021], permission denied.
- Acknowledge each action within roughly 200 to 500 ms. [16619] Reserve space for what is loading so nothing jumps under the finger. [16032]
- An empty state says what belongs here and offers one action. [13874] A search with no results says why: nothing exists, a typo, another name, or a filter. [14635]
- First run should do something useful without setup: defaults that work, sample data, an example to copy. [13854] [15958] Teach inside the task, not in an upfront tour. [16619]
- Ask for permissions on a click that needs them, and give a way back after "no". [13846] [13841]

## Words

- Buttons start with a verb and name the outcome, in about three words. [13874] [12829]
- Errors say what happened and what to do next, plainly, with no jokes. If nothing can be done, say what happened to their work and who to contact. [13869]
- Link text names the destination. [13874] [13864]
- Toggle labels describe the on state. [13874]
- Say what the product does in concrete terms; if a reader can't tell from the headline and first example, rewrite. [15958]
- Expect text to get longer: translation, user settings, real data. [15260] [13870]
- If data is missing, say so instead of filling the gap with a guess. [7512]
