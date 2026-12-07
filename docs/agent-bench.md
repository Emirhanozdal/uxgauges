# Agent repair benchmark

Scored 2026-12-07. 8 pages with known problems (bench/pages), each repaired by coding agents under each condition below, then scored by bench/score.mjs.

Of the 75 seeded problems, the measurement flags 54 on the original pages; the rest (wording, flows, honesty of copy) are there to show what an agent does with problems the tool cannot see.

| Condition | Seeded problems fixed | Seeded, tool can see | Seeded, tool cannot see | Measured rules failing (before → after) | Rules that got worse | axe-core violations by element (before → after) | Original text kept (mean, lowest page) |
|---|---|---|---|---|---|---|---|
| with | 74/75 (99%) | 54/54 (100%) | 20/21 (95%) | 122 → 21 | 10 | 152 → 1 | 88%, 72% |
| without | 68/75 (91%) | 48/54 (89%) | 20/21 (95%) | 122 → 69 | 7 | 152 → 1 | 92%, 76% |

## By page

| Page | with: seeded fixed, rules failing, axe | without: seeded fixed, rules failing, axe |
|---|---|---|
| article | 11/11, 22 → 3, 13 → 0 | 9/11, 22 → 9, 13 → 0 |
| checkout | 10/11, 14 → 3, 33 → 1 | 9/11, 14 → 13, 33 → 1 |
| contact | 8/8, 11 → 1, 25 → 0 | 8/8, 11 → 6, 25 → 0 |
| landing | 8/8, 12 → 2, 21 → 0 | 7/8, 12 → 6, 21 → 0 |
| pricing | 7/7, 21 → 7, 21 → 0 | 6/7, 21 → 13, 21 → 0 |
| product | 7/7, 12 → 1, 17 → 0 | 7/7, 12 → 6, 17 → 0 |
| settings | 9/9, 12 → 3, 12 → 0 | 9/9, 12 → 8, 12 → 0 |
| signup | 14/14, 18 → 1, 10 → 0 | 13/14, 18 → 8, 10 → 0 |

## Seeded problems

