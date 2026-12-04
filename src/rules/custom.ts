// Features whose rules the text reader can't turn into buttons on its own:
// class resources (Focus, Favor, Prayer Dice, Rally, Combo Die), states with
// choices and one-tap effects. Each entry replaces or adds to the controls read
// from the feature's text (see mechanics.ts), keeping each card to one or two buttons.
import { weaponById } from '../data';
import { derive, hasFeature, tierOf } from './derive';
import { patronDie } from './active';
import type { Control, Cost } from './mechanics';
import type { Character } from './model';

const FAVOR: Cost = { res: 'favor', n: 1 };
const FOCUS: Cost = { res: 'focus', n: 1 };

/** Rally Die: d6, a d8 from level 5, a d10 with Epic Poetry. */
export function rallyDie(ch: Character): number {
  return hasFeature(ch, 'epic-poetry') ? 10 : ch.level >= 5 ? 8 : 6;
}

/** Marked for Death dice: d4s, d6s with Ambush, d8s with Backstab. */
export function markedDie(ch: Character): number {
  return hasFeature(ch, 'backstab') ? 8 : hasFeature(ch, 'ambush') ? 6 : 4;
}

/** Feature key without its source prefix for multiclass ("mc:rally" → "class:rally"). */
function norm(key: string): string {
  return key.replace(/^mc:/, 'class:').replace(/^mcsub:/, 'sub:');
}

type Make = (ch: Character, parsed: Control[]) => Control[];

const songs = (ch: Character): Control[] => {
  const max = hasFeature(ch, 'virtuoso') ? 2 : 1;
  return [
    { kind: 'gain', gain: { hp: 1 }, label: 'Relaxing Song · clear a Hit Point', once: 'longRest', max, useKey: 'longRest:song:relaxing', note: 'You and allies within Close range clear a Hit Point.' },
    { kind: 'gain', gain: {}, label: 'Epic Song · target Vulnerable', once: 'longRest', max, useKey: 'longRest:song:epic', note: 'A target within Close range is temporarily Vulnerable.' },
    { kind: 'gain', gain: { hope: 1 }, label: 'Heartbreaking Song · +1 Hope', once: 'longRest', max, useKey: 'longRest:song:heartbreaking', note: 'You and allies within Close range gain a Hope.' },
  ];
};

