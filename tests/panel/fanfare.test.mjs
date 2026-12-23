import {test} from "node:test";
import assert from "node:assert/strict";
import {Fanfare, SCORE, THEME, LEAD_MS, PHASES, DURATION_MS, barMs, events, held} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/panel/fanfare.js";

const VOICES = ["melody", "chords", "bass", "timpani"];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const BAR = SCORE.beats * 4;
const melody = SCORE.melody;
const inTheme = ([, start]) => THEME.some(([first, last]) => start >= (first - 1) * BAR && start < last * BAR);
const steps = (notes) => notes.slice(1).map(([pitch], index) => Math.abs(pitch - notes[index][0]));

test("every start and length is a whole number of sixteenths, and no note ends after the last bar", () => {
  for (const voice of VOICES) {
    assert.ok(SCORE[voice].length > 0, voice);
    for (const [midi, start, length] of SCORE[voice]) {
      assert.ok(Number.isInteger(midi) && Number.isInteger(start) && Number.isInteger(length), `${voice} ${midi} ${start} ${length}`);
      assert.ok(start >= 0 && length > 0 && start + length <= SCORE.bars * BAR, `${voice} ${midi} ${start} ${length}`);
    }
  }
});

test("the melody begins on the first beat of a bar with the keynote, so it has no pickup", () => {
  const [pitch, start] = melody[0];
  assert.equal(start % BAR, 0);
  assert.equal(pitch % 12, SCORE.key % 12);
});

test("every melody note belongs to the major scale of the key", () => {
  const scale = MAJOR.map((degree) => (SCORE.key + degree) % 12);
  for (const [pitch, start] of melody) {
    assert.ok(scale.includes(pitch % 12), `${pitch} at ${start}`);
  }
});

test("melody notes follow each other in time without overlap", () => {
  for (let index = 1; index < melody.length; index += 1) {
    const [, start, length] = melody[index - 1];
    assert.ok(melody[index][1] >= start + length, `${melody[index][1]}`);
  }
});

test("the main theme moves by at most a major third, the melody anywhere by at most a perfect fourth", () => {
  assert.ok(Math.max(...steps(melody.filter(inTheme))) <= 4);
  assert.ok(Math.max(...steps(melody)) <= 5);
});

test("the theme bars hold melody, so the rules above test the main theme itself", () => {
  for (const [first, last] of THEME) {
    assert.ok(melody.some(([, start]) => start >= (first - 1) * BAR && start < first * BAR), `bar ${first}`);
    assert.ok(melody.some(([, start]) => start >= (last - 1) * BAR && start < last * BAR), `bar ${last}`);
  }
});

test("the phases cover every bar once, in the order title, crawl, pan, final", () => {
  const order = ["title", "crawl", "pan", "final"];
  assert.deepEqual(Object.keys(PHASES), order);
  let next = 1;
  for (const name of order) {
    const [first, last] = PHASES[name];
    assert.equal(first, next, name);
    assert.ok(last >= first, name);
    next = last + 1;
  }
  assert.equal(next, SCORE.bars + 1);
});

test("the roll lasts the lead plus every bar of the score, about a minute and three quarters", () => {
  assert.equal(DURATION_MS, LEAD_MS + SCORE.bars * SCORE.beats * 60000 / SCORE.tempo);
  assert.equal(barMs(SCORE), SCORE.beats * 60000 / SCORE.tempo);
});

test("events from the start return every note of the score once, in time order, none before 0", () => {
  const all = events(SCORE, 0);
  assert.equal(all.length, VOICES.reduce((sum, voice) => sum + SCORE[voice].length, 0));
  assert.ok(all.every(({start}) => start >= 0));
  assert.ok(all.every(({start}, index) => index === 0 || start >= all[index - 1].start));
  const step = barMs(SCORE) / 1000 / BAR;
  for (const voice of VOICES) {
    const mine = all.filter((event) => event.voice === voice);
    assert.equal(mine.length, SCORE[voice].length, voice);
    for (const [midi, start, length] of SCORE[voice]) {
      const hz = 440 * 2 ** ((midi - 69) / 12);
      assert.ok(mine.some((event) => Math.abs(event.start - start * step) < 1e-9 && Math.abs(event.length - length * step) < 1e-9 && Math.abs(event.frequency - hz) < 1e-9), `${voice} ${midi} ${start}`);
    }
  }
});

test("events from an offset return only the notes that start at or after it", () => {
  const later = events(SCORE, 30);
  assert.ok(later.length > 0 && later.length < events(SCORE, 0).length);
  assert.ok(later.every(({start}) => start >= 30));
  assert.equal(later.length, events(SCORE, 0).filter(({start}) => start >= 30).length);
});

test("wherever the fanfare is taken up again, every chord goes on, no drum is struck late and no note comes twice", () => {
  const all = events(SCORE, 0);
  const end = SCORE.bars * barMs(SCORE) / 1000;
  for (let offset = 0.05; offset < end - 0.5; offset += 0.37) {
    const now = held(SCORE, offset);
    const later = events(SCORE, offset);
    assert.ok(now.length > 0 || later[0].start - offset < 0.2, `${offset}`);
    const sounding = all.filter(({voice, start, length}) => voice !== "timpani" && start < offset && start + length > offset + 0.2);
    for (const note of sounding) {
      assert.ok(now.some(({voice, frequency, start}) => voice === note.voice && frequency === note.frequency && start === note.start), `${note.voice} at ${offset}`);
    }
    for (const note of now) {
      const whole = all.find(({voice, frequency, start}) => voice === note.voice && frequency === note.frequency && start === note.start);
      assert.ok(note.voice !== "timpani" && note.start < offset, `${offset}`);
      assert.ok(Math.abs(offset + note.length - whole.start - whole.length) < 1e-9, `${offset}`);
      assert.ok(!later.some(({voice, frequency, start}) => voice === note.voice && frequency === note.frequency && start === note.start), `${offset}`);
    }
  }
  assert.deepEqual(held(SCORE, 0), []);
});

test("the wait for a silent browser starts anew with every resume and ends with the roll", ({mock}) => {
  mock.timers.enable({apis: ["setTimeout"]});
  const heard = [];
  const fanfare = new Fanfare((audible) => heard.push(audible));
  fanfare.resume();
  mock.timers.tick(1900);
  fanfare.resume();
  const before = heard.length;
  mock.timers.tick(1900);
  assert.equal(heard.length, before, "the first wait is over");
  mock.timers.tick(100);
  assert.deepEqual(heard.slice(before), [false], "the second wait counts in full");
  fanfare.resume();
  const last = heard.length;
  fanfare.close();
  mock.timers.tick(2000);
  assert.equal(heard.length, last, "nobody listens after the end");
});
