# 013 - One Design from Panel to Credits

## User Story

Mia likes the sky behind her calendar, but on the phone she wants it to
stand still. She opens the settings and meets more than twenty buttons,
added over a year, one feature after another. After this work she finds her
switch at first sight, on the phone and at the desk, with finger, mouse,
keyboard or screen reader.

As a visitor of a page with cosmos, I want the panel, the explore mode, the
star cards and the credits to look and work like one piece, so that I can
change what I came for without a manual.

## Decisions (proposed 2026-12-22; confirmed with the commit that adds them)

1. **Inside the settled features**: order, grouping, labels, sizes,
   contrast, focus and messages may change. No setting, cookie key,
   attribute, event, hotkey or public property is added, renamed or
   removed. Rejected: a redesign with new features, because each of them
   needs its own requirement; a floating button in apps, because the sky
   stays in the background.
2. **Measured, not guessed**: WCAG 2.2 level AA is the floor: text 4.5:1,
   controls and focus ring 3:1 against the sky as it is drawn, targets of
   at least 24 x 24 CSS px, no loss at 320 px width and at 200 % text. The
   main actions on touch get 44 x 44 CSS px. Rejected: judging pictures by
   eye alone, because the sky behind the text changes with every hour.
3. **Every state is looked at**: panel, explore mode, cards and failure
   messages, at 1280 x 800, 390 x 844 and 844 x 390, at night and at noon,
   before and after. The pictures stay out of the repository;
   what a test attaches is in the CI artifact *playwright*.
4. **Left alone**: the drawing of the sky and the globe, everything under
   `upstream/`, and the credits roll, which decision 29 of 010 repairs.
   One exception (*proposal*, 2026-12-23; confirmed with the commit that adds
   it): star names and compass letters take a dark ink where the sky behind
   them is bright, because white ones were hard to read by day. The night
   looks as before.
5. **Second reader**: the change arrives as one pull request, and another
   model than its author reviews it before the merge.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["👀 A · Walk"]
        A1["📸 Photograph every state"] --> A2["📏 Measure contrast, targets, reflow"]
        A2 --> A3["📝 Findings, ranked by harm"]
    end
    A3 --> B1
    subgraph B["🛠️ B · Fix"]
        B1["🧩 Smallest change per finding"] --> B2{"🧪 Tests green?"}
        B2 -- "🔴 no: fix" --> B1
        B2 -- "🟢 yes" --> B3["📸 Photograph and measure again"]
        B3 --> B4{"📏 Finding gone?"}
        B4 -- "🔴 no" --> B1
    end
    B4 -- "🟢 yes" --> C1
    subgraph C["🔎 C · Second reader"]
        C1["🤖 Review by another model"] --> C2{"💬 Operator feedback?"}
        C2 -- "✏️ changes" --> B1
    end
    C2 -- "👍 fits" --> D1["🏁 Merge, release, hand-over"]
```

## Acceptance Criteria

### First look

- [x] At 390 x 844 the freshly opened panel shows every button of the
  groups Mode and Place and view without scrolling (Playwright, bounding
  boxes).
- [x] Every group of the panel has a visible heading or label, and its
  accessible name says the same (Playwright).

### Seeing

- [x] Text of the panel, the star card, the explore controls and the
  Credits section holds 4.5:1 against the pixels drawn behind it at noon,
  at dusk and at night (Playwright, sampled canvas).
- [x] The focus ring of every control holds 3:1 against its surroundings
  at the same three moments (Playwright).
- [x] A pressed button differs from an unpressed one by more than its
  colour (Playwright, computed style).

### Operating

- [ ] Every control is at least 24 x 24 CSS px, and on a touch screen the
  buttons of the group Mode and the Close buttons are at least 44 x 44
  (Playwright). Open for three: the links inside a credit sentence are
  15 px high, the map line is 16 px high, and on a touch screen with a root
  font of 62.5 percent the buttons of the roll are 27.5 px instead of 44.
  All others keep the 24 px, also at that root font.
- [x] Tab visits the panel's controls in the order they are seen, from top
  to bottom (Playwright).
- [x] Each Esc closes exactly one layer: card, explore mode, panel or roll
  (Playwright).
- [x] Closing the panel, the explore mode or the roll gives the focus back
  to the element that had it before (Playwright).

### Small screens

- [x] At 320 x 568, and at 390 x 844 with 200 % text, the panel scrolls
  only downwards (`scrollWidth <= clientWidth`) and no two of its texts
  overlap (Playwright).

### Failure

- [x] After a denied location, with a tile service that answers 404 and
  after a failed module load, the panel says what happened and what the
  visitor can do next, in an element that screen readers announce
  (Playwright).

### Proof

- [x] The pull request lists every finding with its measured value before
  and after, and what stays open (PR 61).

### Tests

- Unit: every changed function of `files/javascript/` keeps or gets its
  test under `tests/`.
- Integration: n/a: the change stays inside one library without a service.
- E2E: the criteria above run in the Playwright suite of the role; each
  new test fails on the state before its fix.
