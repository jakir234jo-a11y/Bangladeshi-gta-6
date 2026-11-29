import type { RadioStationId, VehicleType } from '../types/game';

export const RADIO_STATIONS: Array<{ id: RadioStationId; label: string }> = [
  { id: 0, label: 'Radio Off' },
  { id: 1, label: '101.6 Bangla Folk FM' },
  { id: 2, label: '98.4 Dhaka Vice Synth' },
  { id: 3, label: '104.0 Rickshaw Lo-Fi' },
  { id: 4, label: '106.5 Dhaka Beatbox' },
];

export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private radioStation: RadioStationId = 0;
  private radioTimer: number | null = null;
  private radioStep = 0;
  private lastSirenTime = 0;
  private lastSpeechTime = 0;
  private cachedVoices: SpeechSynthesisVoice[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.cachedVoices = window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        this.cachedVoices = window.speechSynthesis.getVoices();
      };
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getRadioStation(): RadioStationId {
    return this.radioStation;
  }

  public setRadioStation(station: RadioStationId): void {
    this.radioStation = station;
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (station === 0) return;
    this.ensureContext();
    this.radioStep = 0;
    const tempoMs = station === 1 ? 200 : station === 2 ? 150 : station === 4 ? 140 : 250;
    this.radioTimer = window.setInterval(() => {
      this.tickRadio();
    }, tempoMs);
  }

  public cycleRadio(): RadioStationId {
    const next = ((this.radioStation + 1) % RADIO_STATIONS.length) as RadioStationId;
    this.setRadioStation(next);
    return next;
  }

  private tickRadio(): void {
    if (this.muted || this.radioStation === 0) return;
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const step = this.radioStep++;

    if (this.radioStation === 1) {
      // 101.6 Bangla Folk FM: Bhatiali / Dotara groove
      const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
      const pattern = [0, 2, 3, 4, 3, 2, 1, 3, 0, 4, 5, 4, 3, 2, 1, 0];
      const freq = scale[pattern[step % pattern.length]];
      this.playTone(freq, 'triangle', 0.15, 0.09, now);
      if (step % 4 === 0) {
        this.playTone(98, 'sine', 0.16, 0.12, now);
      } else if (step % 4 === 2) {
        this.playTone(146.8, 'sine', 0.08, 0.08, now);
      }
    } else if (this.radioStation === 2) {
      // 98.4 Dhaka Vice Synth
      const bassNotes = [110, 110, 130.81, 146.83, 164.81, 146.83, 130.81, 98];
      const leadNotes = [440, 523.25, 659.25, 587.33, 523.25, 659.25, 783.99, 659.25];
      if (step % 2 === 0) {
        this.playTone(bassNotes[(step / 2) % bassNotes.length], 'sawtooth', 0.13, 0.06, now, 580);
      }
      if (step % 3 === 0) {
        this.playTone(leadNotes[step % leadNotes.length], 'square', 0.11, 0.04, now, 1800);
      }
    } else if (this.radioStation === 3) {
      // 104.0 Rickshaw Lo-Fi
      const chords = [
        [261.63, 329.63, 392.0, 493.88],
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 349.23],
        [196.0, 246.94, 293.66, 392.0],
      ];
      if (step % 4 === 0) {
        const chord = chords[Math.floor(step / 4) % chords.length];
        for (const f of chord) {
          this.playTone(f, 'sine', 0.55, 0.03, now);
        }
      }
      if (step % 2 === 1) {
        this.playTone(80, 'sine', 0.06, 0.05, now);
      }
    } else if (this.radioStation === 4) {
      // 106.5 Dhaka Beatbox Hip-Hop
      const bass = [73.42, 73.42, 87.31, 98.0, 73.42, 65.41, 82.41, 98.0];
      if (step % 4 === 0) {
        this.playTone(bass[(step / 4) % bass.length], 'sawtooth', 0.22, 0.1, now, 340);
      }
      if (step % 2 === 0) {
        this.playTone(55, 'sine', 0.12, 0.14, now);
      } else {
        this.playNoiseBurst(0.04, 0.06, 3200);
      }
    }
  }

  private playNoiseBurst(duration: number, volume: number, highpassHz = 600): void {
    const ctx = this.ensureContext();
    const master = this.masterGain;
    if (!ctx || !master) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpassHz;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    startTime?: number,
    lowpassHz?: number,
  ): void {
    const ctx = this.ensureContext();
    const master = this.masterGain;
    if (!ctx || !master) return;

    const t = startTime ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    if (lowpassHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lowpassHz, t);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  public playGunshot(weapon: 'pistol' | 'smg'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(weapon === 'smg' ? 0.08 : 0.13, weapon === 'smg' ? 0.25 : 0.34, 420);
    this.playTone(weapon === 'smg' ? 190 : 150, 'triangle', 0.09, 0.25, now);
  }

  public playHorn(vehicleType: VehicleType): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (vehicleType === 'rickshaw') {
      this.playTone(1560, 'sine', 0.12, 0.22, now);
      this.playTone(2340, 'sine', 0.1, 0.14, now);
      this.playTone(1560, 'sine', 0.14, 0.22, now + 0.11);
      this.playTone(2340, 'sine', 0.12, 0.14, now + 0.11);
    } else if (vehicleType === 'bus') {
      this.playTone(185, 'sawtooth', 0.42, 0.18, now, 900);
      this.playTone(233, 'sawtooth', 0.42, 0.16, now, 900);
    } else if (vehicleType === 'cng') {
      this.playTone(540, 'square', 0.14, 0.14, now, 1500);
      this.playTone(540, 'square', 0.16, 0.14, now + 0.16, 1500);
    } else if (vehicleType === 'police') {
      this.playTone(680, 'sawtooth', 0.18, 0.16, now, 1600);
      this.playTone(920, 'sawtooth', 0.18, 0.16, now + 0.18, 1600);
    } else {
      this.playTone(392, 'sawtooth', 0.24, 0.14, now, 1200);
      this.playTone(493.88, 'sawtooth', 0.24, 0.14, now, 1200);
    }
  }

  public playImpact(strength = 1): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const clamped = Math.min(1.5, Math.max(0.2, strength));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135 * clamped, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    gain.gain.setValueAtTime(0.28 * clamped, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playPickup(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(523.25, 'triangle', 0.11, 0.18, now);
    this.playTone(659.25, 'triangle', 0.12, 0.18, now + 0.09);
    this.playTone(783.99, 'triangle', 0.22, 0.2, now + 0.18);
  }

  public playEnterVehicle(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(180, 'sine', 0.08, 0.15, now);
    this.playTone(240, 'triangle', 0.12, 0.12, now + 0.05);
  }

  public maybePlayPoliceSiren(nowSec: number): void {
    if (this.muted) return;
    if (nowSec - this.lastSirenTime < 1.1) return;
    this.lastSirenTime = nowSec;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.linearRampToValueAtTime(980, t + 0.45);
    osc.frequency.linearRampToValueAtTime(620, t + 0.9);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1800;
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.08, t + 0.08);
    gain.gain.linearRampToValueAtTime(0.001, t + 0.92);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.95);
  }

  public speakBengali(text: string, voiceSeed: number, distanceM: number): void {
    if (this.muted) return;
    const nowPerf = performance.now();
    if (nowPerf - this.lastSpeechTime < 3600) return;
    this.lastSpeechTime = nowPerf;

    const distanceAtten = Math.max(0.22, Math.min(1, 1 - distanceM / 22));

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const synth = window.speechSynthesis;
      if (this.cachedVoices.length === 0) {
        this.cachedVoices = synth.getVoices();
      }
      const bnVoice =
        this.cachedVoices.find((v) => v.lang.toLowerCase().startsWith('bn')) ??
        this.cachedVoices.find((v) => /bengali|bangla/i.test(v.name));

      if (bnVoice && !synth.speaking) {
        try {
          const utter = new SpeechSynthesisUtterance(text);
          utter.voice = bnVoice;
          utter.lang = bnVoice.lang;
          utter.volume = 0.85 * distanceAtten;
          utter.rate = 0.96 + (voiceSeed % 3) * 0.07;
          utter.pitch = 0.88 + (voiceSeed % 5) * 0.08;
          synth.speak(utter);
          return;
        } catch {
          // Fall back to synthesized vocal chatter below
        }
      }
    }

    // Lifelike Bengali syllable-cadence formant synthesizer fallback (works offline on every browser)
    this.playVocalChatter(voiceSeed, distanceAtten, Math.min(8, Math.max(4, Math.round(text.length / 4))));
  }

  private playVocalChatter(voiceSeed: number, volumeScale: number, syllables: number): void {
    const ctx = this.ensureContext();
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const basePitch = 118 + (voiceSeed % 7) * 22; // Natural male/female vocal pitch range (118..250Hz)
    const now = ctx.currentTime;
    const vowels: Array<[number, number]> = [
      [730, 1090], // অ/আ
      [480, 1950], // এ
      [320, 2250], // ই
      [460, 880],  // ও
      [620, 1280], // আ
    ];

    for (let i = 0; i < syllables; i++) {
      const t0 = now + i * 0.135 + (i > 3 ? 0.06 : 0);
      const dur = 0.095 + ((voiceSeed + i) % 3) * 0.015;
      const [f1Hz, f2Hz] = vowels[(voiceSeed + i * 3) % vowels.length];
      const pitchShift = 1 + Math.sin((i / syllables) * Math.PI) * 0.12 - (i === syllables - 1 ? 0.1 : 0);

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(basePitch * pitchShift, t0);
      osc.frequency.exponentialRampToValueAtTime(basePitch * pitchShift * 0.94, t0 + dur);

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(f1Hz, t0);
      f1.Q.value = 5.5;

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(f2Hz, t0);
      f2.Q.value = 7.0;

      const gain = ctx.createGain();
      const peak = 0.22 * volumeScale;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(f1);
      osc.connect(f2);
      f1.connect(gain);
      f2.connect(gain);
      gain.connect(master);

      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }
  }

  public dispose(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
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