const CUSTOM: Record<string, Make> = {
  // ---- Assassin
  'class:marked-for-death': (ch) => [{ kind: 'arm', cost: { stress: 1 }, persist: true, effect: { damageDice: { count: 'tier', sides: markedDie(ch) } },
    label: `+${tierOf(ch.level)}d${markedDie(ch)} damage on your Marked target · 1 Stress` }],
  'class:sneak-attack': (ch) => [{ kind: 'arm', persist: true, effect: { damageDice: { count: 'tier', sides: 6 } }, label: `+${tierOf(ch.level)}d6 damage (Cloaked, or an ally in Melee)` }],
  'sub:ambush': () => [],
  'sub:backstab': () => [],
  'sub:toxic-concoctions': () => [
    { kind: 'tokens', source: { roll: { count: 1, sides: 4, bonus: 1 } }, label: 'Poison tokens' },
    { kind: 'arm', effect: { damageDice: { count: 1, sides: 6 } }, tokenCost: 1, label: 'Leech Weed · +1d6 damage' },
  ],
  'sub:overwhelm': () => [{ kind: 'spend', cost: { hope: 1 }, label: 'Overwhelm · throw them or they mark a Stress · 1 Hope' }],
  'sub:thrive-in-chaos': () => [{ kind: 'spend', cost: { stress: 1 }, label: 'Thrive in Chaos · they mark +1 HP · 1 Stress' }],
  'sub:death-strike': () => [{ kind: 'spend', cost: { stress: 1 }, label: 'Death Strike (Severe) · they mark +1 HP · 1 Stress' }],
  // ---- Bard
  'class:rally': (ch) => [{ kind: 'rallyDie', sides: rallyDie(ch), label: 'Rally Die' }],
  'sub:gifted-performer': songs,
  'sub:virtuoso': () => [],
  'sub:epic-poetry': () => [],
  // ---- Brawler
  // Combo Die size grows by level advancements; Combo Strike itself is on the damage result.
  'class:combo-strike': () => [],
  'sub:stance-fighter': () => [{ kind: 'resource', res: 'focus', refocus: true, label: 'Focus' }],
  'sub:keen-defenses': (ch) => [{ kind: 'spend', cost: FOCUS, label: `+${tierOf(ch.level)} Evasion vs. this attack · 1 Focus` }],
  'sub:focus-cannon': () => [{ kind: 'natural', trait: 'instinct', dice: { count: 'proficiency', sides: 20 }, bonus: 3, type: 'magic', cost: FOCUS, range: 'far', label: 'Focus Cannon' }],
  'sub:limit-breaker': () => [{ kind: 'gain', gain: { hope: 1, stress: 1 }, once: 'rest', label: 'Limit Breaker · +1 Hope, clear a Stress' }],
  'sub:flow-state': () => [],
  // ---- Druid
  'sub:elemental-incarnation': () => [],
  'sub:elemental-dominion': () => [],
  // ---- Ranger
  // Ranger's Focus: spend the Hope here; the attack is your weapon's own Hit button.
  'class:rangers-focus': () => [{ kind: 'hope', n: 1, label: 'Spend 1 Hope' }],
  // ---- Rogue
  'sub:adrenaline': () => [],
  'sub:contacts-everywhere': (ch) => {
    const n = hasFeature(ch, 'reliable-backup') ? 3 : 1;
    return [
      { kind: 'uses', scope: 'session', max: n, label: n === 1 ? 'Once per session' : 'Three times per session' },
      { kind: 'arm', effect: { damageDice: { count: 2, sides: 8 } }, once: 'session', label: '+2d8 damage' },
    ];
  },
  'sub:reliable-backup': () => [],
  // ---- Seraph
  'class:prayer-dice': () => [{ kind: 'heldDice', store: 'prayer', label: 'Prayer Dice' }],
  'sub:devout': () => [],
  'sub:sparing-touch': (ch) => [{ kind: 'uses', scope: 'longRest', max: hasFeature(ch, 'devout') ? 2 : 1, label: hasFeature(ch, 'devout') ? 'Twice per long rest' : 'Once per long rest' }],
  'sub:wings-of-light': (ch, parsed) => parsed.map((c) => (c.kind === 'arm' && hasFeature(ch, 'power-of-the-gods')
    ? { ...c, effect: { damageDice: { count: 1, sides: 12 } }, label: '+1d12 damage · 1 Hope' } : c)),
  'sub:power-of-the-gods': () => [],
  // ---- Sorcerer
  'class:channel-raw-power': () => [{ kind: 'channelRaw', label: 'Channel Raw Power' }],
  'sub:transcendence': () => [],
  'sub:manipulate-magic': () => [],
  'sub:arcane-charge': () => [],
  // ---- Warlock
  'class:patrons-pact': (ch) => [{ kind: 'arm', cost: FAVOR, effect: { rollDie: patronDie(ch.level) }, label: `+d${patronDie(ch.level)} Patron Die · 1 Favor` }],
  'class:favor': () => [{ kind: 'resource', res: 'favor', tribute: true, label: 'Favor' }],
  'sub:patrons-mantle': () => [],
  'sub:patrons-fury': () => [],
  'sub:deathless-embrace': (ch) => [{ kind: 'scaled', unit: 'favor', min: 1, once: 'rest', per: { sides: patronDie(ch.level), bonus: 0, damage: false, type: null }, atLeast: 4, clearHp: true, label: 'Spend Favor · Patron Dice' }],
  'sub:harrowing-invocation': () => [{ kind: 'spend', cost: FAVOR, label: 'Disadvantage on their attack · 1 Favor' }],
  'sub:damage-sink': () => [{ kind: 'spend', cost: FAVOR, once: 'rest', label: 'Halve the damage · 1 Favor' }],
  'sub:dark-aegis': () => [{ kind: 'spend', cost: FAVOR, once: 'longRest', label: 'No Hit Points marked · 1 Favor' }],
  'sub:draining-bane': () => [{ kind: 'spend', cost: FAVOR, gain: { stress: 1 }, label: 'Drain · clear a Stress · 1 Favor' }],
  'sub:deadly-vengeance': (ch) => [{ kind: 'scaled', unit: 'favor', min: 1, per: { sides: patronDie(ch.level), bonus: 0, damage: false, type: null }, atLeast: 4, note: 'the attacker marks a Hit Point for each', label: 'Spend Favor · Patron Dice' }],
  'sub:menacing-reach': () => [{ kind: 'spend', cost: FAVOR, label: '+1 range step · 1 Favor' }],
  'sub:diminish-my-foes': () => [{ kind: 'scaled', unit: 'favor', min: 1, note: 'the target marks that many Stress', label: 'Spend Favor' }],
  'sub:fearsome-attack': () => [],
  'sub:otherworldly-ire': (ch) => [{ kind: 'scaled', unit: 'favor', min: 1, once: 'rest', per: { sides: patronDie(ch.level), bonus: 0, damage: false, type: null }, highest: true, note: 'that many creatures within Close range each mark a Hit Point', label: 'Spend Favor · Patron Dice' }],
  // ---- Warrior
  'sub:battle-ritual': () => [{ kind: 'gain', gain: { hope: 2, stress: 2 }, once: 'longRest', label: 'Battle Ritual · +2 Hope, clear 2 Stress' }],
  'sub:rise-to-the-challenge': () => [],
  'sub:courage': () => [],
  'sub:weapon-specialist': (ch) => {
    const w = ch.secondary ? weaponById.get(ch.secondary.id) : undefined;
    return w ? [{ kind: 'arm', cost: { hope: 1 }, effect: { damageDice: { count: 1, sides: w.damage.die } }, label: `+1d${w.damage.die} (${w.name}) · 1 Hope` }] : [];
  },
  'sub:martial-preparation': () => [{ kind: 'gain', gain: { uses: { 'pool:sub:slayer': 1 } }, label: 'Martial Preparation (downtime) · +1 Slayer Die' }],
  // ---- Witch
  // Hex: "The maximum number of creatures you can Hex at one time is equal to your Spellcast trait."
  'class:hex': (ch) => [{ kind: 'counter', key: 'hexed', max: Math.max(1, derive(ch).spellcast ?? 1), cost: { stress: 1 }, addLabel: 'Hex a target · 1 Stress', label: 'Hexed' }],
  'sub:enchanted-talisman': () => [
    { kind: 'tokens', source: { manual: true }, label: 'Talisman tokens' },
    { kind: 'scaled', unit: 'hope', min: 1, once: 'rest', toTokens: true, label: 'Spend Hope · tokens' },
  ],
  'sub:circle-of-power': () => [{ kind: 'tokens', source: { manual: true }, label: 'Circle tokens' }],
  'sub:moonbeam': () => [],
  'sub:lunar-phases': () => [{ kind: 'phaseDie', label: 'Lunar Phase' }],
  // ---- Wizard
  'class:strange-patterns': () => [{ kind: 'pickNumber', field: 'strangePatterns', min: 1, max: 12, label: 'Your number' }],
  'sub:adept': () => [{ kind: 'arm', effect: { adept: true }, label: 'Adept · next Experience: a Stress, doubled' }],
  'sub:honed-expertise': () => [],
  'sub:face-your-fear': () => [],
  'sub:fueled-by-fear': () => [],
  'sub:have-no-fear': () => [],
  'sub:conjure-shield': () => [],
  // ---- Ancestries and communities
  'anc:elemental-breath': () => [{ kind: 'natural', trait: 'instinct', dice: { count: 'proficiency', sides: 8 }, type: 'magic', range: 'very-close', label: 'Elemental Breath' }],
  'anc:long-tongue': () => [{ kind: 'natural', trait: 'finesse', dice: { count: 'proficiency', sides: 12 }, type: 'physical', cost: { stress: 1 }, range: 'close', label: 'Long Tongue' }],
  'anc:charge': () => [{ kind: 'pay', cost: { stress: 1 }, then: { kind: 'damage', count: 1, sides: 12, bonus: 0, type: 'physical', label: '1d12 physical' }, label: '1 Stress · 1d12 physical' }],
  'anc:unshakable': () => [],
  'anc:retract': () => [],
  'anc:eye-of-the-storm': () => [],
  // ---- Domain cards that read the GM's Fear or need a choice
  // Avatar of Terror: the Stress switches it on; the Hope before each action roll is taken for you.
  'card:dread-avatar-of-terror': (_ch, parsed) => parsed.filter((c) => c.kind !== 'hope'),
  'card:dread-dread-touched': (ch, parsed) => [...parsed,
    { kind: 'arm', effect: { roll: ch.gmFear ?? 0 }, once: 'rest', label: `+${ch.gmFear ?? 0} to the roll (the GM’s Fear)` }],
  'card:dread-umbral-veil': (ch) => [
    { kind: 'uses', scope: 'rest', max: 1, label: 'Once per rest' },
    { kind: 'tokens', source: { fixed: ch.gmFear ?? 0 }, label: `Tokens (the GM’s Fear: ${ch.gmFear ?? 0})` },
    { kind: 'stress', n: 1, once: 'rest', label: 'Mark 1 Stress' },
    { kind: 'scaled', unit: 'tokens', min: 1, note: 'the attack roll against you gets −1 per token', label: 'Spend tokens · −1 to their attack each' },
  ],
  'card:grace-words-of-discord': (_ch, parsed) => [...parsed, { kind: 'arm', effect: { roll: -5 }, label: 'Same target again · −5' }],
  'card:grace-copycat': () => [
    { kind: 'uses', scope: 'longRest', max: 1, label: 'Once per long rest' },
    { kind: 'scaled', unit: 'hope', min: 1, max: 4, once: 'longRest', note: 'half the copied card’s level, rounded up', label: 'Spend Hope' },
  ],
  'card:sage-fane-of-the-wilds': (ch) => {
    const sage = [...ch.cards.loadout, ...ch.cards.vault].filter((id) => id.startsWith('sage-')).length;
    return [
      { kind: 'tokens', source: { fixed: sage }, label: `Tokens (${sage} Sage cards)` },
      { kind: 'scaled', unit: 'tokens', min: 1, flat: 1, toRoll: true, label: 'Spend tokens · +1 to the Spellcast Roll each' },
    ];
  },
  'card:sage-forager': () => [{ kind: 'forage', label: 'Forage (downtime) · d6' }],
  'card:grace-grace-touched': () => [{ kind: 'gain', gain: { armor: -1 }, label: 'Mark an Armor Slot instead of a Stress' }],
  // "Once per rest, you can double your Agility or Instinct when making a roll that uses that trait" (adds the trait once more).
  'card:sage-sage-touched': (ch, parsed) => [...parsed,
    { kind: 'arm', effect: { traitRoll: 'agility', value: Math.max(0, derive(ch).traits.agility) }, once: 'rest', label: 'Double your Agility' },
    { kind: 'arm', effect: { traitRoll: 'instinct', value: Math.max(0, derive(ch).traits.instinct) }, once: 'rest', label: 'Double your Instinct' },
  ],
  // ---- Items you carry (keyed by the Equipment page: "gear:item-<id>")
  'gear:item-piercing-arrows': (ch) => [
    { kind: 'uses', scope: 'rest', max: 3, label: 'Three times per rest' },
    { kind: 'arm', effect: { damageBonus: derive(ch).proficiency }, once: 'rest', label: `+${derive(ch).proficiency} damage (arrow hit)` },
  ],
  'gear:item-corrector-sprite': () => [{ kind: 'uses', scope: 'rest', max: 1, label: 'Once per short rest' }, { kind: 'arm', effect: { advantage: true }, once: 'rest', label: 'Advantage on an attack' }],
  'gear:item-titans-girdle': () => [{ kind: 'uses', scope: 'scene', max: 1, label: 'Once per scene' }, { kind: 'arm', effect: { proficiency: 1 }, once: 'scene', label: '+1 Proficiency next attack' }],
  'gear:item-charging-quiver': (ch) => [{ kind: 'arm', effect: { damageBonus: tierOf(ch.level) }, persist: true, label: `+${tierOf(ch.level)} damage with these arrows` }],
  'gear:item-lorekeeper': () => [{ kind: 'arm', effect: { roll: 1 }, label: '+1 vs. a creature in the book' }],
  'gear:item-calming-pendant': () => [],
  'gear:item-valorstone': () => [],
  'gear:item-hopehold-flare': () => [],
  'gear:item-phobophages-circlet': () => [{ kind: 'uses', scope: 'scene', max: 1, label: 'Once per scene' }, { kind: 'gain', gain: { stress: 1 }, once: 'scene', label: 'Rolled a 4 · clear a Stress' }],
  'gear:item-eclipse-coin': () => [{ kind: 'uses', scope: 'rest', max: 1, label: 'Once per rest' },
    { kind: 'flip', once: 'rest', heads: '+1 to your attack rolls until your next successful attack', tails: '+1 Evasion until an attack fails against you', label: 'Flip the coin' }],
  'gear:item-two-faced-aegis-brooch': () => [{ kind: 'uses', scope: 'rest', max: 1, label: 'Once per rest' },
    { kind: 'flip', once: 'rest', heads: 'immune to the next physical damage you take', tails: 'immune to the next magic damage you take', label: 'Flip the coin' }],
  // ---- Transformations
  'tf:fangs': () => [{ kind: 'natural', trait: 'best', dice: { count: 'proficiency', sides: 6 }, type: 'physical', range: 'melee', label: 'Fangs' }],
  'tf:feed': () => [
    { kind: 'tokens', source: { manual: true }, label: 'Feed tokens (max 6)' },
    { kind: 'arm', effect: { fearDie: 20 }, tokenCost: 1, label: 'd20 Fear Die' },
  ],
  'tf:wolf-form': () => [],
  'tf:howling-rampage': (ch) => [{ kind: 'damage', count: tierOf(ch.level), sides: 20, bonus: 0, type: 'physical', label: 'Howling Rampage' }],
};

