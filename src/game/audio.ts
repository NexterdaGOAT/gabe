import type { RadioStation, VehicleKind, WeaponId } from './types';

export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private hornGain: GainNode | null = null;
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private screechGain: GainNode | null = null;
  private muted = false;
  private radioStation: RadioStation = 'off';
  private radioTimer: number | null = null;
  private radioStep = 0;

  public unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.42;
    this.masterGain.connect(this.ctx.destination);

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 220;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 45;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 90;

    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.engineOsc.start();
    this.engineOsc2.start();

    this.hornGain = this.ctx.createGain();
    this.hornGain.gain.value = 0;
    const hornFilter = this.ctx.createBiquadFilter();
    hornFilter.type = 'lowpass';
    hornFilter.frequency.value = 900;
    this.hornOscA = this.ctx.createOscillator();
    this.hornOscA.type = 'sawtooth';
    this.hornOscA.frequency.value = 174.6;
    this.hornOscB = this.ctx.createOscillator();
    this.hornOscB.type = 'sawtooth';
    this.hornOscB.frequency.value = 220.0;
    this.hornOscA.connect(hornFilter);
    this.hornOscB.connect(hornFilter);
    hornFilter.connect(this.hornGain);
    this.hornGain.connect(this.masterGain);
    this.hornOscA.start();
    this.hornOscB.start();

    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'triangle';
    this.sirenOsc.frequency.value = 680;
    this.sirenOsc.connect(this.sirenGain);
    this.sirenGain.connect(this.masterGain);
    this.sirenOsc.start();

    const bufferSize = this.ctx.sampleRate * 1.5;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const screechFilter = this.ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1450;
    screechFilter.Q.value = 4.5;
    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;
    noise.connect(screechFilter);
    screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.masterGain);
    noise.start();

    this.restartRadioLoop();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.05);
    }
  }

  public setRadioStation(station: RadioStation) {
    this.radioStation = station;
    this.radioStep = 0;
    this.restartRadioLoop();
  }

  private restartRadioLoop() {
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (this.radioStation === 'off' || !this.ctx) return;

    const rockNotes = [82.4, 82.4, 98, 82.4, 110, 98, 73.4, 82.4];
    const synthNotes = [110, 130.8, 164.8, 196, 146.8, 130.8, 98, 110];
    const tempoMs = this.radioStation === 'rock' ? 230 : 210;

    this.radioTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const notes = this.radioStation === 'rock' ? rockNotes : synthNotes;
      const freq = notes[this.radioStep % notes.length];

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = this.radioStation === 'rock' ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.radioStation === 'rock' ? 540 : 880, now);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.2);

      if (this.radioStep % 2 === 0) {
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(118, now);
        kick.frequency.exponentialRampToValueAtTime(38, now + 0.11);
        kg.gain.setValueAtTime(0.14, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        kick.connect(kg);
        kg.connect(this.masterGain);
        kick.start(now);
        kick.stop(now + 0.13);
      }
      this.radioStep++;
    }, tempoMs);
  }

  public updateContinuous(
    inVehicle: boolean,
    vehicleKind: VehicleKind | null,
    speedAbs: number,
    isDrifting: boolean,
    hornActive: boolean,
    wantedLevel: number,
    elapsed: number
  ) {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineOsc2 || !this.engineFilter) return;
    const now = this.ctx.currentTime;

    if (inVehicle && vehicleKind) {
      if (vehicleKind === 'helicopter') {
        const thump = 18 + Math.sin(elapsed * 28) * 10 + Math.min(speedAbs, 40) * 0.4;
        this.engineOsc.frequency.setTargetAtTime(thump * 2.2, now, 0.04);
        this.engineOsc2.frequency.setTargetAtTime(84 + speedAbs * 0.8, now, 0.05);
        this.engineFilter.frequency.setTargetAtTime(190, now, 0.06);
        this.engineGain.gain.setTargetAtTime(0.18, now, 0.06);
      } else if (vehicleKind === 'plane') {
        const pitch = 72 + Math.min(speedAbs, 68) * 2.1;
        this.engineOsc.frequency.setTargetAtTime(pitch, now, 0.05);
        this.engineOsc2.frequency.setTargetAtTime(pitch * 1.5, now, 0.05);
        this.engineFilter.frequency.setTargetAtTime(420 + speedAbs * 10, now, 0.08);
        this.engineGain.gain.setTargetAtTime(0.16, now, 0.06);
      } else {
        const isSemi = vehicleKind === 'semi';
        const isBike = vehicleKind === 'bike';
        const isHyper = vehicleKind === 'hypercar';
        const baseHz = isSemi ? 34 : vehicleKind === 'suv' || vehicleKind === 'pickup' ? 46 : isBike ? 92 : isHyper ? 76 : 60;
        const pitch = baseHz + Math.min(speedAbs, 64) * (isSemi ? 1.55 : isBike ? 3.8 : 2.9);
        this.engineOsc.frequency.setTargetAtTime(pitch, now, 0.06);
        this.engineOsc2.frequency.setTargetAtTime(pitch * (isSemi ? 1.5 : 2.0), now, 0.06);
        this.engineFilter.frequency.setTargetAtTime(isSemi ? 220 + speedAbs * 8 : 360 + speedAbs * 15, now, 0.08);
        this.engineGain.gain.setTargetAtTime(0.12 + Math.min(speedAbs / 45, 1) * 0.1, now, 0.08);
      }
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.1);
    }

    if (this.screechGain) {
      this.screechGain.gain.setTargetAtTime(isDrifting && speedAbs > 6 ? 0.14 : 0, now, 0.04);
    }

    if (this.hornGain && this.hornOscA && this.hornOscB) {
      const isSemi = vehicleKind === 'semi';
      this.hornOscA.frequency.setTargetAtTime(isSemi ? 155 : 320, now, 0.02);
      this.hornOscB.frequency.setTargetAtTime(isSemi ? 196 : 395, now, 0.02);
      this.hornGain.gain.setTargetAtTime(hornActive && inVehicle ? (isSemi ? 0.24 : 0.12) : 0, now, 0.03);
    }

    if (this.sirenGain && this.sirenOsc) {
      if (wantedLevel > 0) {
        const wail = 640 + Math.sin(elapsed * 4.5) * 260;
        this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.04);
        this.sirenGain.gain.setTargetAtTime(0.06, now, 0.1);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.15);
      }
    }
  }

  public playGunshot(weapon: WeaponId) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (weapon === 'fists') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.08);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.1);
      return;
    }

    if (weapon === 'rpg') {
      // Whoosh launch
      const len = Math.floor(this.ctx.sampleRate * 0.35);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(340, now);
      filt.frequency.exponentialRampToValueAtTime(980, now + 0.3);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      return;
    }

    const dur = weapon === 'shotgun' ? 0.22 : weapon === 'rifle' ? 0.13 : 0.09;
    const pitch = weapon === 'shotgun' ? 110 : weapon === 'smg' ? 290 : weapon === 'rifle' ? 220 : 250;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + dur);
    g.gain.setValueAtTime(weapon === 'shotgun' ? 0.34 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(weapon === 'shotgun' ? 0.3 : 0.18, now);
    src.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
  }

  public playExplosion() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(18, now + 0.65);
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.7);

    const len = Math.floor(this.ctx.sampleRate * 0.65);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(650, now);
    filt.frequency.exponentialRampToValueAtTime(110, now + 0.6);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.45, now);
    src.connect(filt);
    filt.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
  }

  public playCrash(intensity = 0.7) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.18);
    g.gain.setValueAtTime(0.28 * Math.min(1, intensity), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playBustedSting() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [220, 196, 174.6, 146.8].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.16;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.46);
    });
  }

  public playChime(isSuccess = true) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = isSuccess ? [392, 493.88, 587.33, 783.99] : [330, 293.66];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playCashRegister() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [1046.5, 1318.5].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      g.gain.setValueAtTime(0.18, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.22);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.24);
    });
  }

  public dispose() {
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
