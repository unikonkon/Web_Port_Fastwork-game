import { settings } from './settings';

/**
 * เสียงเอฟเฟกต์สังเคราะห์ด้วย WebAudio (ไม่ต้องใช้ไฟล์เสียง)
 * เปลี่ยนเป็นไฟล์จริง (Kenney Audio / freesound CC0) ได้ภายหลัง
 */
type SfxName = 'hit' | 'xp' | 'levelup' | 'hurt' | 'chest' | 'boss' | 'evolve' | 'nova' | 'zap' | 'death' | 'click' | 'dash' | 'react' | 'block';

let ctx: AudioContext | null = null;
const last: Partial<Record<SfxName, number>> = {};
const THROTTLE: Partial<Record<SfxName, number>> = { hit: 0.045, xp: 0.03, zap: 0.08, nova: 0.1, react: 0.09 };

export function unlockAudio(): void {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0): void {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  gain.gain.setValueAtTime(vol * settings.volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function sfx(name: SfxName): void {
  if (!ctx || settings.volume <= 0) return;
  const now = ctx.currentTime;
  const th = THROTTLE[name];
  if (th !== undefined && now - (last[name] ?? -1) < th) return;
  last[name] = now;
  switch (name) {
    case 'hit': tone('square', 320, 120, 0.05, 0.05); break;
    case 'xp': tone('sine', 900 + Math.random() * 200, 1400, 0.06, 0.05); break;
    case 'levelup': [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.14, 0.12, i * 0.07)); break;
    case 'hurt': tone('sawtooth', 180, 60, 0.18, 0.12); break;
    case 'chest': [392, 523, 659].forEach((f, i) => tone('triangle', f, f * 1.01, 0.12, 0.1, i * 0.06)); break;
    case 'boss': tone('sawtooth', 70, 40, 0.9, 0.18); break;
    case 'evolve': [440, 554, 659, 880, 1108].forEach((f, i) => tone('sine', f, f, 0.2, 0.12, i * 0.06)); break;
    case 'nova': tone('sine', 220, 60, 0.3, 0.1); break;
    case 'zap': tone('square', 1400, 300, 0.08, 0.05); break;
    case 'death': tone('triangle', 300, 40, 1.0, 0.18); break;
    case 'click': tone('sine', 660, 660, 0.04, 0.06); break;
    case 'dash': tone('sine', 420, 980, 0.09, 0.07); break;
    case 'react': tone('triangle', 880, 1760, 0.07, 0.05); break;
    case 'block': tone('square', 240, 480, 0.1, 0.08); break;
  }
}