/**
 * Features used from the roll's result card (rerolls, "make it a roll with Hope",
 * "add a d4"): their card keeps only its use boxes, so there's one place to tap.
 */
const ON_RESULT_CARD = [
  'sub:heart-of-a-poet', 'anc:luckbender', 'anc:nimble-fingers', 'anc:feline-instincts', 'anc:adaptability', 'anc:fearless',
  'anc:internal-compass', 'hope:sorcerer', 'hope:warlock', 'hope:ranger', 'sub:true-strike', 'tf:weight-of-divinity',
];
for (const k of ON_RESULT_CARD) if (!(k in CUSTOM)) CUSTOM[k] = (_ch, parsed) => parsed.filter((c) => c.kind === 'uses');

/** The controls a feature shows: read from its text, then adjusted by the table above. */
export function customControls(ch: Character, featureKey: string, parsed: Control[]): Control[] {
  const make = CUSTOM[norm(featureKey)];
  return make ? make(ch, parsed) : parsed;
}

export function hasCustom(featureKey: string): boolean {
  return norm(featureKey) in CUSTOM;
}

/**
 * Where a feature's buttons live. Combat things you track or toggle (Sneak Attack, Focus, Favor, Slayer Dice)
 * sit on the Equipment tab above your weapons; on-hit extras (Tusks, Kick) on the attack's result card;
 * after-damage extras on the damage result; attacks of their own (Elemental Breath) with your weapons.
 */
