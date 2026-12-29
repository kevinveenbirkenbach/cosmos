// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
export const SCORE = {
  tempo: 104,
  beats: 4,
  bars: 42,
  key: 62,
  melody: [
    [62,32,6], [64,38,2], [66,40,4], [69,44,4], [71,48,12], [69,60,4], [67,64,6], [69,70,2],
    [71,72,4], [74,76,4], [73,80,8], [69,88,8], [71,96,6], [69,102,2], [67,104,4], [66,108,4],
    [64,112,12], [66,124,4], [67,128,6], [69,134,2], [71,136,4], [69,140,4], [66,144,4], [64,148,4],
    [62,152,8], [66,160,8], [67,168,8], [69,176,16], [71,192,8], [69,200,8], [66,208,16], [67,224,8],
    [66,232,8], [64,240,16], [66,256,8], [64,264,8], [62,272,16], [57,288,8], [59,296,8], [61,304,8],
    [62,312,8], [64,320,16], [66,336,8], [64,344,8], [67,352,8], [69,360,8], [71,368,16], [69,384,8],
    [67,392,8], [66,400,16], [67,416,8], [66,424,8], [64,432,16], [62,448,6], [64,454,2], [66,456,4],
    [69,460,4], [71,464,12], [69,476,4], [67,480,6], [69,486,2], [71,488,4], [74,492,4], [73,496,8],
    [69,504,8], [71,512,6], [69,518,2], [67,520,4], [66,524,4], [64,528,12], [66,540,4], [67,544,6],
    [69,550,2], [71,552,4], [69,556,4], [66,560,4], [64,564,4], [62,568,8], [62,576,4], [64,580,4],
    [66,584,4], [67,588,4], [69,592,8], [67,600,4], [69,604,4], [71,608,8], [69,616,4], [71,620,4],
    [73,624,8], [71,632,4], [73,636,4], [74,640,16], [76,656,8], [74,664,8],
  ],
  chords: [
    [50,0,16], [54,0,16], [57,0,16], [50,16,8], [55,16,8], [59,16,8], [49,24,8], [52,24,8], [57,24,8],
    [50,32,16], [54,32,16], [57,32,16], [50,48,16], [55,48,16], [59,48,16], [50,64,8], [55,64,8], [59,64,8],
    [50,72,8], [54,72,8], [57,72,8], [49,80,16], [52,80,16], [57,80,16], [50,96,8], [54,96,8], [59,96,8],
    [50,104,8], [55,104,8], [59,104,8], [49,112,16], [52,112,16], [57,112,16], [50,128,16], [55,128,16], [59,128,16],
    [49,144,8], [52,144,8], [57,144,8], [50,152,8], [54,152,8], [57,152,8], [50,160,16], [54,160,16], [57,160,16],
    [49,176,16], [52,176,16], [57,176,16], [50,192,16], [55,192,16], [59,192,16], [50,208,16], [54,208,16], [57,208,16],
    [50,224,8], [55,224,8], [59,224,8], [50,232,8], [54,232,8], [57,232,8], [49,240,16], [52,240,16], [57,240,16],
    [50,256,8], [54,256,8], [57,256,8], [49,264,8], [52,264,8], [57,264,8], [50,272,16], [54,272,16], [57,272,16],
    [49,288,8], [52,288,8], [57,288,8], [50,296,8], [55,296,8], [59,296,8], [49,304,8], [52,304,8], [57,304,8],
    [50,312,8], [54,312,8], [57,312,8], [49,320,16], [52,320,16], [57,320,16], [50,336,8], [54,336,8], [57,336,8],
    [49,344,8], [52,344,8], [57,344,8], [50,352,8], [55,352,8], [59,352,8], [50,360,8], [54,360,8], [57,360,8],
    [50,368,16], [55,368,16], [59,368,16], [50,384,8], [54,384,8], [57,384,8], [50,392,8], [55,392,8], [59,392,8],
    [50,400,16], [54,400,16], [57,400,16], [50,416,8], [55,416,8], [59,416,8], [50,424,8], [54,424,8], [57,424,8],
    [49,432,16], [52,432,16], [57,432,16], [50,448,16], [54,448,16], [57,448,16], [50,464,16], [55,464,16], [59,464,16],
    [50,480,8], [55,480,8], [59,480,8], [50,488,8], [54,488,8], [57,488,8], [49,496,16], [52,496,16], [57,496,16],
    [50,512,8], [54,512,8], [59,512,8], [50,520,8], [55,520,8], [59,520,8], [49,528,16], [52,528,16], [57,528,16],
    [50,544,16], [55,544,16], [59,544,16], [49,560,8], [52,560,8], [57,560,8], [50,568,8], [54,568,8], [57,568,8],
    [50,576,16], [54,576,16], [57,576,16], [49,592,16], [52,592,16], [57,592,16], [50,608,16], [55,608,16], [59,608,16],
    [49,624,16], [52,624,16], [57,624,16], [50,640,16], [54,640,16], [57,640,16], [48,656,8], [52,656,8], [55,656,8],
    [50,664,8], [54,664,8], [57,664,8],
  ],
  bass: [
    [38,0,16], [43,16,8], [45,24,8], [38,32,16], [43,48,16], [43,64,8], [38,72,8], [45,80,16],
    [47,96,8], [43,104,8], [45,112,16], [43,128,16], [45,144,8], [38,152,8], [38,160,16], [45,176,16],
    [43,192,16], [38,208,16], [43,224,8], [38,232,8], [45,240,16], [38,256,8], [45,264,8], [38,272,16],
    [45,288,8], [43,296,8], [45,304,8], [38,312,8], [45,320,16], [38,336,8], [45,344,8], [43,352,8],
    [38,360,8], [43,368,16], [38,384,8], [43,392,8], [38,400,16], [43,416,8], [38,424,8], [45,432,16],
    [38,448,16], [43,464,16], [43,480,8], [38,488,8], [45,496,16], [47,512,8], [43,520,8], [45,528,16],
    [43,544,16], [45,560,8], [38,568,8], [38,576,16], [45,592,16], [43,608,16], [45,624,16], [38,640,16],
    [36,656,8], [38,664,8],
  ],
  timpani: [
    [38,0,4], [33,8,2], [33,10,2], [38,12,4], [38,16,4], [33,20,4], [33,24,4], [38,28,4],
    [38,32,4], [38,448,4], [33,588,4], [33,604,4], [33,616,4], [33,620,4], [33,632,4], [33,636,2],
    [33,638,2], [38,640,8], [33,648,4], [38,652,4], [33,656,8], [38,664,8],
  ],
};

