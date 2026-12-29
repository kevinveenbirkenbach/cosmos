# 018 - A Guide that Works

## User Story

Amal runs the web page of a small library in Amman. She reads about cosmos
at lunch, opens the guide, copies ten lines and reloads her page. The sky is
there before the tea is cold. She has read no source file and asked nobody.

As somebody who has never seen cosmos, I want every example of the guide to
work in my own page as it is printed, and every sentence of it to be true, so
that I have a sky behind my page in ten minutes, on the first try.

## Decisions (proposed 2026-12-24; confirmed with the commit that adds them)

1. **The guide is run, not read**: a test takes the code blocks out of
   `docs/embedding.md` and runs them in a page. No second copy of an example
   stands in a test. Rejected: copying the examples into the tests, because
   the copy stays green while the guide goes wrong; comparing the wording of
   the guide, because a sentence may change and stay true.
2. **The promise counts**: where the library does something else than the
   guide says, the guide is right until the owner decides otherwise. The
   fault is repaired under the requirement it breaks, not under this one.
   Rejected: bending the sentence to the fault.
3. **The smallest change to the text**: a sentence is added or changed only
   where a stranger went the wrong way, and the guide grows by at most ten
   percent. Rejected: a second guide for beginners, because two guides
   disagree sooner or later.
4. **Nothing new in the library**: no setting, attribute, event, property or
   dependency comes from this work.
5. **Tests stand beside their neighbours**: a promise without a test gets one
   behaviour test in the folder that holds the tests of its kind. The tests
   that read the guide stand in `tests/e2e/guide/`, because core pulls the
   folder of the role without `docs/`; beside them stand the promises about
   the page around the sky, because the folder of the role is full.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["🚶 A · Stranger"]
        A1["📄 Four pages from the guide"] --> A2["📝 Every wrong turn"]
    end
    A2 --> B1
    subgraph B["📋 B · Promises"]
        B1["🗂️ One row per promise"] --> B2{"🧪 Test there?"}
        B2 -- "🔴 no" --> B3["➕ One behaviour test"]
        B3 --> B4{"🟢 Green?"}
        B4 -- "🔴 library differs" --> B5["🧾 Fault to its own requirement"]
    end
    B2 -- "🟢 yes" --> C1
    B4 -- "🟢 yes" --> C1
    subgraph C["✏️ C · Guide"]
        C1["🧩 Smallest change"] --> C2["▶️ Run the examples"]
        C2 --> C3{"💬 Operator feedback?"}
        C3 -- "✏️ changes" --> C1
    end
    C3 -- "👍 fits" --> D1["🏁 Merge, hand-over"]
```

## Acceptance Criteria

### Examples

- [x] A test reads the code blocks of `docs/embedding.md` and runs every one
  of them in a page.
- [x] An example that is broken on purpose turns that test red (each of the
  five was broken once, and each time exactly its test failed).
- [x] A code block of a new kind, which the test does not know how to run,
  turns it red as well, between fences or only indented, also inside a list
  item (`tests/e2e/guide/guide.test.mjs`).

### Promises

- [x] Every attribute, property, event, setting, cookie, hotkey, slot, frame,
  content policy and colour variable the guide names has a test that fails
  when the promise breaks.

### Stranger

- [x] A page under a strict Content Security Policy shows the sky without a
  violation.
- [x] An app that mounts and removes the sky several times leaves one sky
  while it is mounted, and none and no hotkey after it.
- [x] A page inside a frame gets the colours and draws nothing until the
  visitor explores.
- [x] A page written from right to left, with a dialog and shortcuts of its
  own, keeps both and shows the sky.

### Text

- [x] `docs/embedding.md` is at most ten percent longer than before
  (`wc -m`).

### Tests

- Unit: `tests/regional.test.mjs`: 25 km around the place, at most 16 tiles,
  and a new try after a minute. `tests/e2e/guide/guide.test.mjs`: a code block of a new
  kind, a fence that cannot be read, and an example that is missing or stands
  twice stop the reader of the guide.
- Integration: n/a: the guide speaks of one library without a service.
- E2E: `tests/e2e/guide/` for the examples, the four pages and the promises
  about attributes, settings and events; the specs of the role for the rest,
  in Chromium, Firefox and WebKit.

### What no test here can prove

- What `https://cosmos.infinito.nexus/js/` serves on a given day. The tests
  answer for that address from the library of the same commit.
