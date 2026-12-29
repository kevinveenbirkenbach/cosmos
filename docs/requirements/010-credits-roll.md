# 010 - Credits Roll

## User Story

As a visitor who finds a hidden gesture, I want the screen to go black over
the real stars of my place, a quiet title line, then a brass fanfare under
a humorous text that flies past in yellow, first big and then small in the
distance, and at the end the camera tilting down onto my own Earth, so that
the people whose catalogues, maps and surveys draw my sky get their
applause; and as a page owner I want that surprise to cost nothing until
somebody asks for it and to be able to refuse it.

## Decisions (operator-confirmed 2026-12-16; do not re-litigate)

The operator answered the credits cards of 2026-12-16 (a1a29490, 5bfc96e9,
4d654e3f, e989e9d6, 16920638, 98995e88, 24fe6d0e, 21605bce, c740fef3,
35f99628, 78d47167, 21f00ad8, e6ba6bc8, 6ef3c020) and denied the first
drafts of this requirement, of 009 and of horizon 002 that morning (feedback
4364e130 and daa7f377). What binds this document:

- A hidden credits roll close to a famous film opening and creative: yellow
  lines fly past, first big, then smaller as they recede; dedicated to the
  researchers and data providers; Kevin Veen-Birkenbach named as author.
- Music of the same mood, a heroic brass fanfare, but an original
  composition, synthesized, without samples.
- Sequence: black, the real stars, the title line, then music and crawl,
  then a pan onto a planet.
- Heading: "Episode MIT / THE BORROWED SKY".
- Language: English only; the title line is "In a galaxy not far away, in
  our own time, on our home planet Earth...".
- Closing pan: a tilt from the stars down onto the cosmos Earth of 008, the
  visitor's place in the middle.
- Ending: the Earth holds with the author line and the link to the notice
  until Esc or Close, then the live sky.
- First chord: the cosmos globe with the word COSMOS recedes into the
  stars, then the crawl; the hush under the title line stays.