export const THEME = [[3, 10], [29, 36]];
export const LEAD_MS = 9000;
export const PHASES = {title: [1, 2], crawl: [3, 36], pan: [37, 41], final: [42, 42]};

const SIXTEENTHS_PER_BEAT = 4;
const VOICES = ["melody", "chords", "bass", "timpani"];

export function barMs({tempo, beats}) {
  return beats * 60000 / tempo;
}

function frequency(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function events(score, offset) {
  const step = barMs(score) / 1000 / (score.beats * SIXTEENTHS_PER_BEAT);
  return VOICES.flatMap((voice) => score[voice].map(([midi, start, length]) => ({voice, frequency: frequency(midi), start: start * step, length: length * step})))
    .filter(({start}) => start >= offset)
    .sort((first, second) => first.start - second.start);
}

export function held(score, offset) {
  return events(score, 0)
    .filter(({voice, start, length}) => voice !== "timpani" && start < offset && start + length > offset + RELEASE_S)
    .map((note) => ({...note, length: note.start + note.length - offset}));
}

const MASTER = 0.25;
const MUTE_S = 0.02;
const SWELL_S = 0.3;
const ATTACK_S = 0.03;
const RELEASE_S = 0.12;
const DETUNE_CENTS = 6;
const ECHO = {delay: 0.19, feedback: 0.18};
const LEVEL = {melody: 0.16, chords: 0.05, bass: 0.12, timpani: 0.35};
const QUIET = 0.55;
const TIMPANI = {rise: 1.5, fall: 0.12, ring: 0.9};
const BEACON_S = 0.1;
const AGAIN_S = 1;
const SLIP_S = 0.1;
const LOOKS = 10;
const PATIENCE_MS = 2000;

function loudness(start) {
  const bar = Math.floor(start * 1000 / barMs(SCORE)) + 1;
  return THEME.some(([first, last]) => bar >= first && bar <= last) || bar < THEME[0][0] || bar >= PHASES.pan[0] ? 1 : QUIET;
}

export class Fanfare {
  #context = null;
  #master = null;
  #take = null;
  #tones = [];
  #origin = 0;
  #moving = false;
  #looks = 1;
  #leads = [];
  #awaited = null;
  #patience = null;
  #muted = false;
  #changed;

  constructor(changed) {
    this.#changed = changed;
    if (!globalThis.AudioContext) {
      return;
    }
    const context = new AudioContext();
    const compressor = context.createDynamicsCompressor();
    const echo = context.createDelay(1);
    const feedback = context.createGain();
    this.#context = context;
    this.#master = context.createGain();
    this.#master.gain.value = MASTER;
    echo.delayTime.value = ECHO.delay;
    feedback.gain.value = ECHO.feedback;
    this.#master.connect(compressor);
    this.#master.connect(echo);
    echo.connect(feedback);
    feedback.connect(echo);
    feedback.connect(compressor);
    compressor.connect(context.destination);
    context.addEventListener("statechange", () => this.#turned());
    this.resume();
  }

  start(offset) {
    const now = this.#context?.currentTime;
    if (!this.#context || (this.#take && this.#together(offset - now + this.#origin))) {
      return;
    }
    this.#leads = [];
    if (this.#take) {
      this.#drop(this.#take, this.#tones.splice(0));
      this.#take = null;
    }
    if ((offset + SLIP_S) * 1000 >= SCORE.bars * barMs(SCORE)) {
      return;
    }
    this.#origin = now - offset;
    this.#lay(offset, now);
  }

  #together(lead) {
    this.#leads = [...this.#leads, lead].slice(-this.#looks);
    const most = Math.max(...this.#leads);
    return most < SLIP_S && (this.#leads.length < this.#looks || most > -SLIP_S);
  }

  #lay(offset, now) {
    this.#take = this.#context.createGain();
    this.#take.connect(this.#master);
    for (const note of [...held(SCORE, offset), ...events(SCORE, offset)]) {
      const at = now + Math.max(0, note.start - offset);
      const swell = note.start === 0 && offset <= 0 ? SWELL_S : ATTACK_S;
      const level = LEVEL[note.voice] * loudness(note.start);
      if (note.voice === "timpani") {
        this.#drum(note.frequency, at, level);
      } else {
        this.#brass(note.voice === "melody" ? [note.frequency, note.frequency / 2] : [note.frequency], at, note.length, swell, level);
      }
    }
  }

  mute(on) {
    this.#muted = on;
    if (this.#master) {
      this.#master.gain.setTargetAtTime(on ? 0 : MASTER, this.#context.currentTime, MUTE_S);
    }
    this.#report();
  }

  pause() {
    return this.#context?.suspend();
  }

  resume() {
    const report = () => this.#report();
    clearTimeout(this.#patience);
    this.#patience = setTimeout(() => this.#moving || report(), PATIENCE_MS);
    return this.#context ? this.#context.resume().then(() => this.#listen(BEACON_S), report) : report();
  }

  close() {
    clearTimeout(this.#patience);
    this.#awaited = null;
    return this.#context?.state === "closed" ? null : this.#context?.close();
  }

  #report() {
    this.#changed(this.#moving && this.#context.state === "running" && !this.#muted);
  }

  #turned() {
    if (this.#context.state === "running") {
      this.#listen(BEACON_S);
      return;
    }
    this.#awaited = null;
    this.#moving = false;
    this.#report();
  }

  #listen(seconds) {
    const context = this.#context;
    if (context.state === "running") {
      const beacon = this.#beacon(() => {
        if (this.#awaited === beacon) {
          this.#moving = context.state === "running";
          this.#looks = seconds === AGAIN_S ? LOOKS : 1;
          this.#listen(AGAIN_S);
          this.#report();
        }
      }, seconds);
      this.#awaited = beacon;
    }
  }

  #beacon(seen, seconds) {
    const beacon = this.#context.createConstantSource();
    beacon.offset.value = 0;
    beacon.connect(this.#context.destination);
    beacon.addEventListener("ended", seen);
    beacon.start();
    beacon.stop(this.#context.currentTime + seconds);
    return beacon;
  }

  #drop(take, tones) {
    take.gain.setTargetAtTime(0, this.#context.currentTime, MUTE_S);
    this.#beacon(() => {
      tones.forEach((tone) => tone.stop());
      take.disconnect();
    }, BEACON_S);
  }

  #sound(tone, at, end) {
    tone.start(at);
    tone.stop(end + 0.02);
    this.#tones.push(tone);
  }

  #brass(frequencies, at, length, swell, level) {
    const context = this.#context;
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const end = at + length;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(frequencies[0] * 2, at);
    filter.frequency.exponentialRampToValueAtTime(frequencies[0] * 8, at + swell + 0.05);
    filter.frequency.exponentialRampToValueAtTime(frequencies[0] * 4, end);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + swell);
    gain.gain.setValueAtTime(level, Math.max(at + swell, end - RELEASE_S));
    gain.gain.linearRampToValueAtTime(0, end);
    filter.connect(gain);
    gain.connect(this.#take);
    for (const hz of frequencies) {
      for (const cents of [-DETUNE_CENTS, DETUNE_CENTS]) {
        const tone = context.createOscillator();
        tone.type = "sawtooth";
        tone.frequency.value = hz;
        tone.detune.value = cents;
        tone.connect(filter);
        this.#sound(tone, at, end);
      }
    }
  }

  #drum(frequency, at, level) {
    const context = this.#context;
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.type = "sine";
    tone.frequency.setValueAtTime(frequency * TIMPANI.rise, at);
    tone.frequency.exponentialRampToValueAtTime(frequency, at + TIMPANI.fall);
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + TIMPANI.ring);
    tone.connect(gain);
    gain.connect(this.#take);
    this.#sound(tone, at, at + TIMPANI.ring);
  }
}
