const SILENCE = 0.001;

/**
 * Returns:
 *   tones, every note a player laid so far with from and until in seconds; heard, which of them reach the speakers at this moment;
 *   built, how many sources were made so far, the silent ones included;
 *   pass, which lets the clock run and ends what is over; and state, what the browser does with the sound.
 */
export function speakers() {
  const tones = [];
  const all = [];
  const ear = {};
  let now = 0;
  let told = null;
  const volume = (first) => {
    const steps = [{at: -Infinity, value: first, ramp: false}];
    const step = (value, at, ramp) => {
      steps.push({at, value, ramp});
      steps.sort((one, other) => one.at - other.at);
    };
    return {
      get value() {
        const next = steps.findIndex(({at}) => at > now);
        const last = steps.at(next < 0 ? -1 : next - 1);
        const goal = steps[next];
        return goal && goal.ramp ? last.value + (goal.value - last.value) * (now - last.at) / (goal.at - last.at) : last.value;
      },
      set value(value) {
        step(value, now, false);
      },
      setValueAtTime: (value, at) => step(value, at, false),
      setTargetAtTime: (value, at, pace) => step(value, at + 5 * pace, false),
      linearRampToValueAtTime: (value, at) => step(value, at, true),
      exponentialRampToValueAtTime: (value, at) => step(value, at, true),
    };
  };
  const node = () => {
    const to = new Set();
    return {to, gain: volume(1), frequency: volume(0), detune: volume(0), delayTime: volume(0), offset: volume(1), connect: (next) => to.add(next), disconnect: () => to.clear()};
  };
  const source = () => {
    const one = {
      ...node(), from: Infinity, until: Infinity, ended: null, start: (...at) => (one.from = Math.max(now, ...at)), stop: (...at) => (one.until = Math.max(now, ...at)),
      addEventListener: (type, run) => (one[type] = run),
    };
    all.push(one);
    return one;
  };
  const reaches = (one, passed) => one === ear || (!passed.includes(one) && one.gain.value > SILENCE && [...one.to].some((next) => reaches(next, [...passed, one])));
  const sound = {
    tones, state: "running",
    heard: () => tones.filter((tone) => tone.from <= now && tone.until > now && reaches(tone, [])),
    waiting: () => tones.filter((tone) => tone.until > now),
    now: () => now,
    built: () => all.length,
    pass(seconds) {
      if (sound.state !== "running") {
        return;
      }
      now += seconds;
      all.filter((one) => one.until <= now && one.ended).forEach((one) => {
        const {ended} = one;
        one.ended = null;
        ended();
      });
    },
    turn(state) {
      sound.state = state;
      told();
      return Promise.resolve();
    },
  };
  globalThis.AudioContext = class {
    destination = ear;

    get state() {
      return sound.state;
    }

    get currentTime() {
      return now;
    }

    addEventListener(_, run) {
      told = run;
    }

    suspend = () => sound.turn("suspended");
    resume = () => sound.turn("running");
    close = () => sound.turn("closed");
    createGain = node;
    createDelay = node;
    createBiquadFilter = node;
    createDynamicsCompressor = node;
    createConstantSource = source;
    createOscillator() {
      const tone = source();
      tones.push(tone);
      return tone;
    }
  };
  return sound;
}
