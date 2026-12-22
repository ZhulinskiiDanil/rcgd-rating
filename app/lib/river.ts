// An original, continuously varying score for the embankment. The only sample
// is a few seconds of synthesized noise. Everything is created after opt-in.
export function createRiver(ctx: BaseAudioContext) {
  const output = ctx.createGain();
  output.gain.value = 0;
  output.connect(ctx.destination);
  const started = ctx.currentTime;
  const noise = ctx.createBuffer(
    2,
    Math.floor(ctx.sampleRate * 7.33),
    ctx.sampleRate,
  );
  for (let ch = 0; ch < 2; ch++) {
    const buffer = noise.getChannelData(ch);
    for (let i = 0; i < buffer.length; i++) buffer[i] = Math.random() * 2 - 1;
  }
  function oscillator(frequency: number) {
    const o = ctx.createOscillator();
    o.frequency.value = frequency;
    return o;
  }
  function vary(control: AudioParam, period: number, amount: number) {
    const lfo = oscillator(1 / period);
    const depth = ctx.createGain();
    depth.gain.value = amount;
    lfo.connect(depth).connect(control);
    lfo.start(started);
  }
  function layer(gain: number, pan: number) {
    const node = ctx.createGain();
    const stereo = ctx.createStereoPanner();
    node.gain.value = gain;
    stereo.pan.value = pan;
    node.connect(stereo).connect(output);
    return node;
  }
  // Three bands swell independently. The fourth catches the tiny reflections
  // from the steps along the waterline.
  function water(
    hi: number,
    lo: number,
    volume: number,
    period: number,
    pan: number,
    rate: number,
  ) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.playbackRate.value = rate;
    const high = ctx.createBiquadFilter(),
      low = ctx.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = hi;
    high.Q.value = 0.15;
    low.frequency.value = lo;
    low.Q.value = 0.4;
    vary(low.frequency, period * 1.72, lo * 0.31);
    const swell = layer(volume, pan);
    vary(swell.gain, period, volume * 0.37);
    vary(swell.gain, period * 0.34, volume * 0.135);
    src.connect(high).connect(low).connect(swell);
    src.start(started, Math.random() * 7);
  }
  water(70, 364, 0.073, 11.8, 0.05, 0.79);
  water(370, 1430, 0.026, 6.6, -0.65, 0.91);
  water(556, 2550, 0.019, 7.23, 0.7, 0.64);
  water(1840, 6240, 0.0052, 4.4, 0, 1.05);

  // Slowly beating pairs of partials, following the open fifth D–A.
  for (const [hz, level, period, pan] of [
    [73.416, 0.014, 31, 0.05],
    [110, 0.006, 21, -0.13],
    [146.832, 0.007, 13, 0.4],
    [220, 0.005, 17, -0.55],
    [293.665, 0.004, 12, 0.25],
    [329.628, 0.004, 23, 0.32],
    [369.994, 0.0025, 27, -0.32],
    [554.365, 0.0016, 18, 0.2],
  ] as const) {
    const gain = layer(level, pan);
    vary(gain.gain, period, level * 0.8);
    for (const delta of [-1, 1]) {
      const sine = oscillator(hz * (1 + delta * 0.0016));
      vary(sine.detune, period * 0.33, 2.1);
      sine.connect(gain);
      sine.start(started);
    }
  }

  const impulse = ctx.createBuffer(
    2,
    Math.floor(ctx.sampleRate * 4.8),
    ctx.sampleRate,
  );
  for (let ch = 0; ch < 2; ch++) {
    const buffer = impulse.getChannelData(ch);
    for (let i = 0; i < buffer.length; i++) {
      const t = i / buffer.length;
      buffer[i] =
        (Math.random() * 2 - 1) * Math.pow(1 - t, 4) * Math.min(t * 90, 1);
    }
  }
  const reverb = ctx.createConvolver();
  reverb.buffer = impulse;
  reverb.connect(layer(0.52, 0));
  function chime(hz: number, time: number, volume: number, pan: number) {
    const strike = layer(0.36, pan);
    strike.connect(reverb);
    for (const [partial, gain, decay] of [
      [0.5, 0.55, 6.7],
      [1, 1, 7.4],
      [1.002, 0.59, 6.1],
      [1.194, 0.14, 3.8],
      [1.498, 0.26, 4.4],
      [2.002, 0.22, 3.1],
      [2.65, 0.071, 1.6],
      [3.01, 0.07, 1.1],
      [4.12, 0.025, 0.79],
    ] as const) {
      const o = oscillator(hz * partial),
        amp = ctx.createGain();
      amp.gain.setValueAtTime(0, time);
      amp.gain.linearRampToValueAtTime(volume * gain, time + 0.1);
      amp.gain.exponentialRampToValueAtTime(0.00001, time + decay * 1.7);
      o.connect(amp).connect(strike);
      o.start(time);
      o.stop(time + decay * 1.7 + 0.05);
    }
  }
  // Soft felt notes with a long diffuse tail above the water.
  function felt(pitch: number, time: number, level: number) {
    const hz = 146.832 * 2 ** (pitch / 12);
    const key = layer(0.37, Math.sin(pitch * 0.94) * 0.39);
    key.connect(reverb);
    for (const [ratio, strength, decay] of [
      [1, 1, 7.8],
      [0.998, 0.58, 6.5],
      [2.002, 0.42, 4.5],
      [3.016, 0.115, 2.2],
      [4.02, 0.08, 1.9],
    ] as const) {
      const o = oscillator(hz * ratio),
        gain = ctx.createGain();
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(level * strength, time + 0.036);
      gain.gain.exponentialRampToValueAtTime(0.00001, time + decay * 1.6);
      o.connect(gain).connect(key);
      o.start(time);
      o.stop(time + decay * 1.6 + 0.1);
    }
  }
  let noteAt = started + 0.78,
    phrase = 0;
  let bellAt = started + 2.55,
    bar = 0;
  const intervals = [0, 7, 9, 4, 2, 7, 12, 9, 2, 4] as const;
  function arrange(festival: boolean, horizon = 10) {
    const keys = festival
      ? [7, 16, 19, 21, 14, 7, 9, 16, 24, 21, 19, 14]
      : [7, 14, 16, 21, 4, 0, 9, 16, 19, 7, 2, 14];
    while (noteAt < ctx.currentTime + horizon) {
      felt(
        keys[phrase % keys.length]!,
        noteAt,
        phrase % 4 === 0 ? 0.092 : 0.056,
      );
      noteAt +=
        ([1.13, 1.76, 3.8, 5.6][phrase % 4]! + Math.random() * 0.32) *
        (festival ? 0.83 : 1);
      phrase++;
    }
    while (bellAt < ctx.currentTime + horizon) {
      const note = intervals[bar % intervals.length]!;
      const degree = festival ? note + 5 : note;
      const hz = 293.665 * 2 ** (degree / 12);
      chime(
        hz,
        bellAt,
        bar % 3 === 0 ? 0.068 : 0.046,
        Math.sin(bar * 4.24) * 0.51,
      );
      if (bar % 4 === 0) chime(hz * 1.5, bellAt + 3.1, 0.029, 0.34);
      bellAt += (festival ? 8.6 : 11.2) + Math.random() * 6.2;
      bar++;
    }
  }
  function volume(value: number, fade: number) {
    const now = ctx.currentTime;
    output.gain.cancelScheduledValues(now);
    output.gain.setValueAtTime(output.gain.value, now);
    output.gain.linearRampToValueAtTime(value, now + fade);
  }
  return { arrange, volume };
}
