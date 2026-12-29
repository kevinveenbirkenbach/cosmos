import {test} from "node:test";
import assert from "node:assert/strict";
import {speakers} from "../fixtures/sound.mjs";
import {Fanfare, SCORE, THEME, LEAD_MS, PHASES, barMs, events, held} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/panel/fanfare.js";
import {rollTiming} from "../../ansible/roles/web-app-cst-cosmos/files/javascript/panel/crawl.js";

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

test("the film ends with the last bar of the music, after about a minute and three quarters", () => {
  const {final} = rollTiming(LEAD_MS, PHASES, barMs(SCORE));
  const music = Math.max(...events(SCORE, 0).map(({start, length}) => start + length));
  assert.ok(Math.abs(final.delay + final.duration - LEAD_MS - music * 1000) < 1e-6);
  assert.ok(Math.abs(final.delay + final.duration - 105_000) < 5000);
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

async function playing(t) {
  t.mock.timers.enable({apis: ["setTimeout"]});
  t.after(() => delete globalThis.AudioContext);
  const sound = speakers();
  const told = [];
  const fanfare = new Fanfare((audible) => told.push(audible));
  await null;
  sound.pass(1);
  return {sound, told, fanfare};
}

test("the first note waits for the end of the lead, a silenced fanfare reaches no ear, and Pause holds it", async (t) => {
  const {sound, told, fanfare} = await playing(t);
  assert.deepEqual(told, [true], "the browser plays, once its clock has moved");
  fanfare.start(-LEAD_MS / 1000);
  assert.equal(Math.min(...sound.tones.map(({from}) => from)), sound.now() + LEAD_MS / 1000);
  sound.pass(LEAD_MS / 1000 + 1);
  assert.ok(sound.heard().length > 0);
  fanfare.mute(true);
  sound.pass(0.5);
  assert.deepEqual([sound.heard().length, told.at(-1)], [0, false]);
  fanfare.mute(false);
  sound.pass(0.5);
  assert.ok(sound.heard().length > 0 && told.at(-1));
  fanfare.pause();
  assert.deepEqual([sound.state, told.at(-1)], ["suspended", false]);
  await fanfare.resume();
  assert.equal(told.at(-1), false, "a context that says it runs is not believed before its clock moves");
  sound.pass(1);
  assert.equal(told.at(-1), true);
  sound.turn("suspended");
  sound.turn("running");
  sound.pass(1);
  assert.deepEqual(told.slice(-2), [false, true], "a browser that takes the sound and gives it back itself, as after a call, is noticed");
  fanfare.close();
});

test("taken up at another place the fanfare plays there alone, and the notes of the old place end", async (t) => {
  const {sound, fanfare} = await playing(t);
  fanfare.start(10);
  const old = [...sound.tones];
  sound.pass(0.05);
  fanfare.start(10.05);
  assert.equal(sound.tones.length, old.length, "a film a blink ahead lays nothing anew");
  const began = sound.now();
  fanfare.start(40);
  sound.pass(0.2);
  assert.ok(sound.heard().every((tone) => !old.includes(tone)), "nobody hears two places at once");
  sound.pass(1);
  assert.ok(sound.heard().length > 0);
  assert.ok(sound.waiting().every((tone) => !old.includes(tone)));
  const place = 40 + sound.now() - began;
  const [next] = events(SCORE, place);
  assert.ok(sound.waiting().some(({from}) => Math.abs(from - sound.now() - next.start + place) < 1e-6), "the notes to come stand where the film will be");
  fanfare.close();
});

async function filmed(t) {
  t.mock.timers.enable({apis: ["setTimeout"]});
  t.after(() => delete globalThis.AudioContext);
  const sound = speakers();
  const film = {at: 0, late: 0, end: SCORE.bars * barMs(SCORE) / 1000 - 0.00002};
  const fanfare = new Fanfare((audible) => audible && fanfare.start(film.at - film.late));
  await null;
  const run = (seconds, clock, delays) => {
    for (let step = 0; step < seconds * 20; step += 1) {
      film.at = Math.min(film.at + 0.05, film.end);
      film.late = delays[step % delays.length];
      sound.pass(clock);
    }
  };
  const ahead = () => events(SCORE, 0).at(-1).start - Math.max(...sound.waiting().map(({from}) => from)) + sound.now() - film.at;
  return {sound, film, fanfare, run, ahead};
}

test("a clock of the sound that stands still is noticed, and an even one lays no note twice", async (t) => {
  const {sound, film, fanfare, run, ahead} = await filmed(t);
  run(1, 0.05, [0]);
  const laid = sound.tones.length;
  assert.ok(laid > 0 && Math.abs(ahead()) < 0.1);
  run(20, 0.05, [0]);
  assert.equal(sound.tones.length, laid, "nothing is laid anew while the clock runs evenly");
  for (const stall of [0.2, 1, 1.35]) {
    run(stall, 0, [0]);
    assert.ok(ahead() < 0.1 - stall, "the music stayed behind");
    run(2, 0.05, [0]);
    assert.ok(Math.abs(ahead()) < 0.1, `${ahead()} seconds apart`);
    const settled = sound.tones.length;
    run(3, 0.05, [0]);
    assert.equal(sound.tones.length, settled, "one new laying is enough");
  }
  film.at = film.end;
  run(15, 0.05, [0]);
  const before = sound.built();
  run(30, 0.05, [0]);
  assert.ok(sound.built() - before <= 30, "after the last bar only the listening goes on");
  fanfare.close();
});

test("a busy page that reads the film late moves no note, and after a break of the sound a film behind the music does", async (t) => {
  const {sound, film, fanfare, run} = await filmed(t);
  run(2, 0.05, [0]);
  const laid = sound.tones.length;
  assert.ok(laid > 0);
  run(20, 0.05, [0.02, 0.15, 0.4]);
  assert.equal(sound.tones.length, laid, "the film only seemed to be behind");
  fanfare.pause();
  film.at -= 0.15;
  await fanfare.resume();
  run(1, 0.05, [0]);
  assert.ok(sound.tones.length > laid, "music that ran on while the film was held is laid anew");
  fanfare.close();
});

test("music that stays ahead of the film, because the clock of the sound ran too far, is laid anew once within twelve seconds", async (t) => {
  const {sound, fanfare, run, ahead} = await filmed(t);
  run(3, 0.05, [0]);
  sound.pass(0.4);
  assert.ok(ahead() > 0.3, "the music is ahead");
  run(12, 0.05, [0]);
  assert.ok(Math.abs(ahead()) < 0.1, `${ahead()} seconds apart`);
  const laid = sound.tones.length;
  run(20, 0.05, [0]);
  assert.equal(sound.tones.length, laid);
  fanfare.close();
});
