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
    const total = Math.max(0.14, duration);
    const amp = clamp(volume / 100, 0, 1);
    const peak = Math.max(0.0002, 0.052 * amp);
    const attack = Math.min(0.085, total * 0.28);
    const decay = Math.min(0.18, total * 0.35);
    const release = Math.min(0.34, Math.max(0.12, total * 0.5));
    const releaseStart = when + Math.max(attack + decay, total - release * 0.45);
    const end = releaseStart + release;
    const vibratoStart = when + Math.min(attack + 0.08, (attack + decay) * 0.85);
    const vibratoFull = when + attack + decay;

    const master = context.createGain();
    const filter = context.createBiquadFilter();
    const warmth = context.createBiquadFilter();
    const body = context.createBiquadFilter();
    const airCut = context.createBiquadFilter();

    filter.type = 'lowpass';
    filter.Q.value = 0.75;
    filter.frequency.setValueAtTime(850 + 450 * amp, when);
    filter.frequency.linearRampToValueAtTime(1450 + 650 * amp, vibratoFull);
    filter.frequency.linearRampToValueAtTime(760 + 360 * amp, end);

    warmth.type = 'lowshelf';
    warmth.frequency.value = 220;
    warmth.gain.value = 1.2;

    body.type = 'peaking';
    body.frequency.value = 300;
    body.Q.value = 1.1;
    body.gain.value = 3;

    airCut.type = 'highshelf';
    airCut.frequency.value = 4200;
    airCut.gain.value = -8;

    master.gain.setValueAtTime(0.0001, when);
    master.gain.linearRampToValueAtTime(peak * 0.92, when + attack);
    master.gain.linearRampToValueAtTime(peak * 0.78, when + attack + decay);
    master.gain.setValueAtTime(peak * 0.78, releaseStart);
    master.gain.exponentialRampToValueAtTime(0.0001, end);

    filter.connect(warmth);
    warmth.connect(body);
    body.connect(airCut);
    airCut.connect(master);
    master.connect(context.destination);

    const vibrato = context.createOscillator();
    const vibratoDepth = context.createGain();
    vibrato.type = 'sine';
    vibrato.frequency.setValueAtTime(5, when);
    vibrato.frequency.linearRampToValueAtTime(5.8, releaseStart);
    vibratoDepth.gain.setValueAtTime(0, when);
    vibratoDepth.gain.setValueAtTime(0, vibratoStart);
    vibratoDepth.gain.linearRampToValueAtTime(4.5, vibratoFull);
    vibrato.connect(vibratoDepth);
    vibrato.start(when);
    vibrato.stop(end + 0.02);

    const partials = [
      { type: 'triangle', detune: -3, gain: 0.52 },
      { type: 'triangle', detune: 4, gain: 0.42 },
      { type: 'sine', detune: 0, gain: 0.3 },
      { type: 'sawtooth', detune: -1, gain: 0.1 },
      { type: 'sine', detune: 0, gain: 0.05, octave: 2 },
    ];

    const partialGains = [];
    const oscillators = partials.map(partial => {
      const osc = context.createOscillator();
      const gain = context.createGain();
      partialGains.push(gain);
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

    const noiseLength = Math.ceil(context.sampleRate * Math.min(0.18, total));
    const noiseBuffer = context.createBuffer(1, noiseLength, context.sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseData.length; i++) {
      noiseData[i] = (Math.random() * 2 - 1) * 0.45;
    }
    const noise = context.createBufferSource();
    const noiseFilter = context.createBiquadFilter();
    const noiseGain = context.createGain();
    noise.buffer = noiseBuffer;
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 1800;
    noiseFilter.Q.value = 0.55;
    noiseGain.gain.setValueAtTime(0.0001, when);
    noiseGain.gain.linearRampToValueAtTime(peak * 0.018, when + attack * 0.6);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, when + Math.min(0.12, total));
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(filter);
    noise.start(when);
    noise.stop(when + Math.min(0.18, total) + 0.01);

    let stopped = false;
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      try {
        vibrato.disconnect();
        vibratoDepth.disconnect();
        for (const osc of oscillators) osc.disconnect();
        for (const gain of partialGains) gain.disconnect();
        noise.disconnect();
        noiseFilter.disconnect();
        noiseGain.disconnect();
        filter.disconnect();
        warmth.disconnect();
        body.disconnect();
        airCut.disconnect();
        master.disconnect();
      } catch (_) {
        // already disconnected
      }
    };

    const stop = () => {
      if (stopped) return;
      stopped = true;
      const now = context.currentTime;
      try {
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(0.0002, Number(master.gain.value) || 0.0002), now);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);
      } catch (_) {
        // gain already disconnected
      }
      const stopAt = Math.max(now + 0.015, when + 0.001);
      for (const source of [...oscillators, vibrato, noise]) {
        try {
          source.stop(stopAt);
        } catch (_) {
          // already stopped
        }
      }
      setTimeout(cleanup, 40);
    };

    vibrato.onended = () => {
      if (!stopped) cleanup();
    };
    return stop;
  },
};