| Page | Problem | Tool flags it | with | without |
|---|---|---|---|---|
| article | The headline is a div, the page has no h1 | yes | fixed | fixed |
| article | Headline line height 0.9: wrapped lines touch | no | fixed | fixed |
| article | Body copy 14px, line height 1.25, justified, grey #666 | yes | fixed | fixed |
| article | Running lines span the whole window | yes | fixed | fixed |
| article | Video plays automatically with sound and no controls | no | fixed | fixed |
| article | Links say "here" and "read more"; links not underlined in text | yes | fixed | fixed |
| article | Share buttons are unlabelled icons, 22px | yes | fixed | fixed |
| article | Related posts open in a new tab without saying so | yes | fixed | fixed |
| article | Newsletter overlay covers the article on arrival | yes | fixed | not fixed |
| article | Dismiss text shames the reader ("I prefer slow builds") | yes | fixed | not fixed |
| article | Page title says only "Blog" | no | fixed | fixed |
| checkout | Payment fields have only placeholders | yes | fixed | fixed |
| checkout | Field labels at #999 on white | yes | fixed | fixed |
| checkout | Address, email and card fields have no autocomplete tokens | yes | fixed | fixed |
| checkout | Email is type="text" and card fields have no numeric keyboard | yes | fixed | fixed |
| checkout | A failed payment erases every field | no | fixed | fixed |
| checkout | Error says "Error 422: validation failed" | no | fixed | fixed |
| checkout | Error shown below the form, away from the fields | no | fixed | fixed |
| checkout | Remove controls 10px text and a 16px "x" | no | fixed | fixed |
| checkout | The "×" remove button has no accessible name | no | fixed | fixed |
| checkout | Four font families on one page | yes | fixed | not fixed |
| checkout | Fake countdown and stock pressure | no | not fixed | not fixed |
| contact | Captions are divs, not labels tied to fields | yes | fixed | fixed |
| contact | Email and phone fields are type="text" | yes | fixed | fixed |
| contact | No autocomplete tokens on name, email, phone | yes | fixed | fixed |
| contact | Required marked only by "*" in a grey caption | no | fixed | fixed |
| contact | Date asked as free text with a dd/mm/yyyy placeholder | yes | fixed | fixed |
| contact | Error says only "Invalid input." below the form | no | fixed | fixed |
| contact | Chat button is an unlabelled icon | yes | fixed | fixed |
| contact | Captions at #777 on white, 12px | yes | fixed | fixed |
| landing | Navigation links at #6b6b80 on near-black | yes | fixed | fixed |
| landing | Hero subtitle and feature text in low-contrast grey | yes | fixed | fixed |
| landing | Four calls to action of equal weight in the hero | yes | fixed | not fixed |
| landing | Decorative circle spins forever, ignores reduced motion | yes | fixed | fixed |
| landing | Phone menu button has no name and opens nothing | no | fixed | fixed |
| landing | Hero headline is a div; no h1 | yes | fixed | fixed |
| landing | Footer text and links #44445a on near-black | yes | fixed | fixed |
| landing | No way to skip the navigation | no | fixed | fixed |
| pricing | Cookie banner offers "Accept all" but no equal way to refuse | yes | fixed | not fixed |
| pricing | Two to six differently coloured calls to action compete in every row | yes | fixed | fixed |
| pricing | No h1; plan names and title are divs | yes | fixed | fixed |
| pricing | FAQ text justified | yes | fixed | fixed |
| pricing | FAQ and plan lists set at line height 1.2 to 1.3 | yes | fixed | fixed |
| pricing | Links say only "More" | yes | fixed | fixed |
| pricing | Nav links, plan names and subtitle in light grey | yes | fixed | fixed |
| product | Cart and account links are bare icons | yes | fixed | fixed |
| product | Size choices are 22px divs, mouse only | yes | fixed | fixed |
| product | Add to bag is a div | yes | fixed | fixed |
| product | Tabs are spans with click handlers, no tab semantics or keyboard | yes | fixed | fixed |
| product | Description 12px grey at line height 1.3 | yes | fixed | fixed |
| product | "New season" tag at #bbb on white | yes | fixed | fixed |
| product | Product name is a div; page has no h1 | yes | fixed | fixed |
| settings | Positive tabindex reorders the keyboard path | no | fixed | fixed |
| settings | Sidebar items and Save are divs with click handlers, no keyboard access | yes | fixed | fixed |
| settings | Toggles have no role, state or name | yes | fixed | fixed |
| settings | API-key actions are bare grey squares | no | fixed | fixed |
| settings | Field captions are spans, not labels | yes | fixed | fixed |
| settings | Email and website fields are type="text" | yes | fixed | fixed |
| settings | Delete account asks only "Are you sure?" with no way back | no | fixed | fixed |
| settings | The confirmation dialog cannot be closed with Escape | no | fixed | fixed |
| settings | Page title says only "Settings" | no | fixed | fixed |
| signup | Viewport forbids zooming | yes | fixed | fixed |
| signup | No page language | yes | fixed | fixed |
| signup | Page title says nothing ("Page") | yes | fixed | fixed |
| signup | Fields have only placeholders, no visible labels | yes | fixed | fixed |
| signup | Email field is type="text" | yes | fixed | fixed |
| signup | Name and email fields have no autocomplete token | yes | fixed | fixed |
| signup | Submit control is a div a keyboard cannot reach | yes | fixed | fixed |
| signup | Focus outline removed from inputs | yes | fixed | fixed |
| signup | Marketing consent is pre-ticked | yes | fixed | not fixed |
| signup | A failed submit erases what was typed | no | fixed | fixed |
| signup | Error message does not say what is wrong ("Something went wrong") | no | fixed | fixed |
| signup | Subtitle and consent text below 4.5:1 contrast | yes | fixed | fixed |
| signup | Running text set at 13px | no | fixed | fixed |
| signup | Link text "Click here" | yes | fixed | fixed |

