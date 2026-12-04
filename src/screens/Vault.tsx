import { Fragment, useState } from 'react';
import { back, go } from '../app/nav';
import { toast } from '../app/toast';
import { updateCharacter, useStore } from '../app/store';
import { classById, domainCards, rules, type DomainCard } from '../data';
import { accessibleDomains, canPayStress, derive, transformationOf } from '../rules';
import { themeAttrs } from '../ui/Header';
import { cap, DomainIcon, Page, Recall, Rich } from '../ui/kit';

const PERMANENT_VAULT = new Set(['blade-vitality', 'grace-master-of-the-craft']);

export function Vault({ id }: { id: string }) {
  const ch = useStore((s) => s.characters[id]);
  const [resting, setResting] = useState(true);
  const [open, setOpen] = useState('');
  const [catalog, setCatalog] = useState(false);
  if (!ch) return null;
  const d = derive(ch);
  const domains = accessibleDomains(ch);
  const loadout = new Set(ch.cards.loadout);
  const vault = new Set(ch.cards.vault);
  const full = ch.cards.loadout.length >= rules.caps.loadout;

  const toVault = (c: DomainCard) => {
    updateCharacter(id, (x) => ({ ...x, cards: { loadout: x.cards.loadout.filter((y) => y !== c.id), vault: [...x.cards.vault, c.id] } }));
    toast(`${c.name} moved to the vault.`);
  };
  const toLoadout = (c: DomainCard) => {
    if (full) { toast('Your loadout is full. Move a card to the vault first (free).'); return; }
    const cost = resting ? 0 : c.recallCost;
    if (cost && !canPayStress(ch, cost, d.stressSlots)) { toast(`Recalling ${c.name} costs ${cost} Stress and you don’t have enough unmarked.`); return; }
    updateCharacter(id, (x) => ({ ...x, stress: x.stress + cost, cards: { vault: x.cards.vault.filter((y) => y !== c.id), loadout: [...x.cards.loadout, c.id] } }));
    toast(cost ? `${c.name} recalled: marked ${cost} Stress.` : `${c.name} moved to your loadout.`);
  };

  const strip = ch.cards.loadout.map((cid) => domainCards.find((c) => c.id === cid)!).filter(Boolean);

  return (
    <div className="s" {...themeAttrs(ch)}>
      <Page title="Cards" onClose={back} closeLabel="Done">
        <section className="stack-8">
          <div className="s-row">
            <span style={{ display: 'flex', flexDirection: 'column' }}>
              <span className="s-label" style={{ fontSize: 18 }}>Transformation</span>
              <span className="s-muted" style={{ fontSize: 14 }}>{transformationOf(ch)?.name ?? 'None'} · part of your heritage, not your loadout</span>
            </span>
            <button className="s-btn s-press" onClick={() => go({ name: 'transformation', id })}>{transformationOf(ch) ? 'Change' : 'Choose'}</button>
          </div>
        </section>
        <div className="stack-8">
          <div style={{ display: 'flex', gap: 4 }} role="group" aria-label="When are you swapping?">
            <button className={`s-pill ${resting ? 'on' : ''}`} style={{ border: '2px solid var(--ink)' }} aria-pressed={resting} onClick={() => setResting(true)}>Resting · free</button>
            <button className={`s-pill ${!resting ? 'on' : ''}`} style={{ border: '2px solid var(--ink)' }} aria-pressed={!resting} onClick={() => setResting(false)}>Mid-scene · Stress</button>
          </div>
          <span className="s-muted" style={{ fontSize: 14, lineHeight: 1.4 }}>
            {resting ? 'During a rest you can move cards between your loadout and vault for free.'
              : 'Outside a rest, moving a card into your loadout costs Stress equal to its Recall Cost. Moving one to the vault is free.'}
          </span>
        </div>

        <section className="stack-10">
          <div className="s-row"><span className="s-label" style={{ fontSize: 18 }}>Loadout</span><span className="s-num" style={{ fontSize: 18 }}>{strip.length} / {rules.caps.loadout}</span></div>
          <div className="loadout-strip">
            {Array.from({ length: rules.caps.loadout }, (_, i) => {
              const c = strip[i];
              return (
                <div key={i} className={`strip-card ${c ? 'on' : ''}`}>
                  {c && <DomainIcon domain={c.domain} size={20} />}
                  <span>{c?.name ?? 'Empty'}</span>
                </div>
              );
            })}
          </div>
        </section>

        {Array.from({ length: 10 }, (_, i) => i + 1).map((lvl) => {
          // Your cards only, unless the catalog is open (every card you could learn).
          const cards = domainCards.filter((c) => c.level === lvl && domains.includes(c.domain) && (catalog || loadout.has(c.id) || vault.has(c.id)));
          const locked = lvl > ch.level;
          if (!cards.length) return null;
          const mcLimit = ch.multiclass ? Math.ceil(ch.level / 2) : 0;
          return (
            <section key={lvl} className="stack-4" style={locked ? { opacity: 0.55 } : undefined}>
              <hr className="sep" style={{ marginBottom: 10 }} />
              <h2 className="s-title" style={{ margin: '0 0 4px' }}><i /><span>Level {lvl}</span><i /></h2>
              {locked && <span className="s-muted" style={{ fontSize: 13, textAlign: 'center' }}>Unlocks at level {lvl}</span>}
              {domains.filter((dm) => cards.some((c) => c.domain === dm)).map((dm, di) => (
              <Fragment key={dm}>
              {di > 0 && <hr className="sep" />}
              <span className="s-label domain-head" style={{ fontSize: 14 }}><DomainIcon domain={dm} size={20} /> {cap(dm)}</span>
              {cards.filter((c) => c.domain === dm).map((c) => {
                const inL = loadout.has(c.id), inV = vault.has(c.id);
                const mcLocked = ch.multiclass?.domain === c.domain && !(classById.get(ch.classId)!.domains as string[]).includes(c.domain) && c.level > mcLimit;
                const status = inL ? 'In loadout' : inV ? 'In vault' : locked || mcLocked ? 'Locked' : 'Not learned';
                const isOpen = open === c.id;
                return (
                  <div key={c.id} className="vault-row">
                    <button className="s-row s-press vault-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : c.id)}>
                      <span className={`dom-badge ${inL ? 'on' : ''}`}><DomainIcon domain={c.domain} size={18} /></span>
                      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2, textAlign: 'left' }}>
                        <span className="s-feat-name" style={{ fontSize: 18, color: inL || inV ? undefined : 'var(--ink-2)' }}>{c.name}</span>
                        <span className="s-muted" style={{ fontSize: 13 }}>{cap(c.domain)} · {cap(c.type)} · {status}</span>
                      </span>
                      <Recall cost={c.recallCost} />
                    </button>
                    {isOpen && <Rich text={c.text} style={{ fontSize: 15, padding: '0 0 10px 48px' }} />}
                    {(inL || inV) && (
                      <div style={{ display: 'flex', justifyContent: 'flex-end', paddingBottom: 10 }}>
                        {inL && <button className="s-mini" onClick={() => toVault(c)}>To vault</button>}
                        {inV && (PERMANENT_VAULT.has(c.id)
                          ? <span className="s-label s-muted" style={{ fontSize: 11 }}>Stays in the vault</span>
                          : <button className="s-mini solid" disabled={full} onClick={() => toLoadout(c)}>{resting || !c.recallCost ? 'To loadout' : `Recall · ${c.recallCost} Stress`}</button>)}
                      </div>
                    )}
                  </div>
                );
              })}
              </Fragment>
              ))}
            </section>
          );
        })}
        <span className="s-muted" style={{ fontSize: 14 }}>{catalog ? 'Every card your domains offer. New cards are learned when you level up.' : 'Your cards. Catalog shows every card your domains offer.'}</span>
        <button className={`s-btn s-press ${catalog ? 'solid' : ''}`} style={{ alignSelf: 'flex-start' }} aria-pressed={catalog} onClick={() => setCatalog(!catalog)}>
          {catalog ? 'Your cards' : 'Catalog'}
        </button>
      </Page>
    </div>
  );
}