- Length: about 1:45, three paragraphs, no cast list.
- Wording: "described for everyone by volunteers" (017; "translated
  into JSON by Bretton WADE" until the stars came from Wikidata).
- Sound at once on the trigger; everywhere, and a page can veto.
- Legal: the residual risk of the likeness is accepted by the operator;
  the guardrails of decision 23 stay.

Decisions marked *proposal* are the agent's; the operator confirms them with
the approval of this document and may veto each one at review.

This document is written against the tree that requirement 009 leaves on
`main`: `javascript/panel/`, `upstream/credits.js` with `CRAWL` and
`AUTHOR`, `tools/credits/sources.json`, `tests/panel/`. Work starts only
then.

1. **Today** (context, no decision): the library draws no credits roll and
   plays no sound. 001 decision 1 keeps "generated music" out of cosmos,
   its criterion reads "`cosmos.js` holds no audio code", and the unit test
   "the library is strict-CSP modules importing only relative paths inside
   their own directory, without audio, agent graph or foreign theme writes"
   rejects `AudioContext` in every module. The panel's header globe is
   decorative. `cosmos.mjs` answers the hashes `#cosmos` and
   `#cosmos-explore`. `emit` of `dom.js` fires events that cannot be
   cancelled. `<cosmos-globe>` draws the Earth centred on the visitor's
   published place at up to 512 px (008).
2. **Amends 001**: the fanfare is the one sound of cosmos. 001 decision 1
   and its criterion get the sentences of work order step 7, and the unit
   test allows `AudioContext` in `panel/fanfare.js` and nowhere else.
   Rejected: sound from any other module; an audio element, an audio file,
   a stream.
3. **One entry**: `window.cosmos.credits()` is the only way a roll starts;
   every trigger calls it. It returns nothing. Rejected: a method on
   `<cosmos-sky>`, because `sky.js` holds 496 lines and gets none.
4. **Hidden, three triggers**: five clicks or taps on the globe in the
   panel header whose first and last lie at most three seconds apart;
   typing the word `credits` on the physical keys C, R, E, D, I, T, S in a
   row while the panel is open, without a modifier and outside a text
   field, as the hotkeys match physical keys; and the hash
   `#cosmos-credits`, on load and on a hash change. Any other key empties
   the typed word, and so does closing the panel. The two gestures are
   documented nowhere outside this requirement. The roll shows no source
   that the panel's Credits section and `NOTICE.md` lack, so hiding it
   withholds no content from anyone. Rejected: clicking the moon (below
   the horizon half the time, and the sky takes clicks only in explore
   mode); a visible button (the pick says hidden); a third hotkey
   attribute (a new public name that needs a default); a start by date or
   time (no gesture, and a date joke drifts toward the film's fan day).
   Amended by decision 29: address and typed word.
5. **Everywhere, page can veto** (pick): before anything loads,
   `credits()` fires the cancelable event `cosmos:credits` on `document`; a
   listener that calls `preventDefault()` ends it there. It also does
   nothing without a `<cosmos-sky>`, with the mode `off` (001 decision 13),
   inside a frame (001 decision 16) and while a roll is open. The mode
   `colors` rolls, since the roll brings its own backdrop. Rejected: a new
   attribute to switch it off (a public name with a default); the roll only
   on the standalone page.
6. **Zero cost when unused**: the default path gains only the tap counter
   and the typed word in `panel/panel.js` and the entry with its hash in
   `cosmos.mjs`. The roll lives in `panel/roll.js` and `panel/crawl.js`,
   the pan in `panel/pan.js`, the tune in `panel/fanfare.js`; these four
   and `upstream/credits.js` are reached only through the import that
   `credits()` makes, and none is marked `"globe": true`. A failed import
   logs a warning and shows nothing.
7. **Own overlay**: the roll is a `<dialog class="roll">` that `roll.js`
   appends to the sky's open shadow root and opens modally, with its own
   constructable stylesheet added to that root while it is open. The top
   layer gives Esc, the focus kept inside and an inert page; an open panel
   closes by itself. Closing removes dialog and stylesheet, ends the sound
   and returns the focus to the element that had it; the page shows its
   live sky as before. Rejected: explore mode with the time forced to
   night, because it changes the element's state and fires
   `cosmos:change`; the page fade of explore mode, because it sets
   `data-cosmos-explore`, which pages read as explore mode; Canvas2D text,
   because it has no perspective and needs a second copy for screen
   readers; WebGL (001 decision 16).
8. **Sequence** (picks on sequence, first chord, pan and ending), with one
   bar lasting 2.31 s at 104 beats a minute:
   - 0.0 to 0.6 s: the dialog fades in, black over the page.
   - 0.6 to 3.0 s: the real stars fade in (decision 9).
   - 3.0 to 9.0 s: the title line fades in, holds and fades out; no sound
     (decision 10).
   - 9.0 s, bars 1 and 2: the first chord; the cosmos title recedes into
     the stars (decision 11).
   - bars 3 to 36, 78.5 s: the crawl (decisions 12 and 13).
   - bars 37 to 41, 11.5 s: the tilt onto the Earth (decision 14).
   - bar 42: the final chord; the author line appears; everything holds
     (decision 15).

   Together about 1:46. *Proposal*: the split of the nine silent seconds
   and of the bars. Rejected: the crawl right after the title line
   without a title (not picked); datasets that come alive as the text
   names them (parked: a second version); a start on the Earth with a
   tilt up (farther from the opening the operator asks for).
9. **The real stars** (operator: "the real stars in the background"): the
   backdrop is one still frame on black, painted once: the catalogue stars
   as they stand around the place `window.cosmos.settings` publishes at
   the roll's start, seen 45° high toward the equator in a 90° view, as
   dots sized by magnitude and without a horizon cut, on a canvas 1.6
   viewport heights tall, so that the pan has stars to slide. The sky's
   `time` attribute, when set, is that start. Without a published place
   the backdrop is plain black. Rejected: random dots, because cosmos has
   the real ones; the live sky behind a veil, because by day yellow on
   blue fails contrast; a repaint per frame.
10. **Title line** (pick "English only"): the still line reads "In a galaxy
    not far away, in our own time, on our home planet Earth...", centred,
    in the system font at regular weight. It is the English twin of the
    operator's own sentence; the German original appears nowhere on screen.
    *Proposal*: its colour is `rgb(150 190 255)`, the default of
    `--cosmos-globe-ring`, a colour cosmos already owns. Rejected: German
    and English by page language (not picked; the library shows English
    until it reads catalogues); the sun yellow, which belongs to the crawl.
11. **Title on the first chord** (pick): a `<cosmos-globe>` with
    `action="none"` over the word "COSMOS", bold, letter-spaced, filled, in
    the system font and the crawl's yellow, stands large in the middle on
    the first chord and shrinks into the stars within the two bars until
    it is gone. The mark is cosmos' own globe; the word is not outlined.
    Rejected: an outlined word; a font file; any other mark.
12. **Crawl text** (picks on heading, length and wording): the section
    Crawl text of this file is normative, word for word: the heading in
    two lines, "Episode MIT" and "THE BORROWED SKY", and three paragraphs,
    185 words in all. It names every source of 009, both thanks and the
    author inside the jokes; the people who do not fit the rhythm
    (Nathaniel Vaughn Kelso, Tom Patterson, Paul Eggert, Arthur David
    Olson, AWS, the eleven surveys by name) stay in the panel and in
    `NOTICE.md`. The text reaches the roll through `CRAWL` of
    `upstream/credits.js`, which 009 generates from the source, so
    `NOTICE.md` and the roll show the same words. Rejected: a cast list
    after the paragraphs (not picked); licences, URLs or terrain notices
    in the roll, because legal text is not applause; a second copy of the
    text in a module.
13. **First big, then small** (denial feedback): the text is real DOM text
    on one plane that is tilted back about 55° under a short perspective
    and slides along its own axis toward a vanishing point at the top,
    where it fades; a line enters large at the bottom edge and shrinks as
    it recedes. The plane sits so far back that nothing is magnified: its
    nearest line is drawn at its layout size or smaller, so near text
    stays sharp. The column is justified, hyphenated as English, bold, in
    the system font and the yellow `#f6c945`, the sun of the standalone
    page's icon. On a portrait viewport the tilt is about 45° and the
    column wider. Readable by budget: at most 190 words in the 34 bars,
    which lets a line enter about every two seconds; a longer text is cut,
    the speed is never raised. *Proposal*: the angles, a perspective of
    20 rem, a column of at most 36 rem, type of
    `clamp(1.3rem, 5.5vw, 3.2rem)`, the top 35 % fading. Rejected: one
    element per line (the same picture with more nodes); a drifting
    starfield under the text (calmer and cheaper still); the first
    draft's flat tilt of 24°, which the operator found too far from the
    opening. Amended by decision 29: sizes and pace.
14. **Closing pan** (pick): after the last line has faded, the camera tilts
    down: the starfield slides up by 0.6 viewport heights while the Earth
    rises from below the bottom edge and comes to rest in the lower half.
    The Earth is a `<cosmos-globe size="fill" action="none">` in a square
    of 60 % of the shorter viewport side, at most 512 px, moved by Web
    Animations; it is the Earth of 008, so the visitor's place sits in its
    middle with the day, the night and the city lights of that minute, and
    it takes the sky's `time` when that is set. Rejected: a zoom out from
    the place (not picked; its first frames are upscaled and soft); a tilt
    to the real horizon with a hand-over to the live sky (not picked; a
    repaint per frame); a second Earth renderer; a render above 512 px.
    Amended by decision 29: a changed window.
15. **Ending** (pick): on the final chord the lines "cosmos" and "by Kevin
    Veen-Birkenbach" and the link "Read the full notice" to `NOTICE_URL`
    fade in over the stars above the Earth. Nothing moves after that; the
    dialog stays until Esc or Close and then gives the page back as it
    was. Rejected: a return by itself after some seconds (not picked: a
    late reader would lose the link); a loop. Amended by decision 29: the
    link before the end.
16. **Sound at once** (pick): the audio context is created on the trigger,
    in the same task as the gesture, and runs silent through the nine
    seconds; the first chord is scheduled ahead on its clock. Where the
    browser gives a start without a gesture no sound, as on a page load
    with the hash, the roll runs silent, the Sound button shows "off", and
    its first press starts the fanfare at the bar the roll has reached.
    Rejected: a card that asks first (declined by the operator); music
    from the first frame (the hush under the title line is picked); a low
    note under the title line (not picked). Amended by decision 29: the
    gesture and what the Sound button shows. Amended by ci/015, decision 6:
    the first chord is laid once the audio clock moves.
17. **Length from the score, one clock**: 42 bars of four beats at 104
    beats a minute, 96.9 s, after a lead of 9 s. `panel/fanfare.js` exports
    the lead, the score and the bar ranges of title, crawl, pan and final
    chord; the duration is computed from them, never written a second time. The
    roll's clock is the `currentTime` of the crawl's animation, whose
    delay covers everything before it; pausing pauses picture and sound
    together. Amended by decision 29: the clock after the crawl. Amended by
    ci/015, decision 6: music that stands apart from the film is laid anew.
18. **Controls**: three buttons at the top right, in this order: Sound
    (`aria-pressed`, key `M`), Pause (`aria-pressed`) and Close (Esc). The
    Sound button has the focus when the roll opens. Mute lowers the master
    gain to nothing within 80 ms and the tune runs on in step; a hidden tab
    pauses the roll and a visible one resumes it unless the visitor paused
    it. Nothing is stored. The dialog is labelled "Credits"; title line,
    heading and paragraphs are ordinary text in reading order with
    `lang="en"`. *Proposal*: the two new icons are drawn in `crawl.js`, in
    the stroke of the seven of 001 decision 5, so `dom.js` gains no byte.
    Rejected: a speed control; a remembered mute, because it would need a
    cookie key. Amended by decision 29: keyboard, Pause and background tab.
19. **Still view**: under `prefers-reduced-motion: reduce` the dialog
    creates no animation: black, the stars, and one column that the
    visitor scrolls: the title line, the title, the heading, the
    paragraphs, the Earth at rest with the author line and the link.
    *Proposal*: the fanfare starts here at once and from its first chord,
    without the lead, since the pick says sound at once and reduced motion
    says nothing about sound. Amended by decision 29: Earth, buttons, text.
20. **The tune is its own**: an original fanfare, composed for cosmos. What
    it must not be: the film's main title is a march in four in B-flat
    major whose identity sits in a pickup of repeated triplet notes, an
    opening leap of a perfect fifth up onto a long note, and a falling
    triplet answered by a leap to the upper octave. Building rules that
    shut all three out, each tested on the score: every start and length is
    a whole number of sixteenths, so no triplet can be written; the melody
    begins on the first beat of a bar with the keynote, so there is no
    pickup; the key is D major and the melody stays inside its scale; no
    two successive melody notes of the main theme lie more than a major
    third apart, and none anywhere more than a perfect fourth. Rejected: a
    test against stored notes of the original, because it would put them
    into the repository; a tune computed from the stars, because nobody
    could hear it before the release; a texture without melody, kept only
    as the fallback of decision 21.
21. **Proof and sign-off**: the score is data in `panel/fanfare.js`; the
    section Score note of this file holds its key, metre, tempo, the scale
    degrees and lengths of the main theme and its contour; a provenance
    paragraph there says who composed it, person or model, on which day,
    with which tools, and that no recording, score or MIDI of an existing
    work was an input; and the operator signs off by ear. No commit lands
    before that sign-off. Amended 2026-12-18 by operator pick 7852fb16:
    the answer of an uninvolved listener to "which film or piece is
    this?" is no longer required; the operator's ear alone signs off. If the
    tune fails it twice, the swarm stops and asks; the texture without
    melody needs a new operator decision.
22. **Synthesis**: `OscillatorNode`, `BiquadFilterNode`, `GainNode`,
    `DelayNode` and `DynamicsCompressorNode` only; brass from paired
    sawtooth oscillators through a low-pass that opens on the attack, the
    melody doubled an octave lower, three-voice chords, a bass, a sine
    timpani with a falling pitch. Every note is scheduled once on the audio
    clock. The peak stays about 12 dB below full scale behind a compressor
    and the first chord swells in over 300 ms. Rejected: an audio buffer,
    a decoded file, an `AudioWorklet`, a fetch, because "synthesized,
    without samples" must be provable from the source text. Amended by
    ci/015, decision 6: a silent `ConstantSourceNode` shows that the clock
    moves, and the notes still to come are laid again after an interruption.
23. **Guardrails, and the accepted risk** (pick): the roll takes the
    opening's structure on purpose, as parody: a still line, a title that
    recedes on the first chord, yellow text receding over stars, a tilt
    onto a planet, a two-line heading with the word "Episode". The
    operator accepts the residual risk of that likeness. This replaces the
    two sentences of the denied draft that forbade a still opening line
    and a numbered heading. What stays forbidden in every file,
    identifier, string, test name and commit message of this work: the
    name of the film or its franchise, its characters, places and ships,
    its logo, its fonts and any font file, any sentence of the film, any
    play on one of its episode titles, any sentence built on the pattern
    of its first crawl sentence, its melody, and any recording. The title
    line is the operator's own parody sentence and the only one of its
    kind; the crawl is this file's text. Everything shown is cosmos' own:
    its globe, its yellow, its ring blue, the system font, the visitor's
    real stars, the Earth of 008, and a tune with tested building rules.
    The feature is the "credits roll", its modules `roll`, `crawl`, `pan`
    and `fanfare`. `kvb-check-legal` runs on the commit.
24. **Text** (003 decision 7): the new strings go into `locale/cosmos.yml`:
    `roll`, `roll_sound`, `roll_pause`, `roll_close`, `roll_line`,
    `roll_episode`, `roll_heading`, `roll_crawl_1` to `roll_crawl_3`,
    `roll_by` and `roll_notice`. Catalogues are merged by core, as in 009;
    the roll shows English.
25. **Contracts for the lanes** (*proposal*): these shapes are fixed here so
    that lanes build against them without each other's files.
    - `panel/fanfare.js`: `SCORE` (`tempo` 104, `beats` 4, `bars` 42, `key`
      62, and the voices `melody`, `chords`, `bass` and `timpani`, each a
      list of `[midi, start, length]` with start and length in sixteenths
      from the first chord), `THEME` (`[[3, 10], [29, 36]]`), `LEAD_MS`
      (9000), `PHASES` (`title` `[1, 2]`, `crawl` `[3, 36]`, `pan`
      `[37, 41]`, `final` `[42, 42]`), `barMs(score)`, `events(score, offset)` (the notes that start at or
      after `offset` seconds of music as `{voice, frequency, start,
      length}` in seconds) and the class `Fanfare`: `new Fanfare(changed)`
      creates the one audio context where the browser has one and calls
      `changed(audible)` after everything that can start or end the sound;
      `start(offset)`, `mute(on)`, `pause()`, `resume()`, `close()`.
      Amended by ci/015, decision 6: `held(score, offset)` gives the notes
      that sound at `offset`, with the rest of their length.
    - `panel/pan.js`: `PAN` (rise 0.6, side 0.6, cap 512), the pure
      `panFrames(width, height)` with the keyframes of the starfield and
      of the Earth, and the class `Pan`: `new Pan({time, author, notice,
      labels})` builds `node`, the element `.earth` with the globe, the
      author lines and the link; `animate(stars, {delay, duration,
      final})` starts the pan and the fade of the author lines and returns
      its animations; `fit()` fits them to the window (decision 29).
    - `panel/crawl.js`: `ROLL` (ink `#f6c945`, line `rgb(150 190 255)`,
      tilt 55, portrait tilt 45), `ROLL_CSS`, the icons, the
      pure `rollTiming(lead, phases, bar)` (delay and
      duration of every animation of decision 8) and
      `rollStars(stars, ms, place, width, height)`.
    - `panel/roll.js`: `roll(sky)`, which builds the dialog with the
      children `canvas.stars`, `p.line`, `div.title`,
      `div.stage > div.space > article.plane` (`div.space` since ci/015,
      decision 6), the pan's `.earth` and `div.controls`
      with `button.sound`, `button.pause` and `button.close`, and carries
      `data-sound` (`on` or `off`).
    - `cosmos.mjs`: `globalThis.cosmos.credits`, which imports
      `./panel/roll.js` and calls `roll(sky)`.
26. **Swarm lanes**: after a serial first step, four lanes run in parallel
    on disjoint files: F (fanfare), V (view: dialog, stars, title line,
    title, crawl, controls), E (Earth and pan) and T (triggers and entry).
    Lane I (integrator) alone touches the files several lanes need, runs
    the full suites and Playwright and holds the checkpoints. The work
    order names every lane's files. A lane runs its own test file. The
    Score note, the screenshots and the listening sign-off are operator
    checkpoints; no lane commits before them.
27. **Regrouping first** (*proposal*): `playwright/` holds twelve items.
    Before the roll's spec is added, `playwright/_globe.js` is merged into
    `playwright/_cosmos.js` in a commit of its own that changes no
    assertion. If the folder would still exceed twelve items, the swarm
    stops and asks.
28. **Still binding**: 001 decision 18 (constructable stylesheets, the
    CSSOM and Web Animations, no inline style, every asset from the own
    origin, so no app CSP changes), decision 10 (stamped native modules),
    decision 17 (only `--cosmos-*` properties outside the dialog's own
    sheet); `sky.js`, the settings, the cookie and the existing events do
    not change. Amended by decision 29: one line of `sky.js`.
29. **Repairs of 2026-12-22** (*proposal*, each one reversible): an
    independent check of every criterion and a measurement in eleven window
    sizes found faults in the roll before its first release. What changed:
    - Pace (13): on a tall window the vanishing point sank below the end of
      the crawl, so in full screen at 1920 x 1080 the whole text flew past
      in 8 seconds, 1375 words a minute. From a height of 800 px on,
      perspective, column and type now grow with the window
      (`max(20rem, 40dvh)`, `max(36rem, 72dvh)`,
      `clamp(1.3rem, 7vw, max(3.2rem, 6.4dvh))`), and the crawl ends at
      34 % of the height instead of 30 %. The text now enters at 162 to 237
      words a minute in every size from 390 x 844 to 3440 x 1440; the
      "about every two seconds" of decision 13 is about every second.
    - Changed window (9, 13, 14): on a turned phone the last text never
      came and the Earth ended below the screen, the link with it. The roll
      now measures again whenever the window changes.
    - Ending (15): the link to the notice lay unseen at the bottom edge
      from the first second, and a tap there opened it. Author lines and
      link are now hidden until the final chord.
    - Sound (16, 17): the context is created once the modules have arrived,
      which can be seconds after the gesture. The roll now asks whether the
      page has had a gesture at all (`hasBeenActive`), and the Sound button
      shows what is heard: in a browser that starts sound only inside the
      gesture itself, or takes it away for a phone call, it shows "off" and
      one press plays. Until then Pause leaves it off, also where the sound
      was only about to start. During Pause the button shows what will be
      heard after it. The clock was the crawl, which ends with bar 36, so
      Sound pressed for the first time after that played behind the
      picture; the clock is now the whole film.
    - Controls (18, 19): the roll keeps the keyboard to itself: neither
      `keydown` nor `keypress` reaches the document of the page, where the
      panel and most pages listen for their shortcuts. Only a modal dialog
      that the page opens over the roll gets its own keys. Pause holds only
      what still runs, so going on does not replay the opening. A roll that
      starts in a background tab waits there. Sound and Pause change
      their sign with their state, not only their colour: a crossed
      loudspeaker, a play triangle. Close is wired before anything else, so
      it works even where the canvas for the stars gets no context.
    - Right-to-left pages (12, 14): the English roll took the direction of
      the page, and under `dir="rtl"` the Earth and the link ended outside
      the window. The dialog now sets its own direction.
    - Still view (19): the Earth stood there as an egg, because its box also
      held the author lines; it is round now, with the lines above it as in
      the moving roll. The buttons stay in place while the column scrolls,
      and the paragraphs run ragged instead of justified, since this view is
      for reading.
    - Triggers (4): the hash leaves the address when the roll starts, so
      the same link works again and neither a reload nor the Back button
      plays it a second time. A `C` that breaks the typed word starts it
      again.
    - Removed sky (28): one line of `sky.js` closes an open roll when the
      page takes the sky away; before, the fanfare ran on without a button.
      A sky taken away while the roll still loads opens none.
    - Tests (27): the browser tests of the roll live in `playwright/roll/`,
      so `playwright/` still holds twelve items.

    Rejected: more bars for a slower crawl, because the score that the
    operator signed off fixes the length; fewer words, because the text is
    normative; sizes that also shrink on low windows, because type on a
    phone held sideways would become too small to read.
30. **A clock that stands still** (*proposal*, issue 79; amends
    ci/015, decision 6): a busy machine or a changed loudspeaker can stop the clock
    of the sound while the browser still says it runs. So the fanfare does
    not wait for a new state of the sound: a silent source of one second on
    that clock follows another, and at the end of each the place of the
    notes is compared with the film. A film ahead of the notes counts at
    once. A film behind them counts only when ten looks in a row say so,
    because a busy page reads the film late and it then only seems behind;
    after a pause or a break of the sound it counts at once too. Once the
    film is past the last bar no note is laid. Rejected: a timer of the
    page, because it needs an end of its own and tells nothing about the
    clock.

## Approach

```mermaid
flowchart TD
    subgraph P["🧭 0 · Preparation"]
        P1["📋 Write requirement"] --> P2{"✅ Operator approves?"}
        P2 -- "✏️ corrections" --> P1
        P3{"📦 009 on main?"}
        P2 -- "🤖 yes" --> P3
        P3 -- "⏸️ no: wait" --> P3
    end
    P3 -- "🟢 yes" --> Z1
    Z1["🗂️ Lane I: merge the Playwright helpers"]
    Z1 --> F1
    Z1 --> V1
    Z1 --> E1
    Z1 --> T1
    subgraph F["🎼 F · Lane F: fanfare"]
        F1["✍️ Score as data, Score note"]
        F2{"🧪 Rule test green?"}
        F3["🔊 Fanfare class, scheduling"]
        F1 --> F2
        F2 -- "🔴 no: rewrite" --> F1
        F2 -- "🟢 yes" --> FF{"💬 Operator on the Score note?"}
        FF -- "✏️ changes" --> F1
        FF -- "👍 fits" --> F3
    end
    subgraph V["🎞️ V · Lane V: view"]
        V1["🌌 Dialog, stars, title line, title"]
        V2["📜 Crawl plane, controls, still view"]
        V3{"🧪 Own unit test green?"}
        V1 --> V2
        V2 --> V3
        V3 -- "🔴 no: fix" --> V1
    end
    subgraph E["🌍 E · Lane E: Earth"]
        E1["🎥 Pan frames, globe, author lines"]
        E2{"🧪 Own unit test green?"}
        E1 --> E2
        E2 -- "🔴 no: fix" --> E1
    end
    subgraph T["🚪 T · Lane T: entry"]
        T1["🔑 credits(), veto event, hash"]
        T2["👆 Five taps, typed word"]
        T3{"🧪 Own unit test green?"}
        T1 --> T2
        T2 --> T3
        T3 -- "🔴 no: fix" --> T1
    end
    F3 --> I1
    V3 -- "🟢 yes" --> I1
    E2 -- "🟢 yes" --> I1
    T3 -- "🟢 yes" --> I1
    subgraph I["🔗 I · Lane I: integration"]
        I1["🧷 Merge lanes, modules.json, strings, guard"]
        I2{"🧪 Full unit + Playwright green?"}
        I1 --> I2
        I2 -- "🔴 no: back to the lane" --> I1
        I2 -- "🟢 yes" --> IF{"💬 Operator on roll shots?"}
        IF -- "✏️ changes" --> I1
        IF -- "👍 fits" --> IM{"👂 Operator by ear?"}
        IM -- "✏️ other changes" --> I1
    end
    IM -- "🎵 sounds like a known tune" --> F1
    IM -- "👍 its own tune" --> D1["📝 Amend 001, embedding.md"]
    D1 --> D2["🏁 Legal check, review, commit with operator OK"]
```

## Work order

Every path is relative to the repository root; `javascript/` stands for
`ansible/roles/web-app-cst-cosmos/files/javascript/`, `playwright/` for
`ansible/roles/web-app-cst-cosmos/tests/e2e/playwright/` and `locale/` for
`ansible/roles/web-app-cst-cosmos/locale/`. Step 1 is serial; steps 2 to 5
are lanes that run in parallel, each in its own clone of the branch; steps
6 to 8 are lane I's, after the four lanes are merged. A lane changes only
the files its step lists, builds against the contracts of decision 25 and
hands in with its own test file green. Every step lands with its tests, the
failing test first. Every new `.js` module starts with the
`// nocheck: mirrored-unit-test` line its siblings carry and holds no other
comment. A file, name or behaviour that this section does not list is not
part of the work; where a step leaves a choice open that changes a public
name or a file, the implementer asks instead of choosing.

1. **Lane I, first step: helpers** (decision 27). Move the exports of
   `playwright/_globe.js` into `playwright/_cosmos.js`, delete `_globe.js`,
   and point the `require` lines of `playwright/test-globe.js` and
   `playwright/test-globe-embed.js` at `./_cosmos`. Own commit. Must not:
   change an assertion or a helper's behaviour.
2. **Lane F: fanfare** (decisions 16, 17 and 20 to 22). Files:
   `javascript/panel/fanfare.js`, `tests/panel/fanfare.test.mjs`, the
   section Score note of this file. First the score as data with the
   exports of decision 25 except `Fanfare`, the rule test, the final main
   theme and the provenance paragraph in the Score note. Checkpoint N: the
   Score note, as text. Then the class `Fanfare`. Must not: put an audio
   node into the module before checkpoint N, take a recording, a score or
   a MIDI file of an existing work as input, keep the draft of the Score
   note without having checked it by the rules, use a node outside
   decision 22, create a second context, schedule a note twice, or touch a
   file of another lane.
3. **Lane V: view** (decisions 7 to 13, 18 and 19). Files:
   `javascript/panel/crawl.js`, `javascript/panel/roll.js`,
   `tests/panel/roll.test.mjs`. `crawl.js` holds the constants, the
   stylesheet text, the two icons and the pure functions of decision 25;
   `roll.js` holds `roll(sky)`: the dialog, the backdrop painted once with
   `lens` and `place` of `view.js` as `paintSky` projects, the title line,
   the title, the plane with the text of `CRAWL`, the animations from
   `rollTiming` or the still view, the pan from `Pan`, the sound from
   `Fanfare`, the three buttons, the key `M`, the visibility pause and the
   cleanup. Its unit test imports `crawl.js` only, since `roll.js` needs
   the modules of lanes F and E. Must not: touch `javascript/sky.js`, read
   a private field of the sky, write a `style` attribute, repaint the
   backdrop per frame, add an icon to `dom.js`, change a word of the crawl
   text, or touch a file of another lane.
4. **Lane E: Earth** (decisions 14 and 15). Files:
   `javascript/panel/pan.js`, `tests/panel/pan.test.mjs`. Must not: draw
   an Earth of its own, change a file under `javascript/globe/`, size the
   globe above 512 px, move anything after the final chord, or touch a
   file of another lane.
5. **Lane T: entry and triggers** (decisions 3 to 6). Files:
   `javascript/cosmos.mjs`, `javascript/panel/panel.js`,
   `javascript/dom.js`, `tests/panel/triggers.test.mjs`. In `cosmos.mjs`:
   `globalThis.cosmos.credits`, which returns unless a sky exists, its
   `mode` is not `off` and it is not `framed`, then dispatches
   `new CustomEvent("cosmos:credits", {cancelable: true})` on `document`
   and, unless it was prevented, imports `./panel/roll.js` and calls its
   `roll(sky)`; and the branch `#cosmos-credits` in `byHash`. In
   `panel/panel.js`: the exported pure functions `taps(times, now)`, which
   returns the kept click times and whether five lie within 3000 ms, and
   `typed(word, code)`, which returns the grown or emptied word and
   whether it is complete; a `click` listener on the header globe and a
   `keydown` listener on the panel node that call
   `globalThis.cosmos.credits()`; the typed word is emptied when the panel
   closes. `SKY_CSS` of `dom.js` gives `header cosmos-globe` the
   declaration `touch-action: manipulation`. Must not: change `emit`, add
   a key to the `settings`, import the roll statically, give the globe a
   role, a tab stop, a title or a cursor, listen on `document` for the
   word, or touch a file of another lane.
6. **Lane I: integration**. Files: `modules.json` (the items
   `panel/roll.js`, `panel/crawl.js`, `panel/pan.js` and
   `panel/fanfare.js`, none marked `"globe": true`), `locale/cosmos.yml`
   (decision 24), `tests/cosmos.test.mjs` (the audio guard becomes:
   `AudioContext` in no module but `panel/fanfare.js`; `<audio`,
   `new Audio(`, `.mp3` and `.ogg` in none; a new test on the static
   closure of `cosmos.mjs`; the four modules outside the globe closure),
   `playwright/test-roll.js`, required from
   `playwright/playwright.spec.js` after the last existing `require`,
   `tools/credits/sources.json`, whose `preamble` gains the sentence "The
   fanfare of the credits roll is an original composition for cosmos,
   synthesized in the browser; it embeds no recording.", and `NOTICE.md`,
   rewritten by `python3 -m tools.credits`. Must not: repair a lane's
   module instead of handing the failure back to that lane. Checkpoint R:
   sixteen screenshots, the moments stars (2 s), title line (6 s), title
   (bar 2), early crawl (bar 6), late crawl (bar 30), pan (bar 39), end
   (after bar 42) and the still view, each at 1280 x 800 and at 390 x 844,
   taken with the sky's `time` fixed and the animations paused at the
   named moment. Checkpoint M: the operator triggers the roll on the
   standalone page that `tests/e2e/` serves and listens; the result goes
   into the Score note.
7. **Lane I: documents** (decision 2). `docs/requirements/001-cosmos.md`:
   decision 1 gets "Amended by 010 (operator 2026-12-16): the credits roll
   plays one original synthesized fanfare from `panel/fanfare.js`; no
   other sound and no stream."; decision 11 gets "Amended by 010:
   `window.cosmos.credits()` and `#cosmos-credits` open the credits
   roll."; the criterion becomes "`cosmos.js` holds no audio code outside
   `panel/fanfare.js` (010; none at all before): no `AudioContext`
   elsewhere, no `<audio>` element, no audio URL; no file of the repository
   draws the agent graph.". `docs/embedding.md` gets a section
   `## Credits roll` that names `window.cosmos.credits()`,
   `#cosmos-credits`, the cancelable event `cosmos:credits`, the fanfare
   with its Sound button, the modes it does not run in, and that it needs
   no Content Security Policy entry; it does not name the two gestures.
   Must not: edit `README.md`, `CHANGELOG.md`, a version, a file under
   `locale/<code>/`, `index.html`, `index.css`, `vars/`, `tasks/`,
   `templates/` or `tests/e2e/`.
8. **Lane I: hand-over**. `kvb-check-legal` on the staged change; tick a
   criterion of this file only with its proof; review; commit only with
   the operator's OK and after the sign-off of decision 21. The hand-over
   names core's `make i18n-extract` and the new role pin. Must not: push,
   tag, release, or change the core, horizon or skills repository.

### Out of scope

- A card that asks before the roll, a visible button, a hotkey, an
  attribute, a setting, a cookie key, a remembered mute.
- Triggers on the moon, by date, by device motion or by a sky gesture.
- German or any other language on screen; editing a `.po` file.
- A cast list, licences, URLs or terrain notices in the roll.
- Datasets that appear as the text names them; a twinkling or drifting
  starfield under the crawl; a zoom out of the Earth; a hand-over to the
  live sky by a tilt to the horizon; a return by itself; a loop.
- A tune computed from data; a texture without melody; a sound under the
  title line; reverb from an impulse; samples, audio files,
  `AudioWorklet`.
- Any change to `javascript/sky.js`, to a file under `javascript/globe/`,
  to `globe.mjs`, to the shape of `window.cosmos.settings` or to an
  existing event.
- A line about the roll in `README.md`; `CHANGELOG.md`; a release.
- The core injection, the Skills orchestrator, the horizon repository.

## Crawl text

Normative, word for word; line breaks inside a paragraph are this
document's and not part of the text. Names in capitals are part of the
text. The title line stands still before the music; the two heading lines
and the three paragraphs fly past.

```text
In a galaxy not far away, in our own time, on our home planet Earth...

Episode MIT
THE BORROWED SKY

The night sky is fully booked. Some nine hundred stars, counted at
YALE by Dorrit HOFFLEIT and Wayne WARREN and described for everyone by
volunteers, have agreed to appear as themselves. The INTERNATIONAL
ASTRONOMICAL UNION, armed with the list of Eric MAMAJEK, insists on
calling each of them by its proper name.

Joining the dots has been entrusted to SKY & TELESCOPE, Paul KRIZAK,
Jonathan PISKOR and the STELLARIUM team, who find their stars by the
numbers of ESA's HIPPARCOS mission and the volunteers of WIKIDATA. The
planets keep their appointments thanks to Myles STANDISH at JPL, while
sun and moon run on the arithmetic of Jean MEEUS.

Meanwhile, on the home planet, NATURAL EARTH has drawn the coasts,
NASA's BLACK MARBLE has lit the cities, and the keepers of the TZ
DATABASE have settled what time it is. MAPZEN and eleven surveys from
the Arctic to New Zealand raised the hills, OPENSTREETMAP mapped the
ground, WIKIPEDIA supplied the small print. Kevin VEEN-BIRKENBACH, who
only did the wiring, now faces the most dangerous mission in software:
giving proper credit...
```

## Score note

Filled by lane F in work order step 2 and by lane I at checkpoint M; until
then it holds the draft of the brainstorm, which may be replaced freely as
long as the rules of decision 20 hold.

- **Key, metre, tempo**: D major, 4/4, 104 beats a minute, 42 bars.
- **Main theme** (bars 3 to 10, again in 29 to 36): scale degrees per bar
  `1 2 3 5 | 6 5 | 4 5 6 8 | 7 5 | 6 5 4 3 | 2 3 | 4 5 6 5 | 3 2 1`;
  lengths in sixteenths `6 2 4 4 | 12 4 | 6 2 4 4 | 8 8 | 6 2 4 4 |
  12 4 | 6 2 4 4 | 4 4 8`. The first four bars ask, the next four answer
  and come home to the keynote. Contour: up, up, up, up, down, down, up,
  up, up, down, down, up, down, down, down, down, up, up, up, up, down,
  down, down, down. Largest step: a major third (`7` to `5`).
- **Middle** (bars 11 to 28): half and whole notes, stepwise, one dip to
  the fifth below the keynote in bar 19; largest step a perfect fourth
  (`1` down to `5`).
- **Closing phrase** (bars 37 to 41): `1 2 3 4 | 5 4 5 | 6 5 6 | 7 6 7 |
  8`, rising with the pan; bar 42 holds `9` over the flat seventh chord,
  then `8` over the keynote chord.
- **Harmony**: three-voice chords on D, G, A, B minor and, in bar 42 only,
  C major (the flat seventh chord); the bass plays their roots; the
  timpani play D and A in bars 1 to 3, on the return of the theme in bar
  29 and in a crescendo from bar 37 to the end.
- **Form**: bars 1 and 2 the opening chords with timpani, under the
  receding title; 3 to 10 the main theme; 11 to 28 a quieter middle under
  the crawl; 29 to 36 the theme again, broader; 37 to 41 a closing phrase
  that rises with the pan; 42 the final chord, the flat seventh chord
  before the keynote chord.
- **Provenance**: composed on 2026-12-18 by the model Claude Opus 5.5 in
  the agent session Cosmos, from the rules of decision 20 and the draft of
  the brainstorm above. The melody was written as scale degrees and
  lengths, turned into the note lists of `panel/fanfare.js` by a short
  Python script, and checked by `tests/panel/fanfare.test.mjs`. No
  recording, score or MIDI of an existing work was an input, and no
  existing melody was consulted.
- **Listening sign-off**: the operator signed off by ear on 2026-12-18
  (hub pick c7dc4fbb, "ok"); no uninvolved listener was asked, since
  decision 21 was amended the same day (pick 7852fb16).

## Acceptance Criteria

`javascript/`, `playwright/` and `locale/` are the shorthands of the work
order; `<js>` in a command stands for
`ansible/roles/web-app-cst-cosmos/files/javascript`. The Playwright checks
run with the sky's `time` fixed and seek the dialog's animations to the
moment a criterion names. "Spy" means an init script that wraps
`AudioContext` and records its instances and their `state`.

### Entry and veto

- [x] `window.cosmos.credits` is a function, and calling it opens a
  `dialog.roll` inside the sky's shadow root that matches `:modal`
  (Playwright).
- [x] A page that opens with `#cosmos-credits`, and a page whose hash
  changes to it, each show the dialog (Playwright).
- [x] The hash leaves the address when the roll starts, and the same link
  used again opens the roll again (Playwright).
- [x] With a `cosmos:credits` listener that calls `preventDefault()`, no
  dialog appears and no request for a module under `panel/` other than
  `panel/panel.js`, nor for `upstream/credits.js`, is made (Playwright
  request log).
- [x] Without a prevented event, exactly one `cosmos:credits` event fires
  per call, with `cancelable` true (Playwright).
- [x] With the mode `off` and with the page inside a frame, calling
  `credits()` fires no event, loads no module and opens no dialog
  (Playwright).
- [x] A second call while the dialog is open leaves exactly one
  `dialog.roll` (Playwright).
- [x] On a page that loaded only `js/globe.js`, `window.cosmos` is
  undefined and the hash `#cosmos-credits` does nothing (Playwright).

### Triggers

- [x] `taps` reports true for five times within 3000 ms and false for four,
  and for five of which the first and last lie 3001 ms apart (unit test).
- [x] `typed` completes on the codes `KeyC`, `KeyR`, `KeyE`, `KeyD`,
  `KeyI`, `KeyT`, `KeyS` in a row and is emptied by any other code; a
  `KeyC` that breaks the word starts it again (unit test).
- [x] Five clicks on the panel's header globe open the dialog and close the
  panel; four clicks open nothing and load no module (Playwright).
- [x] Typing C, R, E, D, I, T, S with the panel open opens the dialog; the
  same keys with the panel closed, or with `Shift` held, open nothing
  (Playwright).
- [x] The header globe has `aria-hidden="true"` and no `role`, `tabindex`
  or `title` after this requirement, as before (Playwright).
- [x] `grep -rn "cosmos-credits\|KeyC" docs/embedding.md README.md` finds
  only the hash in `docs/embedding.md`: no document outside this file
  describes the two gestures.

### Zero cost

- [x] The static import closure of `cosmos.mjs`, computed from the sources,
  holds none of `panel/roll.js`, `panel/crawl.js`, `panel/pan.js`,
  `panel/fanfare.js` and `upstream/credits.js` (unit test).
- [x] A page load, an opened panel and four clicks on its globe request
  none of the five modules and construct no `AudioContext` (Playwright
  request log and spy).
- [x] `modules.json` lists the four new modules without `"globe": true`
  (unit test on the globe closure, extended).
- [x] `git diff --stat main -- <js>/sky.js <js>/globe <js>/globe.mjs` is
  empty for the work order of this requirement; decision 29 adds one line
  to `sky.js`.
- [x] `git diff main -- <js>/dom.js` changes only the rule
  `header cosmos-globe`.

### Sequence

- [x] `rollTiming(LEAD_MS, PHASES, barMs(SCORE))` gives the dialog's fade
  0 to 600 ms, the stars 600 to 3000 ms, the title line 3000 to 9000 ms,
  the title from 9000 ms for two bars, the crawl after it for 34 bars, the
  pan after it for five bars and the author lines in the last bar (the
  unit test holds order and bars; the milliseconds by running it).
- [x] The film ends with the last note of `SCORE`, `LEAD_MS` after its
  start (unit test; by running it: 105.9 seconds).
- [x] Every animation of the dialog has the delay and the duration that
  `rollTiming` gives it, within 1 ms (Playwright, `getAnimations()`).
- [x] At 2 s the dialog's computed background is black, the canvas `.stars`
  holds lit pixels and `p.line` is not visible; with the published place
  `null` the canvas holds none (Playwright).
- [x] The stars of the roll also show in the mode `colors`, where the sky
  itself is hidden (Playwright).
- [x] `rollStars` returns only dots inside the given width and height, and
  none for a place of `null` (unit test).
- [x] At 6 s `p.line` is visible and reads "In a galaxy not far away, in
  our own time, on our home planet Earth..."; at 10 s it is not visible
  (Playwright).
- [x] At 9.5 s `div.title` shows a `cosmos-globe` and the text "COSMOS",
  and its rendered width is at least four times its rendered width at
  13 s (Playwright).
- [x] The dialog fills the viewport, its accessible name is "Credits", and
  the element at its top right corner is its Close button, not the page
  (Playwright, `elementFromPoint`).

### Crawl

- [x] The text of `article.plane`, with every run of white space read as
  one space, equals the heading and the three paragraphs of the section
  Crawl text read the same way (Playwright against `CRAWL`; the unit test
  of 009 holds `CRAWL` against the source).
- [x] The heading and the paragraphs of `CRAWL` hold at most 190 words,
  the budget of decision 13 (unit test).
- [x] The rendered width of the heading at bar 4 is at least three times
  its rendered width at bar 14 at 1280 x 800 and at 1920 x 1080, and at
  least twice at 390 x 844: the text is big first and small later
  (Playwright; the operator saw the phone's smaller factor at checkpoint
  R, card 96fc9952).
- [x] At 390 x 844, 1280 x 800 and 1920 x 1080 the text enters at no more
  than 300 words a minute (Playwright).
- [x] At every sampled bar from 3 to 36 the rendered width of every
  paragraph and heading of `article.plane` whose rendered box lies inside
  the viewport is at most its layout width plus 1 px: nothing on screen
  is magnified (Playwright, `getBoundingClientRect` against
  `offsetWidth`). Amended 2026-12-18 (operator pick af3c07a7): the box of
  the whole plane includes the text that has not entered yet, which lies
  below the bottom edge and in front of the hinge, so that box cannot
  meet the bound while decision 13 lets a line enter at its layout size.
- [x] At the end of bar 36 the bottom edge of `article.plane` lies above
  35 % of the viewport height at the same three sizes: the last line has
  faded out (Playwright).
- [x] `article.plane` carries `lang="en"`, and its computed `text-align` is
  `justify` (Playwright).
- [x] `contrast` of `ROLL.ink` against black is at least 7 (unit test with
  `contrast` of `astro/astro.js`).
- [x] On a 390 x 844 viewport the plane's computed tilt is 45°, on 1280 x
  800 it is 55° (Playwright, the stylesheet's two rules).

### Pan and ending

- [x] `panFrames` moves the starfield up by 0.6 of the height and the
  Earth from fully below the bottom edge to a rest with its centre in the
  lower half and its whole disc on screen (unit test).
- [x] The Earth is a `cosmos-globe` with `action="none"` whose rendered
  side is at most 60 % of the shorter viewport side and at most 512 px
  (Playwright).
- [x] At bar 37 no part of the Earth is inside the viewport; after bar 41
  its centre lies in the lower half and its whole disc inside the viewport
  (Playwright).
- [x] After bar 42 the dialog shows "cosmos", "by Kevin Veen-Birkenbach"
  and a link "Read the full notice" to `NOTICE_URL`, and no animation of
  the dialog is running (Playwright).
- [x] Until the final chord that link is hidden: no pointer, no Tab key
  and no screen reader finds it (Playwright).
- [x] A phone turned from 390 x 844 to 844 x 390 during the roll shows
  round stars, a text that has faded out by bar 36, and the Earth with the
  author lines inside the viewport (Playwright).
- [x] On a page with `dir="rtl"` the Earth stands in the middle at the end
  as well (Playwright).
- [x] Thirty seconds after bar 42 the dialog is still open (Playwright,
  clock advanced).
- [x] Esc closes the dialog, removes it and its stylesheet from the shadow
  root, returns the focus to the element that had it before the trigger,
  and the page's `cosmos-sky` paints as before (Playwright).

### Controls and still view

- [x] The Pause button sets `aria-pressed="true"` and every animation that
  still runs to `paused`; a second press lets them go on, and what had
  finished stays finished (Playwright).
- [x] With the tab hidden the animations that still run are paused, and
  running again once it is visible; a roll that starts in a hidden tab
  waits from its first moment (Playwright, emulated visibility).
- [x] Under `prefers-reduced-motion: reduce` the dialog has no animation;
  its column opens at its beginning, scrolls and holds the title line, the
  heading, the three paragraphs, a round Earth and the author lines, and the
  Close button stays in the viewport at the end of the column (Playwright,
  emulated media).
- [x] While the roll is open neither `keydown` nor `keypress` reaches the
  document, `Alt+Shift+C` does not open the panel, and `M` works after a
  click on the black; after Esc the page gets its keys again (Playwright).
- [x] An input in a modal dialog that the page opens over the roll gets
  every key, `M` included, and Sound does not change (Playwright).
- [x] Sound and Pause show another sign when they are pressed, not only
  another colour (Playwright, the paths that are displayed).
- [x] Where the canvas for the stars gets no context the roll runs without
  stars and Close ends it (Playwright, emulated).
- [x] No `style` attribute is written: `grep -n 'setAttribute("style"'
  <js>/panel/roll.js <js>/panel/crawl.js <js>/panel/pan.js` finds nothing,
  and the unit test on `innerHTML` and inline styles covers the four new
  modules.
- [x] A page under `default-src 'self'; script-src 'self'; style-src
  'self'` reports no CSP violation while the roll runs with sound
  (Playwright).
- [x] While the roll runs, every request goes to the page's own origin
  (Playwright request log).
- [x] The keys of `window.cosmos.settings`, the `cosmos` cookie and the
  storage are the same before and after a roll (Playwright).

### Sound

- [x] A roll started by the five clicks constructs exactly one
  `AudioContext`, and the dialog carries `data-sound="on"` once that
  context's `state` is `running`, before the title line has ended
  (Playwright spy).
- [x] At any moment `data-sound` is `on` exactly when the context runs and
  the Sound button is pressed (Playwright spy, checked after a click start
  and after a start by the hash on load). Amended by
  [015](ci/015-firefox-and-webkit.md), decision 6: "runs" means that the clock
  of the context moves, which shows about a tenth of a second after its start.
- [x] `events(SCORE, 0)` returns every note of the score once and no note
  before 0, and `Fanfare.start` schedules them `LEAD_MS` after the roll's
  start (unit test on `events`; Playwright spy on the first oscillator's
  start time).
- [x] `events(SCORE, 30)` returns only notes that start at or after 30
  seconds (unit test).
- [x] The Sound button and the key `M` each flip `aria-pressed` and
  `data-sound`; the context keeps running while muted (Playwright spy).
- [x] The Sound button has the focus when the dialog opens (Playwright).
- [x] Pause sets the context to `suspended`, the second press to `running`
  (Playwright spy).
- [x] Closing the dialog sets the context to `closed`, and so does a page
  that removes its `<cosmos-sky>` during the roll (Playwright spy); one
  removed while the roll loads opens nothing, and back in the page it opens
  the roll again (Playwright).
- [x] In a browser that starts sound only inside a gesture, Sound shows
  "off" after a click start, Pause pressed twice leaves it off, and its
  first press plays; a click start whose gesture has expired plays at once
  (Playwright, emulated).
- [x] When the browser suspends the context by itself, Sound shows "off"
  and one press brings the sound back (Playwright spy).
- [x] In a browser without `AudioContext` Sound shows "off" outside Pause,
  however often it is pressed (Playwright, emulated).
- [x] Sound pressed for the first time at bar 39 plays the rest of the
  score in step: its last chord comes before the film ends (Playwright
  spy).
- [x] A clock of the sound that stands still for a second while the film
  goes on leaves music and film less than a tenth of a second apart within
  two seconds after it moves again. While it runs evenly and both are
  together no note is laid a second time, also when a busy page reads the
  film up to 0.4 seconds late now and then. Music that stays ahead of the
  film is laid anew once within twelve seconds. After the last bar no note
  is laid (unit test).
- [x] `<js>/panel/fanfare.js` holds none of `createBuffer`,
  `decodeAudioData`, `audioWorklet`, `createMedia`, `fetch(` and `import(`
  (`grep -nF` for each of the six finds nothing).
- [x] `grep -rn "AudioContext" <js>` names `panel/fanfare.js` only (the
  unit test's guard, changed in work order step 6).

### Tune

- [x] Every start and length in `SCORE` is a non-negative integer, and no
  note ends after bar 42 (unit test).
- [x] The first melody note starts on a multiple of 16 sixteenths and has
  the pitch class of `SCORE.key` (unit test).
- [x] Every melody note has a pitch class of the D major scale (unit
  test).
- [x] Successive melody notes inside the bars of `THEME` lie at most 4
  semitones apart, and successive melody notes anywhere at most 5 (unit
  test).
- [x] The Score note of this file holds the final main theme, a provenance
  paragraph with composer, date and tools, and the sentence that no
  recording, score or MIDI of an existing work was an input
  (`grep -n "Provenance" docs/requirements/010-credits-roll.md`).
- [x] The Score note holds the date of the operator's listening sign-off
  (`grep -n "Listening sign-off" docs/requirements/010-credits-roll.md`).

### Guardrails and documents

- [x] `kvb-check-legal` on the staged change reports no finding on the
  list of decision 23: no name, character, place, logo, font, sentence or
  title play of the film (2026-12-18 before card b428e4e8 and 2026-12-22
  for decision 29: notes only).
- [x] `git ls-files` lists no font file and no audio file
  (`git ls-files | grep -iE "\.(woff2?|ttf|otf|mp3|ogg|wav|mid)$"` finds
  nothing).
- [x] The only sentence of the roll that plays on the film is the title
  line, and the crawl's text is the section Crawl text unchanged (the
  Crawl criterion above; read at checkpoint R, passed by the operator on
  2026-12-18 with card 96fc9952).
- [x] `locale/cosmos.yml` holds the twelve keys of decision 24
  (`grep -c "^roll" locale/cosmos.yml` prints 12).
- [x] `git diff --stat main -- ansible/roles/web-app-cst-cosmos/locale`
  lists `cosmos.yml` only.
- [x] `python3 -m tools.credits --check` exits 0, and `NOTICE.md` holds
  the sentence of work order step 6
  (`grep -n "original composition" NOTICE.md`).
- [x] `docs/requirements/001-cosmos.md` holds the three sentences of work
  order step 7 word for word (`grep -n "010"
  docs/requirements/001-cosmos.md`).
- [x] `docs/embedding.md` has the section `## Credits roll` naming
  `window.cosmos.credits()`, `#cosmos-credits` and `cosmos:credits`
  (`grep -n` for each name).
- [x] `playwright/` holds at most twelve items and no `_globe.js`, and
  `javascript/panel/` holds six modules (`ls -A <dir> | wc -l`).
- n/a: the merge commits of the lanes F, V, E and T touch no common file.
  The four lanes landed as the one commit b2c9b5a, so no merge commit
  exists to compare.
- [x] Quality reports no finding on the change (the `quality` job of
  `.github/workflows/ci.yml`, which gates `base..HEAD`).

### Tests

- Unit: `tests/panel/fanfare.test.mjs` (lane F) covers the rules of the
  tune, the duration, the phases and `events`;
  `tests/panel/roll.test.mjs` (lane V) covers the word budget, `rollTiming`,
  `rollStars` and the ink's contrast from `crawl.js`;
  `tests/panel/pan.test.mjs` (lane E) covers `panFrames` and the limits of
  `PAN`; `tests/panel/triggers.test.mjs` (lane T) covers `taps` and
  `typed`; `tests/cosmos.test.mjs` (lane I) covers the changed audio
  guard, the static closure of `cosmos.mjs` and the four modules outside
  the globe closure. Each new test fails on the release before this one.
- Integration: `python3 -m tools.credits --check` proves that the new
  sentence of `NOTICE.md` follows the source; a role deploy serves the
  four new modules under `js/panel/` with a JavaScript MIME type on an app
  vhost.
- E2E: `playwright/roll/test-roll.js` and `playwright/roll/test-controls.js`
  run the Playwright checks above against the standalone page; the first
  attaches the sixteen screenshots of checkpoint R, named
  `roll-<moment>-<viewport>`: the moments `stars`, `line`, `title`,
  `crawl-early`, `crawl-late`, `pan`, `end` and `still` at `desktop` and
  `phone`. The listening sign-off of checkpoint M is a
  person's check and has no automated twin.
