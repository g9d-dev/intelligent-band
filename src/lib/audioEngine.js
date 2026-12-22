import { findInstrumentPreset } from './instruments';

const SCHEDULE_AHEAD = 0.6;
const SCHEDULE_AHEAD_HIDDEN = 3;
const SCHEDULER_INTERVAL = 100;
const SCHEDULER_HIDDEN_INTERVAL = 500;
const UI_INTERVAL = 32;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const volOf = note => (Number.isFinite(note?.volume) ? note.volume : 100);

export default class AudioEngine {
  constructor(getProject, { onPlayingChange = () => {}, onBeat = () => {} } = {}) {
    this.getProject = getProject;
    this.onPlayingChange = onPlayingChange;
    this.onBeat = onBeat;

    this.ctx = null;
    this.playing = false;
    this.playheadBeat = 0;
    this.playStartCtxTime = 0;
    this.playStartBeat = 0;
    this.playSpb = 0.5;
    this.playEvents = [];
    this.nextEventIdx = 0;
    this.scheduledNodes = [];
    this.customStops = new Set();
    this.schedulerTimer = null;
    this.uiRaf = null;
    this.lastUiAt = 0;
    this.noiseBuffer = null;

    this.schedulerTick = this.schedulerTick.bind(this);
    this.uiTick = this.uiTick.bind(this);
    this.handleVisibility = this.handleVisibility.bind(this);

    document.addEventListener('visibilitychange', this.handleVisibility);
    window.addEventListener('focus', this.handleVisibility);
  }

  dispose() {
    this.stop();
    document.removeEventListener('visibilitychange', this.handleVisibility);
    window.removeEventListener('focus', this.handleVisibility);
  }

