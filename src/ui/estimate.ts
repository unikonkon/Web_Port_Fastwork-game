import type { SkillDef, SkillStats } from '../data/skills';
import { HAND, NEAR_STAMP, ORDERS } from '../data/stamps';
import type { OwnedSkill, RunState } from '../systems/RunState';
import { dieMul, TOLL_CAP, TOLL_PER } from '../systems/SkillSystem';
import { BELL_FINAL } from '../systems/Summons';

/**
 * ดาเมจ/วิ โดยประมาณของค่าสกิลชุดหนึ่ง เมื่อทุกนัดโดนเป้าเดียว
 * n = จำนวนนัด/ลูกสมุนจริง (รวมโบนัสแล้ว), cdMul = ตัวคูณคูลดาวน์ของผู้เล่น
 */
export function baseDps(d: SkillDef, st: SkillStats, n: number, cdMul = 1): number {
  const cd = st.cooldown * cdMul;
  switch (d.behaviour) {
    case 'orbit':
      return (st.damage * n * st.speed) / (Math.PI * 2);
    case 'aura':
    case 'trail':
      return st.damage / cd;
    // ระฆัง: ตีทุก 0.4 วิตลอดอายุ + เสียงสุดท้าย ×4
    case 'vortex':
      return (st.damage * n * (Math.floor(st.duration / 0.4) + BELL_FINAL)) / cd;
    // ลูกเต๋า: แต้มเฉลี่ย 3.5 = ดาเมจ ×1.375
    case 'dice':
      return (st.damage * dieMul(3.5) * n) / cd;
    default:
      return (st.damage * n) / cd;
  }
}

/** ดาเมจ/วิ โดยประมาณของสกิลที่ถืออยู่ — รวมค่าพลังของผู้เล่น (ดาเมจ, คูลดาวน์, คริ, กระสุนเพิ่ม, โบนัสลูกสมุน) */
export function skillDps(run: RunState, s: OwnedSkill): number {
  const st = run.stats;
  const f = s.flags;
  const b = s.def.behaviour;
  const cast = run.cast(s).st;
  let v = baseDps(s.def, cast, cast.count, st.cooldown);
  v *= s.def.dmgType === 'phys' ? st.physDmg : st.magicDmg;
  v *= 1 + Math.min(1, st.critChance + (f.crit ?? 0)) * (st.critMult - 1);
  if (b === 'minion' || b === 'familiar') v *= 1 + run.fx.minionDmg;
  if (b === 'toss') v *= 1 + Math.min(TOLL_CAP + (f.hoard ?? 0), run.coins / TOLL_PER / 100);
  // ตราประทับ: ลงมือคิดแบบแตะแล้วปล่อย, ประชิดคิดว่าโดนใกล้กับไกลเท่ากัน, สะท้อนได้ฟรี 1 ใน n ครั้ง
  const own = ORDERS[b]?.auto ?? 0;
  if (f.hand) v *= own + (1 - own) * HAND.tap;
  if (f.near) v *= 1 + (f.near - NEAR_STAMP.far) / 2;
  if (f.recast) v *= 1 + 1 / f.recast;
  // กิ่งที่ให้ผลแน่นอนทุกครั้ง: หอกกลับหลังนับครึ่งเดียว, ลูกเห็บยักษ์ 3 เท่าทุก n นัด
  if (f.rear) v *= 1 + f.rear / 2;
  if (f.hail) v *= 1 + 2 / f.hail;
  return v * run.hoardMul;
}

/** ดาเมจ/วิ โดยประมาณของทั้งบิลด์ — ใช้เทียบก่อน/หลังบนการ์ด ไม่ใช่ค่าที่วัดจากสนาม */
export function totalDps(run: RunState): number {
  return run.skills.reduce((a, s) => a + skillDps(run, s), 0);
}
