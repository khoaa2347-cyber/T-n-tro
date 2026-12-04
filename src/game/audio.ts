import {
  type ChapterAmbientProfile,
  getChapterAmbientProfile,
} from './ambientAudioProfiles';

class SoulsAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientLoopBuffer: AudioBuffer | null = null;
  private ambientMasterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windLfo: OscillatorNode | null = null;
  private windLfoGain: GainNode | null = null;
  private ambientTimerId: number | null = null;
  private currentChapterIndex = 0;
  private ambientContext: 'title' | 'playing' | 'paused' = 'title';
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public getCurrentAmbientChapter(): number {
    return this.currentChapterIndex;
  }

  public getCurrentAmbientProfile(): ChapterAmbientProfile {
    return getChapterAmbientProfile(this.currentChapterIndex);
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    this.updateAmbientLevels();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
      this.startAmbientSoundscape();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setAmbientContext(context: 'title' | 'playing' | 'paused'): void {
    this.ambientContext = context;
    this.updateAmbientLevels();
  }

  public pauseAmbient(paused: boolean): void {
    this.setAmbientContext(paused ? 'paused' : 'playing');
  }

  public setAmbientChapter(chapterIndex: number): ChapterAmbientProfile {
    const profile = getChapterAmbientProfile(chapterIndex);
    const changed = this.currentChapterIndex !== profile.chapterIndex;
    this.currentChapterIndex = profile.chapterIndex;

    if (this.ctx && this.droneFilter && this.windFilter && this.windLfo && this.windLfoGain) {
      const now = this.ctx.currentTime;
      this.droneFilter.frequency.setTargetAtTime(profile.droneFilterHz, now, 0.35);
      this.droneOscs.forEach((osc, idx) => {
        osc.type = profile.droneWave;
        const targetFreq = profile.droneFreqs[idx] ?? profile.droneFreqs[0];
        osc.frequency.setTargetAtTime(targetFreq, now, 0.4);
      });

      this.windFilter.frequency.setTargetAtTime(profile.windBaseHz, now, 0.35);
      this.windFilter.Q.setTargetAtTime(profile.windQ, now, 0.35);
      this.windLfo.frequency.setTargetAtTime(profile.lfoRateHz, now, 0.35);
      this.windLfoGain.gain.setTargetAtTime(profile.windSweepHz, now, 0.35);

      this.updateAmbientLevels();
      if (changed) {
        this.restartAmbientLayerTimer();
        // Trigger a subtle immediate environmental cue when switching chapters
        this.triggerChapterAmbientEvent(profile);
      }
    }

    return profile;
  }

  public stopAmbient(): void {
    if (this.ambientTimerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.ambientTimerId);
      this.ambientTimerId = null;
    }
    if (this.ambientMasterGain && this.ctx) {
      this.ambientMasterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  private updateAmbientLevels(): void {
    if (!this.ctx || !this.ambientMasterGain || !this.droneGain || !this.windGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const profile = getChapterAmbientProfile(this.currentChapterIndex);
    const contextMult =
      this.muted || this.ambientContext === 'paused'
        ? 0
        : this.ambientContext === 'title'
          ? 0.65
          : 1.0;

    this.ambientMasterGain.gain.setTargetAtTime(contextMult, now, 0.18);
    this.droneGain.gain.setTargetAtTime(profile.droneGain, now, 0.3);
    this.windGain.gain.setTargetAtTime(profile.windGain, now, 0.3);
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;

    // 3-second seamless pink-tinted loop buffer for continuous wind & environmental wash
    const loopLen = Math.floor(this.ctx.sampleRate * 3.0);
    const loopBuf = this.ctx.createBuffer(1, loopLen, this.ctx.sampleRate);
    const loopData = loopBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < loopLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      loopData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 1.4));
    }
    // Crossfade last 250ms with first 250ms for click-free seamless looping
    const fadeSamples = Math.min(Math.floor(this.ctx.sampleRate * 0.25), Math.floor(loopLen / 4));
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      const tailIdx = loopLen - fadeSamples + i;
      const blended = loopData[tailIdx] * (1 - t) + loopData[i] * t;
      loopData[i] = blended;
      loopData[tailIdx] = blended;
    }
    this.ambientLoopBuffer = loopBuf;
  }

  private startAmbientSoundscape(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const profile = getChapterAmbientProfile(this.currentChapterIndex);

    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0, now);
    master.connect(this.ctx.destination);
    this.ambientMasterGain = master;

    // 1. Dark chapter harmonic drone
    const droneGain = this.ctx.createGain();
    droneGain.gain.setValueAtTime(profile.droneGain, now);
    droneGain.connect(master);
    this.droneGain = droneGain;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(profile.droneFilterHz, now);
    filter.connect(droneGain);
    this.droneFilter = filter;

    this.droneOscs = [];
    for (const f of profile.droneFreqs) {
      const osc = this.ctx.createOscillator();
      osc.type = profile.droneWave;
      osc.frequency.setValueAtTime(f, now);
      const subGain = this.ctx.createGain();
      subGain.gain.setValueAtTime(0.4, now);
      osc.connect(subGain);
      subGain.connect(filter);
      osc.start(now);
      this.droneOscs.push(osc);
    }

    // 2. Continuous wind & environmental wash modulated by slow LFO
    const windGain = this.ctx.createGain();
    windGain.gain.setValueAtTime(profile.windGain, now);
    windGain.connect(master);
    this.windGain = windGain;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(profile.windBaseHz, now);
    windFilter.Q.setValueAtTime(profile.windQ, now);
    windFilter.connect(windGain);
    this.windFilter = windFilter;

    const windLfo = this.ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.setValueAtTime(profile.lfoRateHz, now);
    const windLfoGain = this.ctx.createGain();
    windLfoGain.gain.setValueAtTime(profile.windSweepHz, now);
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start(now);
    this.windLfo = windLfo;
    this.windLfoGain = windLfoGain;

    if (this.ambientLoopBuffer) {
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.ambientLoopBuffer;
      windSrc.loop = true;
      windSrc.connect(windFilter);
      windSrc.start(now);
    }

    this.updateAmbientLevels();
    this.restartAmbientLayerTimer();
  }

  private restartAmbientLayerTimer(): void {
    if (typeof window === 'undefined') return;
    if (this.ambientTimerId !== null) {
      window.clearInterval(this.ambientTimerId);
      this.ambientTimerId = null;
    }
    const profile = getChapterAmbientProfile(this.currentChapterIndex);
    this.ambientTimerId = window.setInterval(() => {
      if (this.muted || this.ambientContext === 'paused') return;
      this.triggerChapterAmbientEvent(getChapterAmbientProfile(this.currentChapterIndex));
    }, profile.secondaryIntervalMs);
  }

  private triggerChapterAmbientEvent(profile: ChapterAmbientProfile): void {
    if (
      this.muted ||
      this.ambientContext === 'paused' ||
      !this.ctx ||
      !this.ambientMasterGain ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    if (profile.whisperEnabled) {
      this.playWhisperBreath(profile.id === 'cathedral' ? 1.0 : 0.65);
    }

    switch (profile.secondaryLayer) {
      case 'whispers':
        // Cathedral echoes already covered by whisper breath + subtle stone draft swell
        break;
      case 'ice_chime':
        this.playAmbientIceChime();
        break;
      case 'ember_crackle':
        this.playAmbientEmberCrackle();
        break;
      case 'canopy_rustle':
        this.playAmbientCanopyRustle();
        break;
      case 'bog_bubbles':
        this.playAmbientBogBubbles();
        break;
      case 'shrine_bell':
        this.playAmbientShrineBell();
        break;
    }
  }

  private playWhisperBreath(intensity = 1.0): void {
    if (!this.ctx || !this.ambientMasterGain || !this.ambientLoopBuffer) return;
    const now = this.ctx.currentTime;
    const duration = 1.5 + Math.random() * 0.9;

    const src = this.ctx.createBufferSource();
    src.buffer = this.ambientLoopBuffer;
    src.loop = true;

    // Dual vowel-like formant filters create eerie ghostly whispers in the cathedral
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.setValueAtTime(8.5, now);
    const startHz = this.pitchJitter(520, 0.22);
    f1.frequency.setValueAtTime(startHz, now);
    f1.frequency.exponentialRampToValueAtTime(startHz * (0.72 + Math.random() * 0.45), now + duration);

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.setValueAtTime(10.0, now);
    const highHz = this.pitchJitter(1420, 0.2);
    f2.frequency.setValueAtTime(highHz, now);
    f2.frequency.exponentialRampToValueAtTime(highHz * 0.82, now + duration);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0005, now);
    env.gain.linearRampToValueAtTime(0.055 * intensity, now + duration * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    src.connect(f1);
    src.connect(f2);
    f1.connect(env);
    f2.connect(env);
    env.connect(this.ambientMasterGain);

    src.start(now, Math.random() * 1.2);
    src.stop(now + duration + 0.05);
  }

  private playAmbientIceChime(): void {
    if (!this.ctx || !this.ambientMasterGain) return;
    const now = this.ctx.currentTime;
    const notes = [1567.98, 2093.0, 2637.02];
    const picked = notes[Math.floor(Math.random() * notes.length)];
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.pitchJitter(picked, 0.04), now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.024, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 1.35);
    osc.connect(g);
    g.connect(this.ambientMasterGain);
    osc.start(now);
    osc.stop(now + 1.4);
  }

  private playAmbientEmberCrackle(): void {
    if (!this.ctx || !this.ambientMasterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const bursts = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < bursts; i++) {
      const t = now + i * (0.09 + Math.random() * 0.18);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(this.pitchJitter(2600, 0.3), t);
      hp.Q.setValueAtTime(3.2, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.042, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.075);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.ambientMasterGain);
      src.start(t);
      src.stop(t + 0.09);
    }
  }

  private playAmbientCanopyRustle(): void {
    if (!this.ctx || !this.ambientMasterGain || !this.ambientLoopBuffer) return;
    const now = this.ctx.currentTime;
    const dur = 1.1 + Math.random() * 0.6;
    const src = this.ctx.createBufferSource();
    src.buffer = this.ambientLoopBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(1.8, now);
    bp.frequency.setValueAtTime(this.pitchJitter(1150, 0.2), now);
    bp.frequency.exponentialRampToValueAtTime(760, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.036, now + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.ambientMasterGain);
    src.start(now, Math.random());
    src.stop(now + dur + 0.05);
  }

  private playAmbientBogBubbles(): void {
    if (!this.ctx || !this.ambientMasterGain) return;
    const now = this.ctx.currentTime;
    const count = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.16;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const base = this.pitchJitter(170, 0.22);
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 2.4, t + 0.11);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.032, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0006, t + 0.13);
      osc.connect(g);
      g.connect(this.ambientMasterGain);
      osc.start(t);
      osc.stop(t + 0.14);
    }
  }

  private playAmbientShrineBell(): void {
    if (!this.ctx || !this.ambientMasterGain) return;
    const now = this.ctx.currentTime;
    const partials = [415.3, 622.25, 1046.5];
    partials.forEach((f, idx) => {
      if (!this.ctx || !this.ambientMasterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.pitchJitter(f, 0.015), now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0004, now);
      g.gain.linearRampToValueAtTime(0.022 / (idx + 1), now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0003, now + (2.3 - idx * 0.4));
      osc.connect(g);
      g.connect(this.ambientMasterGain);
      osc.start(now);
      osc.stop(now + 2.4);
    });
  }

  private pitchJitter(base: number, pct = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  public playSwing(heavy = false): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(heavy ? 1.8 : 2.6, now);
    filter.frequency.setValueAtTime(this.pitchJitter(heavy ? 480 : 880), now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 160 : 280, now + (heavy ? 0.28 : 0.16));

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(heavy ? 0.24 : 0.15, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.30 : 0.17));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + (heavy ? 0.32 : 0.19));
  }

  public playHit(heavy = false, crit = false): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Low impact punch
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.pitchJitter(crit ? 190 : heavy ? 140 : 175), now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (crit ? 0.22 : 0.14));

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(crit ? 0.36 : heavy ? 0.28 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (crit ? 0.24 : 0.15));

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    // Metallic bite
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1600, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(crit ? 0.22 : 0.12, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(this.ctx.destination);
      n.start(now);
      n.stop(now + 0.09);
    }
  }

  public playParry(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Iconic Souls-like metallic bell + low sub resonance
    const partials = [740, 1185, 1920, 2680];
    partials.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(this.pitchJitter(freq, 0.02), now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (0.65 - idx * 0.1));
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.68);
    });
    this.playHit(true, true);
  }

  public playBlock(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(this.pitchJitter(240), now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.12);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playRoll(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.25);
  }

  public playJump(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.pitchJitter(150), now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playTelegraph(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playSlam(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.4, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  public playHeal(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25];
    notes.forEach((f, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.06);
      g.gain.linearRampToValueAtTime(0.11, now + i * 0.06 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.45);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.48);
    });
  }

  public playPlayerHurt(): void {
    if (this.muted || !this.ctx) return;
    this.playHit(true, false);
  }

  public playVictory(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const chord = [293.66, 369.99, 440.0, 587.33];
    chord.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + idx * 0.08);
      g.gain.linearRampToValueAtTime(0.12, now + idx * 0.08 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + 1.85);
    });
  }

  public playDefeat(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = [146.83, 110.0, 73.42];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + idx * 0.14);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, now + idx * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + 1.65);
    });
  }

  public playIceCrack(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = [1480, 2140, 2890];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.pitchJitter(f, 0.06), now + idx * 0.045);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, now + idx * 0.045 + 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14 / (idx + 1), now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.11);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.12);
    });
  }

  public playIceShatter(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const chimes = [1760, 2340, 3120, 4180];
    chimes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.pitchJitter(f, 0.08), now + idx * 0.025);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16 / (idx * 0.6 + 1), now + idx * 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.025 + 0.42);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + idx * 0.025);
      osc.stop(now + idx * 0.025 + 0.44);
    });
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2200, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.28, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(this.ctx.destination);
      n.start(now);
      n.stop(now + 0.38);
    }
    this.playSlam();
  }

  public playBossRoar(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const growlFreqs = [92, 64, 138];
    growlFreqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 1 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.18, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.56, now + 1.15);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(2.2, now);
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(140, now + 1.1);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(idx === 1 ? 0.24 : 0.16, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.28);
    });
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(360, now);
      lp.Q.setValueAtTime(1.4, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.2, now + 0.1);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.18);
      n.connect(lp);
      lp.connect(ng);
      ng.connect(this.ctx.destination);
      n.start(now);
      n.stop(now + 1.22);
    }
  }
}

export const soulsAudio = new SoulsAudio();