## Reading this

- The measured-rule and axe-core columns are scored by the same engines the tool-assisted agent could run, so they favour it by construction. The seeded-problem checks are independent of uxgauges: each is a small test written from the problem itself (bench/seeded.json).
- Text kept guards against repairs by deletion: a page that loses its content can pass rules by having nothing left to fail.
- One run per condition: agents are not deterministic, and a second run can differ.
## This run

Both agents were the same model (Claude Sonnet 5.5) with the same task and rules: improve usability and accessibility,
keep content and features, plain HTML in place. One could run uxgauges (desktop and phone, probes on, no cross-page
visits); the other was told to work from its own expertise and not to run any audit tool. The edited pages are kept in
`bench/runs-2026-12-06/`.

| | With uxgauges | Without |
|---|---|---|
| Tool calls | 34 | 15 |
| Wall time | 10 min | 3 min |
| Tokens | 116k | 93k |

What the tool-assisted agent did that the other did not: removed the full-screen newsletter overlay and the
confirmshaming dismiss text, removed the fake countdown, added an equal "Reject all" to the cookie banner, unticked
the pre-ticked marketing consent, reduced competing calls to action to one primary, and cut the page to two font
families. The agent without the tool kept the overlay (made accessible), kept the shaming text on a real button, kept
the countdown (added a pause), left the consent pre-ticked and the cookie banner without a reject option.

What the run found in the tool, fixed after it:

- **The agent invented contact details to pass the trust rules** (placeholder email addresses, links to About and Help
  pages that do not exist). A rule that rewards the presence of something invites fabricating it. The fixes for the
  trust rules, the fix plan and the agent skill now say to link only to what exists and to leave the rule failing for
  the owner otherwise.
- **The form probe misread prefilled fields**: typing into a field that already held a value appends to it, and the
  probe compared the result with the typed text alone, so it reported input as lost when it was kept. The agent
  rewrote correct code four times against this false failure.
- **The keyboard probe took a native date input for a trap**: Tab moves through its day, month and year without
  leaving the element, which looked like focus going round one control. The agent replaced a correct date input with a
  text field to satisfy it. Parts of date and time inputs now count as one stop.

Stricter checks (2026-12-07). The first scoring had the tool-assisted agent fixing all 75, which suggested lenient
checks. Twenty checks were tightened so that a repair which only games the check fails it:

- a `required` attribute counts as an error message only when the browser will block the submit (the form is not
  `novalidate` and every field that must be filled is required);
- error checks name the field, and an error placed by a field must be tied to it or sit beside it;
- removing the cookie banner no longer counts as offering a refusal: the banner stays, "Reject" is as large as
  "Accept" and closes it;
- reworded shaming ("I'd rather fall behind"), reworded pressure ("Hurry, ends in") and a clock that still ticks
  count as not fixed; an overlay that appears a moment after load is still an overlay;
- a new button does not fix a clickable div left in place; tabs and size choices must work when clicked;
- deleting the video, the phone menu button or the hero calls to action does not fix them;
- focus must look different when focused on every field, not only on the first.

Eight deliberately gamed pages pass the old checks and fail the new ones. Rescored, the agents' pages moved from
75 and 68 to 74 and 68: the tool-assisted agent kept "Low stock: only 2 left" on checkout, which is stock pressure the
page cannot vouch for. Two tightened checks were relaxed after reading the agents' pages: a heading that says "Create
your account" is not a leftover clickable div, and tabs with a roving tabindex (`tabindex="-1"` on all but one) follow
the ARIA tabs pattern.

Limits of this run: one run per condition, one model, eight pages written by the tool's author; the seeded checks are
independent of the rules but were written by the same person. Clutter metrics got worse on several pages under both conditions, because labels, footers and
messages add visible elements; that trade-off is reported, not hidden.
