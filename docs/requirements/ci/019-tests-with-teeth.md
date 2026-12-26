# 019 - Tests with Teeth

## User Story

Ines looks after cosmos in her evenings. A pull request turns one comparison
round, every check is green, and she merges it. The next morning a visitor
writes that the stars are gone. The tests ran, but none of them looked there.

As the maintainer of cosmos, I want a mistake that a visitor or an embedding
page would notice to turn a test red, so that a green check tells me something
about the sky and not only about the tests.

## Decisions (proposed 2026-12-25; confirmed with the commit that adds them)

1. **Broken on purpose**: the worth of the tests is measured by breaking the
   library, one small change at a time, in a throwaway copy: a comparison the
   other way round, plus for minus, a dropped line, an early return, a wrong
   constant. A change that leaves every unit test green is a survivor.
   Rejected: a coverage figure, because a line that ran is not a line
   somebody looked at.
2. **The visitor decides**: a survivor counts when a visitor or an embedding
   page would notice it. One that changes nothing anybody can see needs no
   test, and dead code is named and not tested.
3. **Unit level first**: a gap is closed by one more case in a test that is
   already there, else by a small test beside it. A browser test comes only
   where nothing but a browser can show the mistake.
4. **A test shows its teeth once**: a new test counts only when it was seen
   red on the broken library, with a message that names the broken behaviour,
   and green on the whole one.
5. **No teeth, no place**: a test that stays green whatever is broken in the
   module it speaks of, or that only repeats a constant or a text of the
   source, is repaired or removed.
6. **The tool stays outside**: the script that breaks the library is no part
   of the repository, and no dependency joins it. Rejected: a mutation run on
   every pull request, because it takes minutes and its survivors need a
   reader.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
    end
    P2 -- "🤖 yes" --> A1
    subgraph A["🔨 A · Break"]
        A1["🗂️ At most 400 changes"] --> A2["🧪 Unit tests"]
        A2 --> A3{"🔴 A test turns red?"}
    end
    A3 -- "🟢 none" --> B1
    subgraph B["⚖️ B · Judge"]
        B1{"👀 Visitor notices?"} -- "🙈 cannot" --> B2["🧾 No test"]
        B1 -- "💀 code nobody reaches" --> B3["🧾 Name the line"]
    end
    B1 -- "👁️ yes" --> C1
    subgraph C["🦷 C · Repair"]
        C1["➕ One more case or test"] --> C2{"🔴 Red when broken?"}
        C2 -- "🟢 no" --> C1
        C2 -- "🔴 yes" --> C3{"🟢 Green on the whole one?"}
        C3 -- "🔴 no" --> C1
    end
    A3 -- "🔴 yes" --> D1
    B2 --> D1
    B3 --> D1
    C3 -- "🟢 yes" --> D1["🏁 Table, merge, hand-over"]
```

## Acceptance Criteria

### Sky

- [x] What a page writes on its sky holds until the visitor chooses, for the
  horizon, the names, the articles, the hills and the map.
- [x] The night is painted with its stars, once for every change of the window
  and in its new size, and not behind a page with its own background.
- [x] The moon is painted where it stands, lit as far as it is, and moves
  nothing that is painted after it.
- [x] A layer in the air lies between two pictures, and a ground of the page
  replaces the own one.
- [x] A sky out of the page listens to nothing any more.

### Exploring

- [x] A finger that trembles picks a star, one that travels turns the sky, and
  two fingers zoom by as much as their distance grows.
- [x] Each arrow key turns the sky its own way, and the wheel never scrolls
  the page behind.
- [x] After the explore mode the page has its content, its focus and all its
  keys back.
- [x] The sky follows the phone the short way round, and only where the
  visitor allows it.

### Settings and film

- [x] The settings open on the mode that holds, each switch turns its setting
  there and back, and the focus returns to the opener.
- [x] Sound off leaves no note anybody can hear, and Pause holds the picture
  and the music together.

### Tests that got their teeth

- [x] The mean of the city lights is tested on a grid that holds lights.
- [x] A star name that finds no free place is tested with a star bright
  enough to have one.
- [x] The film ends with the last bar of its music, measured on the notes and
  not on the formula of the source.

### Tests

- Unit: `tests/sky/live.test.mjs` and `tests/sky/truth.test.mjs` for the sky,
  the settings and the film; `tests/explore/explore.test.mjs` for exploring;
  `tests/panel/fanfare.test.mjs` for the sound and the end of the film;
  `tests/globe/globe.test.mjs` for the city lights;
  `tests/explore/names.test.mjs` for the star names. The other files below
  `tests/` got a case or a sharper measure.
- Integration: n/a: the library speaks to no service in these tests.
- E2E: no new one for this requirement; the specs of the role keep what only
  a browser can show.

### What no test here can prove

- That a mistake nobody thought of turns a test red. The changes are a sample.
- How the sky looks. A constant of the look, such as the size of a star, is
  the taste of the maintainer, and a test would only repeat it.