  ensureAudio() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
    }
    return this.ctx;
  }

  totalBeats() {
    const project = this.getProject();
    return project.bars * project.beatsPerBar;
  }

  currentBeat() {
    if (!this.playing || !this.ctx) return this.playheadBeat;
    return this.playStartBeat + (this.ctx.currentTime - this.playStartCtxTime) / this.playSpb;
  }

  getNoiseBuffer(ctx) {
    if (!this.noiseBuffer || this.noiseBuffer.sampleRate !== ctx.sampleRate) {
      const length = Math.floor(ctx.sampleRate);
      this.noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuffer;
  }

  instrumentOf(instId) {
    return this.getProject().tracks.find(track => track.id === instId) || null;
  }

  scheduleNote(ctx, instId, pitch, when, durSec, volume) {
    const vol = clamp(volume == null ? 100 : volume, 0, 100) / 100;
    const peak = Math.max(0.0002, 0.13 * vol);
    const freq = 440 * Math.pow(2, (pitch - 69) / 12);
    const inst = this.instrumentOf(instId);
    const synth = inst?.synth || 'lead';
    const sources = [];
    const gains = [];

    const preset = inst ? findInstrumentPreset(inst.type) || findInstrumentPreset(inst.name) : null;
    const customPlay = typeof inst?.play === 'function'
      ? inst.play
      : (typeof preset?.play === 'function' ? preset.play : null);
    if (customPlay) {
      try {
        const result = customPlay({
          context: ctx,
          when,
          duration: durSec,
          pitch,
          frequency: freq,
          volume: clamp(volume == null ? 100 : volume, 0, 100),
          amplitude: peak,
          track: inst,
        });
        const stopper = typeof result === 'function'
          ? result
          : (typeof result?.stop === 'function' ? result.stop.bind(result) : null);
        if (stopper) {
          let active = true;
          const rec = {
            stop: () => {
              if (!active) return;
              active = false;
              try {
                stopper();
              } catch (error) {
                console.error('自定义乐器停止失败', error);
              }
              this.customStops.delete(rec);
            },
          };
          this.customStops.add(rec);
          const lifeMs = Math.max(0, (when - ctx.currentTime) + durSec + 2) * 1000;
          setTimeout(() => rec.stop(), lifeMs);
        }
      } catch (error) {
        console.error('自定义乐器播放失败', error);
      }
      return;
    }

    if (synth === 'drum') {
      if (pitch <= 36) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, when);
        osc.frequency.exponentialRampToValueAtTime(45, when + 0.08);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(peak * 1.3, when + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.18);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(when);
        osc.stop(when + 0.22);
        sources.push(osc);
        gains.push(g);
      } else if (pitch === 38) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = 200;
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(peak * 0.4, when + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.1);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(when);
        osc.stop(when + 0.12);
        sources.push(osc);
        gains.push(g);

        const noise = ctx.createBufferSource();
        noise.buffer = this.getNoiseBuffer(ctx);
        const ng = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1200;
        filter.Q.value = 0.6;
        ng.gain.setValueAtTime(0.0001, when);
        ng.gain.exponentialRampToValueAtTime(peak * 0.8, when + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.0001, when + 0.1);
        noise.connect(filter);
        filter.connect(ng);
        ng.connect(ctx.destination);
        noise.start(when);
        noise.stop(when + 0.15);
        sources.push(noise);
        gains.push(ng);
      } else {
        const noise = ctx.createBufferSource();
        noise.buffer = this.getNoiseBuffer(ctx);
        const ng = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 7000;
        ng.gain.setValueAtTime(0.0001, when);
        ng.gain.exponentialRampToValueAtTime(peak * 0.45, when + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
        noise.connect(filter);
        filter.connect(ng);
        ng.connect(ctx.destination);
        noise.start(when);
        noise.stop(when + 0.09);
        sources.push(noise);
        gains.push(ng);
      }
    } else if (synth === 'piano') {
      const harmonics = [
        { ratio: 1, type: 'triangle', gain: 0.55 },
        { ratio: 2, type: 'sine', gain: 0.28 },
        { ratio: 3, type: 'sine', gain: 0.18 },
        { ratio: 4, type: 'sine', gain: 0.12 },
        { ratio: 5, type: 'sine', gain: 0.07 },
        { ratio: 6, type: 'sine', gain: 0.05 },
      ];
      const attack = 0.004;
      const floor = 0.0002;
      const playDur = Math.max(0.07, durSec);
      const release = Math.min(0.12, playDur * 0.8);
      const end = when + playDur;
      const decay1 = Math.min(when + attack + 0.08, end - 0.005);
      const decay2 = Math.min(when + attack + 0.28, end - 0.002);

      for (const h of harmonics) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = h.type;
        osc.frequency.value = freq * h.ratio;
        const hPeak = Math.max(floor * 2, peak * h.gain);
        const d1Val = Math.max(floor, hPeak * 0.45);
        const d2Val = Math.max(floor, hPeak * 0.18);
        g.gain.setValueAtTime(floor, when);
        g.gain.exponentialRampToValueAtTime(hPeak, when + attack);
        if (decay1 > when + attack) g.gain.exponentialRampToValueAtTime(d1Val, decay1);
        if (decay2 > decay1) g.gain.exponentialRampToValueAtTime(d2Val, decay2);
        g.gain.exponentialRampToValueAtTime(floor, end + release);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(when);
        osc.stop(end + release + 0.05);
        sources.push(osc);
        gains.push(g);
      }
    } else if (synth === 'flute') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const attack = 0.05;
      const preEnd = 0.12;
      const release = 0.15;
      const sustainStart = when + attack;
      const sustainEnd = when + Math.max(attack, durSec - preEnd);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, sustainStart);
      g.gain.setValueAtTime(peak, sustainEnd);
      g.gain.exponentialRampToValueAtTime(0.0001, when + durSec + release);

      const delay1 = ctx.createDelay(1);
      delay1.delayTime.value = 0.2;
      const echo1 = ctx.createGain();
      echo1.gain.value = 0.22;
      const delay2 = ctx.createDelay(1);
      delay2.delayTime.value = 0.3;
      const echo2 = ctx.createGain();
      echo2.gain.value = 0.1;
      osc.connect(g);
      g.connect(ctx.destination);
      g.connect(delay1);
      delay1.connect(echo1);
      echo1.connect(ctx.destination);
      echo1.connect(delay2);
      delay2.connect(echo2);
      echo2.connect(ctx.destination);
      osc.start(when);
      osc.stop(when + durSec + release + 1);
      sources.push(osc);
      gains.push(g, echo1, echo2);
    } else if (synth === 'pad') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const attack = 0.1;
      const release = 0.3;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak * 0.8, when + attack);
      g.gain.setValueAtTime(peak * 0.8, when + Math.max(attack, durSec * 0.6));
      g.gain.exponentialRampToValueAtTime(0.0001, when + durSec + release);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(when);
      osc.stop(when + durSec + release + 0.1);
      sources.push(osc);
      gains.push(g);
    } else if (synth === 'bass') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(peak, when + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.1, durSec));
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(when);
      osc.stop(when + durSec + 0.15);
      sources.push(osc);
      gains.push(g);
    } else {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(peak, when + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.09, durSec));
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(when);
      osc.stop(when + durSec + 0.15);
      sources.push(osc);
      gains.push(g);
    }

    const rec = { sources, gains };
    this.scheduledNodes.push(rec);
    const last = sources[sources.length - 1];
    if (last) {
      last.onended = () => {
        const index = this.scheduledNodes.indexOf(rec);
        if (index >= 0) this.scheduledNodes.splice(index, 1);
      };
    }
  }

  collectPlayEvents(fromBeat) {
    const events = [];
    for (const segment of this.getProject().segments) {
      for (const note of segment.notes) {
        const noteStart = segment.start + note.start;
        const noteEnd = noteStart + note.len;
        if (noteEnd <= fromBeat) continue;
        const from = Math.max(noteStart, fromBeat);
        const dur = noteEnd - from;
        if (dur <= 0.001) continue;
        events.push({
          beat: from,
          dur,
          inst: segment.inst,
          pitch: note.pitch,
          volume: volOf(note),
        });
      }
    }
    return events.sort((a, b) => a.beat - b.beat || a.pitch - b.pitch);
  }

  stopAllScheduled() {
    for (const rec of Array.from(this.customStops)) {
      try {
        rec.stop();
      } catch (_) {
        // custom stopper may already be inactive
      }
    }
    this.customStops.clear();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const rec of this.scheduledNodes) {
      for (const gain of rec.gains) {
        try {
          gain.gain.cancelScheduledValues(now);
          gain.gain.setValueAtTime(gain.gain.value, now);
          gain.gain.linearRampToValueAtTime(0, now + 0.025);
        } catch (_) {
          // gain may already be disconnected
        }
      }
      for (const source of rec.sources) {
        try { source.stop(now + 0.03); } catch (_) { /* already stopped */ }
      }
    }
    this.scheduledNodes = [];
  }

  stopScheduler() {
    if (this.schedulerTimer != null) {
      clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  kickScheduler() {
    this.stopScheduler();
    this.schedulerTick();
  }

  stopUiLoop() {
    if (this.uiRaf != null) {
      cancelAnimationFrame(this.uiRaf);
      this.uiRaf = null;
    }
  }

  startUiLoop() {
    this.stopUiLoop();
    if (!document.hidden) {
      this.lastUiAt = 0;
      this.uiRaf = requestAnimationFrame(this.uiTick);
    }
  }

  scheduleUpcoming() {
    if (!this.playing || !this.ctx) return;
    const now = this.ctx.currentTime;
    const horizon = now + (document.hidden ? SCHEDULE_AHEAD_HIDDEN : SCHEDULE_AHEAD);
    while (this.nextEventIdx < this.playEvents.length) {
      const event = this.playEvents[this.nextEventIdx];
      const when = this.playStartCtxTime + (event.beat - this.playStartBeat) * this.playSpb;
      if (when > horizon) break;
      this.nextEventIdx++;
      const endWhen = when + event.dur * this.playSpb;
      if (endWhen <= now) continue;
      const from = Math.max(when, now + 0.005);
      this.scheduleNote(
        this.ctx,
        event.inst,
        event.pitch,
        from,
        Math.max(0.01, endWhen - from),
        event.volume,
      );
    }
  }

  schedulerTick() {
    if (!this.playing || !this.ctx) return;
    this.scheduleUpcoming();
    if (this.currentBeat() >= this.totalBeats()) {
      this.finish();
      return;
    }
    const delay = document.hidden ? SCHEDULER_HIDDEN_INTERVAL : SCHEDULER_INTERVAL;
    this.schedulerTimer = setTimeout(this.schedulerTick, delay);
  }

  uiTick(timestamp) {
    if (!this.playing || document.hidden) {
      this.uiRaf = null;
      return;
    }
    if (timestamp - this.lastUiAt >= UI_INTERVAL) {
      this.playheadBeat = this.currentBeat();
      this.onBeat(this.playheadBeat);
      this.lastUiAt = timestamp;
    }
    this.uiRaf = requestAnimationFrame(this.uiTick);
  }

  start(fromBeat = 0) {
    const ctx = this.ensureAudio();
    ctx.resume();
    this.stopAllScheduled();
    this.stopScheduler();
    this.stopUiLoop();

    const total = this.totalBeats();
    let start = clamp(Number(fromBeat) || 0, 0, total);
    if (start >= total) start = 0;

    this.playSpb = 60 / clamp(this.getProject().bpm, 40, 240);
    this.playStartCtxTime = ctx.currentTime + 0.08;
    this.playStartBeat = start;
    this.playheadBeat = start;
    this.playEvents = this.collectPlayEvents(start);
    this.nextEventIdx = 0;
    this.playing = true;
    this.onPlayingChange(true);
    this.onBeat(start);
    this.kickScheduler();
    this.startUiLoop();
  }

  pause() {
    if (!this.playing) return;
    const beat = clamp(this.currentBeat(), 0, this.totalBeats());
    this.playing = false;
    this.playheadBeat = beat;
    this.stopScheduler();
    this.stopUiLoop();
    this.stopAllScheduled();
    this.playEvents = [];
    this.nextEventIdx = 0;
    this.onPlayingChange(false);
    this.onBeat(beat);
  }

  stop() {
    if (this.playing) this.pause();
    this.playheadBeat = 0;
    this.onBeat(0);
  }

  toggle() {
    if (this.playing) this.pause();
    else this.start(this.playheadBeat);
  }

  seek(beat, resume = false) {
    const wasPlaying = this.playing || resume;
    if (wasPlaying) this.pause();
    this.playheadBeat = clamp(Number(beat) || 0, 0, this.totalBeats());
    this.onBeat(this.playheadBeat);
    if (resume) this.start(this.playheadBeat);
  }

  finish() {
    this.playing = false;
    this.stopScheduler();
    this.stopUiLoop();
    this.stopAllScheduled();
    this.playEvents = [];
    this.nextEventIdx = 0;
    this.playheadBeat = 0;
    this.onPlayingChange(false);
    this.onBeat(0);
  }

  handleVisibility() {
    if (!this.playing) return;
    this.kickScheduler();
    if (document.hidden) {
      this.stopUiLoop();
      this.playheadBeat = this.currentBeat();
      this.onBeat(this.playheadBeat);
    } else {
      this.startUiLoop();
    }
  }
}
