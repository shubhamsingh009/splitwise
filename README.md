# Tripsplit

A quiet little ledger for group trips. Add the people who came along, log what each of them paid,
and Tripsplit totals it up and works out who owes whom — with only the transfers needed to settle.

No accounts, no server, no build step. Everything runs in the browser and stays in `localStorage`.

```
+---------------------------------------------------------------+
|                                                               |
|    T R I P S P L I T                                          |
|    every trip expense, split once                             |
|                                                               |
+---------------------------------------------------------------+

             /\                          /\
            /  \        /\              /  \
           /    \      /  \            /    \
      ____/      \____/    \__________/      \____
     /                                             \
    /   ·     ·      the road through the valley   \
   /_______________________________________________\
```

---

## Table of contents

1. [Features](#features)
2. [The four split modes](#the-four-split-modes)
3. [Workflow — using the app](#workflow--using-the-app)
4. [Workflow — how the maths runs](#workflow--how-the-maths-runs)
5. [Page map](#page-map)
6. [Files](#files)
7. [Run it](#run-it)
8. [Data and limits](#data-and-limits)
9. [Ideas not built yet](#ideas-not-built-yet)

---

## Features

### 1. Trip members

- **Add people by name** in the "Who's on the trip?" card. Names are trimmed, inner whitespace is
  collapsed, and duplicates are rejected case-insensitively (*"nitesh"* vs *"Nitesh"*).
- **Remove a person** with the `×` on their chip. Removal is blocked while that person has paid for
  an expense, so the ledger can never point at a missing payer — delete their expenses first.
- **Live count** ("3 people") in the card header, and a friendly hint line for empty or invalid
  input.
- Every new person instantly appears in the payer dropdown and in the split participant list.

### 2. Expenses

- **Log an expense** with a description, an amount, and **who paid**. The description is optional
  (it falls back to "Expense"), the amount must be greater than zero, and the payer must be someone
  on the trip.
- **Amounts are entered in rupees** with paise allowed (`step="0.01"`, commas accepted as decimal
  separators) and are stored internally as **integer paise**, so no floating-point drift.
- **Full expense list** with the amount, the payer, and a one-line summary of how it was split
  ("split 3 ways", "custom amounts", "split by shares", "split by percentage").
- **Delete** any expense with the row's `×`. Balances, the total, and the settlement list recompute
  immediately.
- **Newest expense sits at the top** of the list, so the thing you just added is where you look.

### 3. Per-expense split control

- A **segmented control** picks the split mode for *this* expense: `Equally · Exact · Shares · %`.
- **Participant checkboxes** decide who this expense applies to. Unticking someone removes them from
  this expense entirely (they pay nothing toward it) without affecting any other expense.
- **Per-person value inputs** appear next to each participant; their meaning and unit change with the
  mode (blank for equal, `₹` for exact, `×` for shares, `%` for percent) and are disabled for people
  who are unticked.
- **Live allocation hint** under the rows tells you what the current input will produce:
  - equally → `"3 people · ₹406.67 each"`
  - exact → `"₹120 left to assign"` / `"₹45 over the total"` / `"All of ₹1,220 assigned."`
  - shares → `"6 shares in total · one share is ₹203.33"`
  - percent → `"100% assigned."` / `"15% left to assign."`
  Warnings turn the hint bold in the accent-rose colour.
- **Submit-time validation** mirrors the hint: exact amounts must sum to the expense total, percentages
  must total 100%, shares must be above zero, and at least one participant is required. Errors appear
  in the form's hint line and never create a partial record.

### 4. Edit in place

- The `✎` button on any expense row **loads that expense back into the form**: title becomes
  "Edit expense", the submit button becomes "Save changes", and a **Cancel** button appears.
- The draft is restored exactly — the payer, the split mode, the participant checkboxes and each
  person's value — so you can change one number or switch the whole mode.
- The row being edited is **highlighted** in the list, and the form scrolls into view with the
  description field focused.
- **Cancel** (or saving, or deleting that expense) restores the form to plain "Add an expense" mode.
- Saving updates the record **in place**, keeping its identity and its position in the list, so the
  split never double-counts an edited expense.

### 5. The tally and settlements

- **Total spent** for the whole trip, in large type at the top of the dark split panel.
- **Average per person**, with the member count.
- **Per-person ledger**: for every member, how much they *paid*, how much their *share* is, and the
  resulting balance — `gets ₹X` (owed to them), `owes ₹X`, or `settled`.
- **"Who pays whom"**: the minimum practical list of transfers that squares everyone up. Balances that
  cancel are skipped, so four tangled debts can collapse to two payments.
- Empty states everywhere: no members, no expenses yet, and "All square — nobody owes anything."

### 6. Safety and persistence

- **Autosave** to `localStorage` under the key `tripsplit.v1` after every change — closing the tab
  and coming back keeps the trip.
- **Defensive loading**: malformed JSON, missing fields, unknown split modes, or expenses pointing at
  a removed payer are ignored rather than crashing the page.
- **Backwards-compatible data**: expenses saved before split modes existed are migrated on load to an
  equal split across everyone.
- **"Start over"** in the header clears the whole trip after a `confirm()` — the only destructive
  action, and it is never one click away.
- **Private-browsing resilient**: if storage is unavailable, the app still works for the visit.

### 7. Rounding you can trust

- All arithmetic runs in **integer paise**, never floats, so `₹1,220 ÷ 3` cannot slowly drift.
- Splitting uses **largest-remainder allocation**: each person gets the floor of their exact share, and
  the leftover paise go to the largest fractional parts. Shares therefore **sum to exactly the expense
  total**, every time.
- Because every expense distributes exactly its own amount, all member balances **sum to zero** — the
  settlement list always fully resolves.

### 8. Look, feel and accessibility

- **Lilac Meadow theme**: soft `#f3f3f6` page, lavender wash over a golden-hour mountain photo, deep
  `#25203d` split panel, `#5f4fb8` accent, pill buttons, 22px card corners, Plus Jakarta Sans.
- **Painted hero**: three seeded canvas layers of meadow florets and straws, floating ₹ coins drawn
  as SVG symbols, drifting pollen, and subtle pointer parallax — all decorative (`aria-hidden`), with
  no image assets beyond the photo.
- **Motion respects the user**: a `prefers-reduced-motion` block disables the parallax, drifting pollen
  and reveal animations.
- **Responsive** at 900px, 760px and 430px: two columns become one, the hero type and stage scale
  down, and the participant rows stay tappable on a phone.
- **Screen-reader friendly**: `aria-live` hint lines, `aria-pressed` on the mode buttons, labelled
  inputs and icon buttons (`aria-label="Delete Dinner"`), and real `<button>` elements throughout.
- **Keyboard first**: everything is a form or a button, so Tab/Enter work without a custom key map.

---

## The four split modes

| Mode | You type | Who pays what | Example on ₹1,000, A + B + C |
| --- | --- | --- | --- |
| **Equally** | nothing — just tick people | the amount divided by the number of participants | ₹333.34, ₹333.33, ₹333.33 |
| **Exact** | each person's rupee amount | exactly what you typed | A ₹600, B ₹350, C ₹50 |
| **Shares** | a share weight per person | amount × (weight ÷ total weights) | A 2, B 1, C 1 → ₹500, ₹250, ₹250 |
| **Percent** | a percentage per person | amount × percent ÷ 100 | A 50%, B 30%, C 20% → ₹500, ₹300, ₹200 |

Only people with a tick participate. In every mode the sum of shares equals the expense total — leftover
paise are handed out by largest remainder, not lost.

---

## Workflow — using the app

```
  START
                       |
                       v
+----------------------------------------------+
| 1. WHO'S ON THE TRIP?                        |
|                                              |
| type a name, press Add                       |
| -> chip appears, count updates               |
| -> payer dropdown updates                    |
| -> duplicate names are refused               |
+----------------------------------------------+
                       |
                       |  each person
                       v
+----------------------------------------------+
| 2. WHAT WAS IT FOR?                          |
|                                              |
| description (optional) + amount              |
| -> amount must be above zero                 |
| -> "Paid by" credits the payer               |
|    the full amount, not their share          |
+----------------------------------------------+
                       |
                       v
+----------------------------------------------+
| 3. WHO SHARES IT?                            |
|                                              |
| tick the people it applies to                |
| -> unticked = pays nothing for it,           |
|    other expenses are untouched              |
+----------------------------------------------+
                       |
                       v
+----------------------------------------------+
| 4. HOW IS IT SPLIT?                          |
|                                              |
| Equally | Exact | Shares | %                 |
| -> live hint on every keystroke:             |
|      "3 people - Rs 406.67 each"             |
|      "Rs 120 left to assign"                 |
|      "100% assigned."                        |
+----------------------------------------------+
                       |
                       |  checked
                       v
+----------------------------------------------+
| 5. ADD EXPENSE                               |
|                                              |
| exact != total, percent != 100 or            |
| no participants -> hint, not saved           |
| repeat 2-5 for fuel, food, stay...           |
+----------------------------------------------+
                       |
                       |  repeats
                       v
+----------------------------------------------+
| 6. THE TALLY (always live)                   |
|                                              |
| total spent + average per person             |
| paid | share | gets / owes / settled         |
| "Who pays whom" transfers                    |
| edit with the pencil, delete with x          |
+----------------------------------------------+
                       |
                       v
  DONE - everyone transfers the listed
  amounts and every balance hits zero.
```

---

## Workflow — how the maths runs

```
USER ACTION                  MEMORY                        ON SCREEN
-----------                  ------                        ---------
add member    ---->   state.members[]        ---->  chip + count + payer option
submit expense ---->  state.expenses[]        ---->  row in the expense list
                      { label, cents, payerId,
                        split: { mode,        equal | exact | shares | percent
                                 parts } }     { id: value } per participant
                              |
                              v
+--------------------------------------------+
| sharesFor(expense)                         |
|                                            |
| participants = people inside parts         |
|      (everyone when parts is empty)        |
|                                            |
| exact   -> round(value * 100)              |
| equal   -> allocate(cents, [1,1,1...])     |
| shares  -> allocate(cents, weight)         |
| percent -> allocate(cents, percent)        |
+--------------------------------------------+
                      |  allocate(): floor every ideal share,
                      |  then hand leftover paise to the
                      |  largest fractional remainders
                      v
+--------------------------------------------+
| compute()                                  |
|                                            |
| paid[payer]    += expense.cents            |
| share[member]  += their share              |
| balance        =  paid - share             |
+--------------------------------------------+
                      |
                      v
+--------------------------------------------+
| settlements(rows)                          |
|                                            |
| debtors   = balances < 0, largest first    |
| creditors = balances > 0, largest first    |
| while both lists have entries:             |
|     pay min(debt, credit)                  |
|     advance whichever list hit zero        |
+--------------------------------------------+
                      |
                      v
+--------------------------------------------+
| render()  then  save()                     |
|                                            |
| every visible number redraws,              |
| then localStorage["tripsplit.v1"]          |
+--------------------------------------------+
```

Why the greedy settlement is enough: every transfer zeroes at least one balance, so it finishes in at
most *n − 1* payments — and since balances always sum to zero, it never gets stuck with a leftover.

---

## Page map

```
+=============================================================================+
|  [*] Tripsplit       Equal - exact - shares - percent [Start over]          |
+=============================================================================+
|                                                                             |
|  +-----------------------------------------------------------------------+  |
|  |  .-~~~~~ misty mountain photo, lilac wash ~~~~~-.                   |    |
|  |   ( meadow canvas )    ( coins )    ( meadow canvas )               |    |
|  |                                                                     |    |
|  |   [*]  Every trip expense,                                          |    |
|  |        split once.                                                  |    |
|  |        Add who came along and what each paid.                       |    |
|  |        ( Add an expense )  -------------> jumps to the form         |    |
|  +-----------------------------------------------------------------------+  |
|                                                                             |
|  +---------------------------+   +---------------------------------------+  |
|  | STEP ONE                  |   | THE TALLY                             |  |
|  | Who's on the trip?    3p  |   | The split                         3p  |  |
|  | [ name........ ] [Add]    |   | Total spent         Rs 1,200          |  |
|  | (shubham x) (nitesh x)    |   | Average Rs 400 per person             |  |
|  | (aryan x)                 |   | ------------------------------------- |  |
|  +---------------------------+   | shubham  paid 1,200  share 400        |  |
|                                  |                      gets Rs 800      |  |
|  +---------------------------+   | nitesh   paid 0      share 400        |  |
|  | STEP TWO                  |   |                      owes Rs 400      |  |
|  | Add an expense            |   | aryan    paid 0      share 400        |  |
|  | What was it for? [...]    |   |                      owes Rs 400      |  |
|  | Amount [ 0 ] Paid by [v]  |   | ------------------------------------- |  |
|  | How split?                |   | WHO PAYS WHOM                         |  |
|  | (Equally)(Exact)(Shares)  |   | nitesh   pays  shubham    Rs 400      |  |
|  |       (%)                 |   | aryan    pays  shubham    Rs 400      |  |
|  | [x] shubham  [ 1 ]        |   +---------------------------------------+  |
|  | [x] nitesh   [ 1 ]        |                                              |
|  | [x] aryan    [ 1 ]        |   +---------------------------------------+  |
|  | 3 people - 400 each       |   | EVERYTHING LOGGED                     |  |
|  | ( Add expense ) [Cancel]  |   | Petrol     Rs 500   shubham  [e] [x]  |  |
|  +---------------------------+   | Food       Rs 700   shubham  [e] [x]  |  |
|                                  | Cold drink Rs 20    aryan    [e] [x]  |  |
|                                  +---------------------------------------+  |
|                                                                             |
|  Tripsplit -- Made for the trip, not the spreadsheet.                       |
|  T R I P S P L I T   (large gradient wordmark)                              |
+=============================================================================+

under 900px the two columns stack: trip + form, then tally + list.
```

---

## Files

```
splitwise/
|-- index.html      markup: hero stage, member card, expense form, split panel, expense list
|-- styles.css      the whole Lilac Meadow theme, component styles, breakpoints, reduced motion
|-- app.js          state, storage, split maths, settlement, rendering, all event wiring
|-- meadow.js       canvas meadow layers, pollen, pointer parallax, nav shadow, scroll reveals
|-- serve.js        tiny Bun static server for local preview (no-store headers)
|-- vercel.json     Vercel static config: serve the repo root, no build step
|-- .vercelignore   keeps serve.js, this README and local notes out of the upload
|-- assets/
|   `-- trip.jpg    golden-hour mountain-road photo behind the hero
`-- README.md       this file
```

No dependencies, no bundler, no framework. `index.html` loads two plain scripts: `meadow.js` (the
decoration) and `app.js` (the app).

---

## Run it

**Straight from disk** — open `index.html` in any modern browser.

**Or with the included server** (recommended, avoids any `file://` storage quirks):

```bash
bun run serve.js          # http://127.0.0.1:5173
bun run serve.js 8080     # any other port
```

`serve.js` serves this folder on `127.0.0.1` and sends `cache-control: no-store`, so edits show up on
reload without a hard refresh. It only exists for local previewing — the site itself is static and can
be dropped on any static host.

---

## Deploy to Vercel

No build, no framework, no functions: Vercel serves the files exactly as they are on disk.

**From the dashboard**

1. Push this folder to a Git repository (GitHub, GitLab or Bitbucket).
2. On Vercel choose **Add New → Project** and import the repository.
3. Use **Framework Preset: Other**, leave **Build Command** empty, and keep **Output Directory** as
   `.` (already declared in `vercel.json`, so the settings usually need no changes).
4. Deploy. Every later push to the default branch redeploys automatically.

**From the CLI**

```bash
npx vercel          # preview deployment
npx vercel --prod   # production deployment
```

The CLI asks once to log in and link the folder to a Vercel project; nothing else is needed.

**What gets deployed**

| Deployed | Kept out of the upload |
| --- | --- |
| `index.html`, `styles.css`, `app.js`, `meadow.js`, `assets/trip.jpg` | `serve.js` (Bun-only local server), `README.md`, `.cloud-attachments/`, `.freebuff/`, `New Text Document.txt` |

The exclusions live in `.vercelignore`. `vercel.json` sets the output directory to the repo root,
enables clean URLs, and adds `nosniff`, referrer and permissions headers. There are no environment
variables, serverless functions or database to configure — trips stay in each visitor's own
`localStorage`, so every visitor has their own ledger and nothing is sent anywhere.

---

## Data and limits

- **Everything is local.** No network calls, no analytics, no upload. The one external request is the
  Plus Jakarta Sans stylesheet from Google Fonts; if it is blocked the page falls back to the system
  font stack and works exactly the same.
- **One trip at a time**, saved in this browser under `tripsplit.v1`. A different browser or profile
  starts empty, and clearing site data clears the trip.
- **Currency is fixed to INR** (`Intl.NumberFormat("en-IN", { currency: "INR" })`), formatted with
  Indian digit grouping and up to two decimals.
- **Member names are capped at 40 characters**, descriptions at 80.
- Very large trips stay exact — the maths is integer-only — but the tally is laid out for a readable
  handful of people rather than hundreds.

---

## Ideas not built yet

Marking a settlement as paid, UPI/QR handoff, multiple trips, expense categories, CSV or WhatsApp
export, budgets, filtering, and undo. The app deliberately stops at *add, split, total, settle*.
