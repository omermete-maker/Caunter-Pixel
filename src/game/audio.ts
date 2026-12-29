import { WeaponCategoryKey, WeaponId } from '../shared/types.ts';
import { WEAPONS } from '../shared/weapons.ts';
import type { ImpactSurface } from './weaponTextures.ts';

export type AudioEnvironment = 'outdoor' | 'indoor';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private outdoorReverb: ConvolverNode | null = null;
  private indoorReverb: ConvolverNode | null = null;
  private envBus: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private currentEnv: AudioEnvironment = 'outdoor';

  public muted = false;
  public masterVolume = 0.85;
  public sfxVolume = 1.0;
  public footstepVolume = 0.85;
  public hitmarkerVolume = 1.0;

  setVolumes(v: {
    muted: boolean;
    master: number;
    sfx: number;
    footstep: number;
    hitmarker: number;
  }): void {
    this.muted = v.muted;
    this.masterVolume = Math.max(0, Math.min(1, v.master));
    this.sfxVolume = Math.max(0, Math.min(1, v.sfx));
    this.footstepVolume = Math.max(0, Math.min(1, v.footstep));
    this.hitmarkerVolume = Math.max(0, Math.min(1, v.hitmarker));
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
      this.initReverbBus(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private initReverbBus(ctx: AudioContext): void {
    try {
      this.envBus = ctx.createGain();
      this.dryGain = ctx.createGain();
      this.wetGain = ctx.createGain();
      this.outdoorReverb = ctx.createConvolver();
      this.indoorReverb = ctx.createConvolver();
      this.outdoorReverb.buffer = this.buildImpulseBuffer(ctx, 0.9, 2.8, 0.45);
      this.indoorReverb.buffer = this.buildImpulseBuffer(ctx, 1.45, 2.1, 0.85);

      this.dryGain.gain.value = 0.92;
      this.wetGain.gain.value = 0.16;

      this.envBus.connect(this.dryGain);
      this.dryGain.connect(ctx.destination);
      this.envBus.connect(this.outdoorReverb);
      this.outdoorReverb.connect(this.wetGain);
      this.wetGain.connect(ctx.destination);
    } catch {
      this.envBus = null;
      this.outdoorReverb = null;
      this.indoorReverb = null;
      this.wetGain = null;
      this.dryGain = null;
    }
  }

  private buildImpulseBuffer(
    ctx: AudioContext,
    durationSec: number,
    decay: number,
    density: number
  ): AudioBuffer {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * durationSec);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay);
        const raw = (Math.random() * 2 - 1) * env;
        lp = lp * (1 - density * 0.45) + raw * (density * 0.45);
        // Subtle early reflection spikes
        const early =
          i === Math.floor(rate * (0.018 + ch * 0.006)) ||
          i === Math.floor(rate * (0.044 + ch * 0.009)) ||
          i === Math.floor(rate * (0.079 - ch * 0.005))
            ? 0.45 * env
            : 0;
        data[i] = Math.max(-1, Math.min(1, lp * 0.8 + early));
      }
    }
    return buf;
  }

  setEnvironment(env: AudioEnvironment): void {
    if (this.currentEnv === env || !this.ctx || !this.envBus || !this.wetGain || !this.outdoorReverb || !this.indoorReverb) {
      this.currentEnv = env;
      return;
    }
    this.currentEnv = env;
    try {
      this.envBus.disconnect(this.outdoorReverb);
    } catch {
      // ignore
    }
    try {
      this.envBus.disconnect(this.indoorReverb);
    } catch {
      // ignore
    }
    try {
      this.outdoorReverb.disconnect(this.wetGain);
    } catch {
      // ignore
    }
    try {
      this.indoorReverb.disconnect(this.wetGain);
    } catch {
      // ignore
    }
    if (env === 'indoor') {
      this.envBus.connect(this.indoorReverb);
      this.indoorReverb.connect(this.wetGain);
      this.wetGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.08);
    } else {
      this.envBus.connect(this.outdoorReverb);
      this.outdoorReverb.connect(this.wetGain);
      this.wetGain.gain.setTargetAtTime(0.14, this.ctx.currentTime, 0.08);
    }
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 1.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private routeToOutput(node: AudioNode, pan: number, useEnv: boolean): void {
    if (!this.ctx) return;
    const target: AudioNode = useEnv && this.envBus ? this.envBus : this.ctx.destination;
    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      panner.connect(target);
    } else {
      node.connect(target);
    }
  }

  playGunshot(
    weapon: WeaponId,
    volume = 1,
    pan = 0,
    suppressedOverride?: boolean,
    distance = 0
  ): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || volume <= 0.02) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const def = WEAPONS[weapon];
    const isSuppressed = suppressedOverride !== undefined ? suppressedOverride : def.soundProfile === 'suppressed';
    const profile = def.soundProfile;

    const out = ctx.createGain();
    const volScale = Math.min(1, volume) * (isSuppressed ? 0.34 : 0.44) * this.masterVolume * this.sfxVolume;
    out.gain.value = volScale;

    // Realistic distance air-absorption lowpass filter
    const distFilter = ctx.createBiquadFilter();
    distFilter.type = 'lowpass';
    const distT = Math.min(1, Math.max(0, distance / 85));
    distFilter.frequency.value = Math.max(1250, 14000 * Math.pow(1 - distT * 0.86, 1.5));
    out.connect(distFilter);
    this.routeToOutput(distFilter, pan, true);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    const ng = ctx.createGain();
    const osc = ctx.createOscillator();
    const og = ctx.createGain();

    if (isSuppressed) {
      // Layered pneumatic suppressed thwip + crisp mechanical bolt cycle
      const isBig = profile === 'sniper' || profile === 'sniper_heavy' || profile === 'shotgun' || profile === 'shotgun_auto';
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(isBig ? 1200 : 2100, now);
      filter.frequency.exponentialRampToValueAtTime(isBig ? 340 : 480, now + (isBig ? 0.14 : 0.085));
      filter.Q.value = 0.85;
      ng.gain.setValueAtTime(isBig ? 0.78 : 0.56, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (isBig ? 0.16 : 0.095));
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isBig ? 175 : 235, now);
      osc.frequency.exponentialRampToValueAtTime(isBig ? 54 : 78, now + (isBig ? 0.08 : 0.05));
      og.gain.setValueAtTime(isBig ? 0.58 : 0.44, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + (isBig ? 0.09 : 0.055));
      noise.start(now);
      noise.stop(now + 0.18);
      osc.start(now);
      osc.stop(now + 0.1);
      // Mechanical bolt snap for first-person clarity
      if (volume > 0.65) {
        this.scheduleClick(now + 0.032, 1750, 0.045 * volume);
        if (def.boltAction) {
          this.playBoltAction(0.42, volume);
        }
      }
    } else if (profile === 'ak' || profile === 'rifle_heavy' || profile === 'lmg') {
      const heavy = profile === 'rifle_heavy';
      const lmg = profile === 'lmg';
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(heavy ? 880 : lmg ? 1020 : 1180, now);
      filter.Q.value = heavy ? 0.62 : 0.8;
      ng.gain.setValueAtTime(heavy ? 1.2 : lmg ? 1.1 : 1.05, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.24 : lmg ? 0.2 : 0.17));
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(heavy ? 132 : lmg ? 148 : 168, now);
      osc.frequency.exponentialRampToValueAtTime(heavy ? 34 : 46, now + (heavy ? 0.13 : 0.095));
      og.gain.setValueAtTime(heavy ? 1.1 : 0.92, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.14 : 0.11));
      noise.start(now);
      noise.stop(now + 0.26);
      osc.start(now);
      osc.stop(now + 0.15);
      // High transient supersonic crack
      this.scheduleNoiseBurst(now, 3200, 0.025, 0.55 * volScale, 'highpass', pan);
      if (lmg && volume > 0.6) this.scheduleClick(now + 0.025, 2100, 0.03 * volume);
    } else if (profile === 'rifle_fast' || profile === 'suppressed') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1480, now);
      filter.Q.value = 0.9;
      ng.gain.setValueAtTime(0.92, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(198, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.07);
      og.gain.setValueAtTime(0.76, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      noise.start(now);
      noise.stop(now + 0.14);
      osc.start(now);
      osc.stop(now + 0.085);
      this.scheduleNoiseBurst(now, 3800, 0.02, 0.42 * volScale, 'highpass', pan);
    } else if (profile === 'sniper' || profile === 'sniper_heavy') {
      const heavy = profile === 'sniper_heavy';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(heavy ? 3600 : 3000, now);
      filter.frequency.exponentialRampToValueAtTime(heavy ? 110 : 170, now + (heavy ? 0.88 : 0.56));
      ng.gain.setValueAtTime(heavy ? 1.65 : 1.4, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.95 : 0.64));
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(heavy ? 92 : 122, now);
      osc.frequency.exponentialRampToValueAtTime(heavy ? 22 : 28, now + (heavy ? 0.45 : 0.3));
      og.gain.setValueAtTime(heavy ? 1.32 : 1.12, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.48 : 0.32));
      noise.start(now);
      noise.stop(now + (heavy ? 0.98 : 0.66));
      osc.start(now);
      osc.stop(now + (heavy ? 0.5 : 0.34));
      this.scheduleNoiseBurst(now, 2600, 0.045, 0.72 * volScale, 'highpass', pan);
      if (volume > 0.5 && def.boltAction) {
        this.playBoltAction(0.42, volume);
      }
    } else if (profile === 'dmr') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2550, now);
      filter.frequency.exponentialRampToValueAtTime(260, now + 0.25);
      ng.gain.setValueAtTime(1.16, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(148, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.14);
      og.gain.setValueAtTime(0.88, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      noise.start(now);
      noise.stop(now + 0.29);
      osc.start(now);
      osc.stop(now + 0.17);
      this.scheduleNoiseBurst(now, 3100, 0.028, 0.5 * volScale, 'highpass', pan);
    } else if (profile === 'shotgun' || profile === 'shotgun_auto') {
      const auto = profile === 'shotgun_auto';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(auto ? 2000 : 2300, now);
      filter.frequency.exponentialRampToValueAtTime(150, now + (auto ? 0.24 : 0.36));
      ng.gain.setValueAtTime(auto ? 1.18 : 1.48, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (auto ? 0.26 : 0.38));
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(auto ? 116 : 98, now);
      osc.frequency.exponentialRampToValueAtTime(26, now + 0.17);
      og.gain.setValueAtTime(auto ? 0.98 : 1.24, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      noise.start(now);
      noise.stop(now + 0.4);
      osc.start(now);
      osc.stop(now + 0.21);
      if (volume > 0.5 && !auto) {
        // Pump-action chik-chak
        this.scheduleClick(now + 0.28, 560, 0.11 * volume);
        this.scheduleNoiseBurst(now + 0.29, 1450, 0.06, 0.09 * volume * this.masterVolume * this.sfxVolume, 'bandpass', pan);
        this.scheduleClick(now + 0.43, 860, 0.12 * volume);
      }
    } else if (profile === 'smg' || profile === 'smg_fast') {
      const fast = profile === 'smg_fast';
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(fast ? 1900 : 1640, now);
      filter.Q.value = 1.1;
      ng.gain.setValueAtTime(fast ? 0.68 : 0.76, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (fast ? 0.065 : 0.08));
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(fast ? 315 : 265, now);
      osc.frequency.exponentialRampToValueAtTime(fast ? 112 : 92, now + 0.045);
      og.gain.setValueAtTime(0.56, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
      noise.start(now);
      noise.stop(now + 0.095);
      osc.start(now);
      osc.stop(now + 0.058);
    } else if (profile === 'magnum') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, now);
      filter.frequency.exponentialRampToValueAtTime(230, now + 0.3);
      ng.gain.setValueAtTime(1.28, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(152, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.17);
      og.gain.setValueAtTime(1.06, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      noise.start(now);
      noise.stop(now + 0.34);
      osc.start(now);
      osc.stop(now + 0.2);
      this.scheduleNoiseBurst(now, 2900, 0.032, 0.52 * volScale, 'highpass', pan);
    } else {
      // Tactical pistol
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1950, now);
      filter.Q.value = 1.0;
      ng.gain.setValueAtTime(0.84, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.115);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(215, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.062);
      og.gain.setValueAtTime(0.62, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
      noise.start(now);
      noise.stop(now + 0.13);
      osc.start(now);
      osc.stop(now + 0.074);
    }

    noise.connect(filter);
    filter.connect(ng);
    ng.connect(out);
    osc.connect(og);
    og.connect(out);

    // Extra crisp distant slapback tail for big unsuppressed shots
    if (!isSuppressed && volume > 0.55) {
      const isBig = profile === 'sniper' || profile === 'sniper_heavy' || profile === 'shotgun' || profile === 'magnum';
      const tail = ctx.createBufferSource();
      tail.buffer = this.noiseBuffer;
      const tFilter = ctx.createBiquadFilter();
      tFilter.type = 'lowpass';
      tFilter.frequency.setValueAtTime(this.currentEnv === 'indoor' ? 1450 : isBig ? 1150 : 820, now + 0.08);
      const tg = ctx.createGain();
      const envBoost = this.currentEnv === 'indoor' ? 1.35 : 1.0;
      const tailPeak = (profile === 'sniper_heavy' ? 0.3 : isBig ? 0.22 : 0.11) * volume * envBoost;
      tg.gain.setValueAtTime(0.0001, now + 0.07);
      tg.gain.linearRampToValueAtTime(tailPeak, now + 0.11);
      tg.gain.exponentialRampToValueAtTime(0.001, now + (profile === 'sniper_heavy' ? 1.15 : isBig ? 0.85 : 0.42));
      tail.connect(tFilter);
      tFilter.connect(tg);
      tg.connect(out);
      tail.start(now + 0.07);
      tail.stop(now + (profile === 'sniper_heavy' ? 1.18 : isBig ? 0.9 : 0.44));
    }
  }

  private scheduleNoiseBurst(
    startTime: number,
    freq: number,
    dur: number,
    vol: number,
    type: BiquadFilterType,
    pan = 0
  ): void {
    if (!this.ctx || !this.noiseBuffer || this.muted || vol <= 0.001) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.value = type === 'bandpass' ? 1.4 : 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, vol), startTime);
    g.gain.exponentialRampToValueAtTime(0.0008, startTime + dur);
    src.connect(filter);
    filter.connect(g);
    this.routeToOutput(g, pan, false);
    src.start(startTime);
    src.stop(startTime + dur + 0.015);
  }

  private scheduleClick(time: number, freq: number, vol: number): void {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.42, time + 0.032);
    g.gain.setValueAtTime(Math.max(0.0001, vol * this.masterVolume * this.sfxVolume), time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.038);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + 0.042);
  }

  playBoltAction(delaySec = 0, volume = 1): void {
    if (this.muted || !this.ctx) return;
    const base = this.ctx.currentTime + delaySec;
    const s = this.masterVolume * this.sfxVolume * volume;
    this.scheduleClick(base, 1450, 0.08 * volume);
    this.scheduleNoiseBurst(base + 0.02, 1650, 0.075, 0.07 * s, 'bandpass');
    this.scheduleClick(base + 0.16, 1080, 0.095 * volume);
    this.scheduleClick(base + 0.24, 1520, 0.085 * volume);
  }

  playInspect(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const s = this.masterVolume * this.sfxVolume;
    // Cloth rustle + safety click + subtle bolt peek
    this.scheduleNoiseBurst(now + 0.05, 920, 0.16, 0.06 * s, 'bandpass');
    this.scheduleClick(now + 0.32, 1380, 0.045);
    this.scheduleNoiseBurst(now + 0.72, 1420, 0.12, 0.055 * s, 'bandpass');
    this.scheduleClick(now + 1.05, 1120, 0.05);
    this.scheduleNoiseBurst(now + 1.5, 760, 0.14, 0.05 * s, 'bandpass');
  }

  playSurfaceImpact(surface: ImpactSurface, volume = 0.7, pan = 0): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || volume <= 0.03) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, volume) * this.masterVolume * this.sfxVolume;
    if (s <= 0.008) return;

    if (surface === 'metal') {
      // Crisp metallic ping ricochet
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 1950 + Math.random() * 850;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, now + 0.14);
      g.gain.setValueAtTime(0.08 * s, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
      osc.connect(g);
      this.routeToOutput(g, pan, false);
      osc.start(now);
      osc.stop(now + 0.18);
      this.scheduleNoiseBurst(now, 3200, 0.04, 0.09 * s, 'highpass', pan);
    } else if (surface === 'glass') {
      // High crystalline shatter tinkle
      for (let i = 0; i < 3; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const t = now + i * 0.018;
        const f = 3200 + Math.random() * 2400;
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.75, t + 0.09);
        g.gain.setValueAtTime(0.055 * s, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.11);
        osc.connect(g);
        this.routeToOutput(g, pan, false);
        osc.start(t);
        osc.stop(t + 0.12);
      }
      this.scheduleNoiseBurst(now, 4800, 0.09, 0.11 * s, 'highpass', pan);
    } else if (surface === 'wood') {
      // Warm hollow splinter thud
      this.scheduleNoiseBurst(now, 680, 0.075, 0.12 * s, 'bandpass', pan);
      this.scheduleClick(now, 420 + Math.random() * 110, 0.065 * volume);
    } else {
      // Concrete grit chip
      this.scheduleNoiseBurst(now, 1450, 0.065, 0.1 * s, 'bandpass', pan);
      this.scheduleClick(now, 740 + Math.random() * 180, 0.045 * volume);
    }
  }

  playHitmarker(headshot: boolean, killed: boolean): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = headshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(headshot ? 1950 : 1050, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 2600 : 620, now + 0.055);
    const hmScale = this.masterVolume * this.hitmarkerVolume;
    if (hmScale <= 0.005) return;
    g.gain.setValueAtTime(Math.max(0.0001, (headshot ? 0.24 : 0.16) * hmScale), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);

    if (killed) {
      const k = this.ctx.createOscillator();
      const kg = this.ctx.createGain();
      k.type = 'triangle';
      k.frequency.setValueAtTime(520, now + 0.03);
      k.frequency.exponentialRampToValueAtTime(880, now + 0.13);
      kg.gain.setValueAtTime(Math.max(0.0001, 0.18 * hmScale), now + 0.03);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      k.connect(kg);
      kg.connect(this.ctx.destination);
      k.start(now + 0.03);
      k.stop(now + 0.24);
    }
  }

  playLevelUp(): void {
    if (this.muted || !this.ctx) return;
    const scale = this.masterVolume * this.hitmarkerVolume;
    if (scale <= 0.005) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx >= 3 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime((idx === notes.length - 1 ? 0.16 : 0.12) * scale, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + (idx === notes.length - 1 ? 0.65 : 0.42));
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  playCaseTick(progress = 0): void {
    this.unlock();
    if (this.muted || !this.ctx) return;
    const scale = this.masterVolume * this.sfxVolume;
    if (scale <= 0.005) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const pitch = 920 + progress * 480;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.55, now + 0.032);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.095 * scale, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playCaseReveal(rarity: 'mil_spec' | 'restricted' | 'classified' | 'covert'): void {
    this.unlock();
    if (this.muted || !this.ctx) return;
    const scale = this.masterVolume * this.sfxVolume;
    if (scale <= 0.005) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const chords: Record<typeof rarity, number[]> = {
      mil_spec: [392.0, 523.25],
      restricted: [440.0, 554.37, 659.25],
      classified: [523.25, 659.25, 783.99, 1046.5],
      covert: [523.25, 659.25, 783.99, 987.77, 1318.5, 1567.98],
    };
    const notes = chords[rarity];
    notes.forEach((freq, idx) => {
      const t = now + idx * (rarity === 'covert' ? 0.065 : 0.055);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = rarity === 'covert' ? 'sawtooth' : idx >= notes.length - 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = rarity === 'covert' ? 2800 : 2200;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime((rarity === 'covert' ? 0.095 : 0.11) * scale, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, t + (rarity === 'covert' ? 0.85 : 0.48));
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + (rarity === 'covert' ? 0.9 : 0.52));
    });
  }

  playReload(weaponId?: WeaponId, durationMs = 1500): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = Math.max(0.6, durationMs / 1000);
    const s = this.masterVolume * this.sfxVolume;
    const category = weaponId ? WEAPONS[weaponId].categoryKey : 'rifle';

    if (category === 'shotgun') {
      // Shell clicks + heavy pump rack
      const shells = weaponId === 'm870' ? 4 : 2;
      for (let i = 0; i < shells; i++) {
        const t = now + dur * (0.14 + (i / shells) * 0.52);
        this.scheduleClick(t, 920 + i * 70, 0.085);
        this.scheduleNoiseBurst(t, 1700, 0.045, 0.06 * s, 'bandpass');
      }
      this.scheduleClick(now + dur * 0.78, 580, 0.12);
      this.scheduleClick(now + dur * 0.88, 920, 0.13);
      return;
    }

    if (category === 'lmg') {
      // Top cover open + box detach + brass belt clink + cover slam + bolt rack
      this.scheduleClick(now + dur * 0.08, 640, 0.11);
      this.scheduleNoiseBurst(now + dur * 0.15, 1100, 0.11, 0.08 * s, 'bandpass');
      this.scheduleClick(now + dur * 0.32, 480, 0.12);
      this.scheduleClick(now + dur * 0.56, 760, 0.13);
      this.scheduleClick(now + dur * 0.68, 2850, 0.06); // brass belt rattle
      this.scheduleClick(now + dur * 0.72, 2400, 0.055);
      this.scheduleClick(now + dur * 0.82, 520, 0.14); // feed cover slam
      this.scheduleClick(now + dur * 0.91, 1280, 0.12);
      return;
    }

    if (category === 'pistol') {
      this.scheduleClick(now + dur * 0.12, 1180, 0.085);
      this.scheduleNoiseBurst(now + dur * 0.18, 2200, 0.055, 0.055 * s, 'bandpass');
      this.scheduleClick(now + dur * 0.55, 860, 0.11);
      this.scheduleClick(now + dur * 0.8, 1780, 0.1);
      return;
    }

    // Rifle / SMG / Sniper: mag release -> slide out -> insert thud -> bolt/charging handle
    const pitch = category === 'smg' ? 1.25 : category === 'sniper' ? 0.78 : 1.0;
    this.scheduleClick(now + dur * 0.1, 760 * pitch, 0.1);
    this.scheduleNoiseBurst(now + dur * 0.14, 1500 * pitch, 0.09, 0.07 * s, 'bandpass');
    this.scheduleClick(now + dur * 0.56, 560 * pitch, 0.135);
    this.scheduleNoiseBurst(now + dur * 0.58, 920 * pitch, 0.065, 0.08 * s, 'bandpass');
    this.scheduleClick(now + dur * 0.82, 1180 * pitch, 0.12);
    this.scheduleClick(now + dur * 0.88, 1460 * pitch, 0.1);
  }

  playDryFire(): void {
    if (this.muted || !this.ctx) return;
    this.scheduleClick(this.ctx.currentTime, 2250, 0.095);
    this.scheduleClick(this.ctx.currentTime + 0.015, 1320, 0.04);
  }

  playFootstep(surface: 'sand' | 'concrete' | 'snow'): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = surface === 'concrete' ? 'bandpass' : 'lowpass';
    filter.frequency.value = surface === 'concrete' ? 680 : surface === 'snow' ? 920 : 420;
    const g = this.ctx.createGain();
    const stepScale = this.masterVolume * this.footstepVolume;
    if (stepScale <= 0.005) return;
    g.gain.setValueAtTime(Math.max(0.0001, (surface === 'concrete' ? 0.065 : 0.05) * stepScale), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + 0.08);
  }

  playExplosion(volume = 1): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || volume <= 0.02) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(85, now + 0.9);
    const ng = ctx.createGain();
    const exScale = volume * this.masterVolume * this.sfxVolume;
    if (exScale <= 0.005) return;
    ng.gain.setValueAtTime(Math.max(0.0001, 0.8 * exScale), now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    noise.connect(filter);
    filter.connect(ng);
    this.routeToOutput(ng, 0, true);
    noise.start(now);
    noise.stop(now + 1.05);

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    og.gain.setValueAtTime(Math.max(0.0001, 0.75 * exScale), now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(og);
    og.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  playDamageTaken(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    const dmgScale = this.masterVolume * this.sfxVolume;
    if (dmgScale <= 0.005) return;
    g.gain.setValueAtTime(Math.max(0.0001, 0.2 * dmgScale), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playSlideWhoosh(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const scale = this.masterVolume * this.footstepVolume;
    if (scale <= 0.005) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.34);
    filter.Q.value = 1.3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16 * scale, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    noise.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.4);
  }

  playKillStreak(tier: number): void {
    if (this.muted || !this.ctx) return;
    const scale = this.masterVolume * this.hitmarkerVolume;
    if (scale <= 0.005) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes =
      tier >= 4
        ? [523.25, 659.25, 783.99, 1046.5]
        : tier === 3
          ? [493.88, 659.25, 880.0]
          : tier === 2
            ? [440.0, 659.25]
            : [523.25];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14 * scale, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  playEquip(categoryKey?: WeaponCategoryKey): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const pitch = categoryKey === 'pistol' ? 1.3 : categoryKey === 'sniper' || categoryKey === 'lmg' ? 0.75 : 1.0;
    const s = this.masterVolume * this.sfxVolume;
    this.scheduleNoiseBurst(now, 880 * pitch, 0.09, 0.065 * s, 'bandpass');
    this.scheduleClick(now + 0.04, 820 * pitch, 0.08);
    this.scheduleClick(now + 0.14, 1420 * pitch, 0.095);
  }

  playGrenadeThrow(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const scale = this.masterVolume * this.sfxVolume;
    if (scale <= 0.005) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.scheduleClick(now, 2400, 0.08);
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now + 0.04);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now + 0.04);
    g.gain.linearRampToValueAtTime(0.14 * scale, now + 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    noise.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    noise.start(now + 0.04);
    noise.stop(now + 0.26);
  }

  playShellClink(): void {
    if (this.muted || !this.ctx) return;
    const scale = this.masterVolume * this.sfxVolume;
    if (scale <= 0.005) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 3600 + Math.random() * 900;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.88, now + 0.045);
    g.gain.setValueAtTime(0.018 * scale, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playHeartbeat(): void {
    if (this.muted || !this.ctx) return;
    const scale = this.masterVolume * this.sfxVolume;
    if (scale <= 0.005) return;
    const now = this.ctx.currentTime;
    for (const [offset, freq, peak] of [[0, 62, 0.16], [0.18, 50, 0.1]] as [number, number, number][]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(peak * scale, now + offset + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    }
  }
}

export const soundEngine = new SoundEngine();
