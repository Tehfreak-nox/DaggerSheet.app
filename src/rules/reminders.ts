// Short reminders shown under the Hit Point and Stress tracks when a rule kicks in.
import { derive, hasAncestryFeature, hasFeature } from './derive';
import { isActive } from './active';
import type { Character } from './model';

export function trackReminders(ch: Character): { hp: string[]; stress: string[] } {
  const d = derive(ch);
  const hpLeft = d.hitPoints - ch.hp;
  const stressLeft = d.stressSlots - ch.stress;
  const hp: string[] = [];
  const stress: string[] = [];
  if (hpLeft === 1 && hasAncestryFeature(ch, 'sturdy')) hp.push('Sturdy: with 1 Hit Point left, attacks against you have disadvantage.');
  if (hpLeft > 0 && hpLeft <= 2 && hasFeature(ch, 'rise-to-the-challenge')) hp.push('Rise to the Challenge: your Hope Die is a d20 (applied to your rolls).');
  if (stressLeft <= 0 && d.stressSlots > 0) {
    // SRD: marking your last Stress makes you Vulnerable until you clear at least 1 Stress.
    stress.push('All Stress marked: you’re Vulnerable (rolls against you have advantage) until you clear a Stress. You can’t use features that cost Stress, and Stress you must mark becomes 1 Hit Point instead.');
    if (isActive(ch, 'tf:wolf-form')) stress.push('Howling Rampage: you marked your last Stress in Wolf Form. Roll it on the Heritage tab, then drop out of Wolf Form.');
  }
  return { hp, stress };
}
