const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const violinInstrument = {
  name: '小提琴 Violin',
  play({
    context,
    when = context.currentTime,
    duration = 0.5,
    pitch = 69,
    volume = 100,
    frequency,
  }) {
    const freq = Number.isFinite(frequency)
      ? frequency
      : 440 * Math.pow(2, (pitch - 69) / 12);
    const total = Math.max(0.12, duration);
    const amp = clamp(volume / 100, 0, 1);
    const peak = Math.max(0.0002, 0.075 * amp);
    const attack = Math.min(0.055, total * 0.25);
    const decay = Math.min(0.14, total * 0.3);
    const release = Math.min(0.24, Math.max(0.06, total * 0.45));
    const releaseStart = when + Math.max(attack + decay, total - release);
    const end = releaseStart + release;

    const master = context.createGain();
    const filter = context.createBiquadFilter();
    const body = context.createBiquadFilter();

    filter.type = 'lowpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(1300 + 900 * amp, when);
    filter.frequency.linearRampToValueAtTime(2300 + 1500 * amp, when + attack + decay);
    filter.frequency.linearRampToValueAtTime(1200 + 700 * amp, end);

    body.type = 'peaking';
    body.frequency.value = 320;
    body.Q.value = 1.4;
    body.gain.value = 4;

    master.gain.setValueAtTime(0.0001, when);
    master.gain.linearRampToValueAtTime(peak, when + attack);
    master.gain.linearRampToValueAtTime(peak * 0.62, when + attack + decay);
    master.gain.setValueAtTime(peak * 0.62, releaseStart);
    master.gain.exponentialRampToValueAtTime(0.0001, end);

    filter.connect(body);
    body.connect(master);
    master.connect(context.destination);

    const vibrato = context.createOscillator();
    const vibratoDepth = context.createGain();
    vibrato.type = 'sine';
    vibrato.frequency.setValueAtTime(5.2, when);
    vibrato.frequency.linearRampToValueAtTime(6.4, releaseStart);
    vibratoDepth.gain.setValueAtTime(0, when);
    vibratoDepth.gain.linearRampToValueAtTime(7, when + attack + decay);
    vibrato.connect(vibratoDepth);
    vibrato.start(when);
    vibrato.stop(end + 0.02);

    const partials = [
      { type: 'sawtooth', detune: -4, gain: 0.62 },
      { type: 'sawtooth', detune: 5, gain: 0.5 },
      { type: 'triangle', detune: 0, gain: 0.16, octave: 2 },
      { type: 'sine', detune: 0, gain: 0.1, octave: 0.5 },
    ];

    const oscillators = partials.map(partial => {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = partial.type;
      osc.frequency.setValueAtTime(freq * (partial.octave || 1), when);
      osc.detune.setValueAtTime(partial.detune, when);
      vibratoDepth.connect(osc.detune);
      gain.gain.value = partial.gain;
      osc.connect(gain);
      gain.connect(filter);
      osc.start(when);
      osc.stop(end + 0.02);
      return osc;
    });

    const noiseLength = Math.ceil(context.sampleRate * Math.min(0.3, total));
    const noiseBuffer = context.createBuffer(1, noiseLength, context.sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseData.length; i++) {
      noiseData[i] = (Math.random() * 2 - 1) * 0.6;
    }
    const noise = context.createBufferSource();
    const noiseFilter = context.createBiquadFilter();
    const noiseGain = context.createGain();
    noise.buffer = noiseBuffer;
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 2800;
    noiseFilter.Q.value = 0.7;
    noiseGain.gain.setValueAtTime(0.0001, when);
    noiseGain.gain.linearRampToValueAtTime(peak * 0.05, when + attack * 0.5);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, when + Math.min(0.18, total));
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(filter);
    noise.start(when);
    noise.stop(when + Math.min(0.3, total) + 0.01);

    const cleanup = () => {
      try {
        vibrato.disconnect();
        vibratoDepth.disconnect();
        for (const osc of oscillators) osc.disconnect();
        filter.disconnect();
        body.disconnect();
        master.disconnect();
      } catch (_) {
        // already disconnected
      }
    };
    vibrato.onended = cleanup;
  },
};