export const ON_EQUIPMENT = [
  'sub:slayer', 'class:hex', 'class:sneak-attack', 'class:marked-for-death', 'sub:contacts-everywhere', 'class:unstoppable', 'sub:stance-fighter',
  'class:favor', 'class:patrons-pact', 'sub:patrons-fury', 'sub:patrons-mantle', 'class:prayer-dice', 'class:rally', 'sub:toxic-concoctions',
  'sub:elementalist', 'sub:arcane-charge', 'sub:elemental-incarnation', 'sub:ruthless-predator', 'sub:adrenaline', 'sub:lunar-phases',
  'sub:circle-of-power', 'anc:ignition', 'anc:retract', 'com:know-the-tide', 'tf:feed', 'tf:wolf-form',
];
/** On-hit extras shown on an attack's result card (their arm or Hope button moves there). */
export const ON_HIT = ['anc:tusks', 'anc:kick', 'sub:weapon-specialist', 'sub:wings-of-light', 'sub:overwhelm', 'sub:toxic-concoctions'];
/** Extras used after you roll damage (shown on the damage result). */
export const ON_DAMAGE = ['sub:thrive-in-chaos', 'sub:death-strike'];

export function placeOf(featureKey: string): { equipment: boolean; onHit: boolean; onDamage: boolean } {
  const k = norm(featureKey);
  return { equipment: ON_EQUIPMENT.includes(k), onHit: ON_HIT.includes(k), onDamage: ON_DAMAGE.includes(k) };
}

/** A control that moves to a result card (the feature's on-hit or after-damage part). */
export function movesToResult(featureKey: string, c: Control): boolean {
  const p = placeOf(featureKey);
  if (p.onDamage) return c.kind === 'spend';
  if (p.onHit) return c.kind === 'arm' || (c.kind === 'spend' && norm(featureKey) === 'sub:overwhelm');
  return false;
}
