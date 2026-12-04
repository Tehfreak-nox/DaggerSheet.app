import { useEffect, useState } from 'react';
import { cardById } from '../data';
import type { Character } from '../rules';
import { FeatureCard } from './FeatureCard';
import { cap, DomainIcon, Recall } from './kit';

/**
 * Your loadout cards in a slim bar along the bottom of the sheet, on every tab.
 * Tap one to open it as a card, with its text and buttons.
 */
export function CardDock({ ch }: { ch: Character }) {
  const [open, setOpen] = useState<string | null>(null);
  const cards = ch.cards.loadout.map((id) => cardById.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
  const c = open ? cardById.get(open) : undefined;
  const fan = cards.filter((x) => x.id !== open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);
  if (!cards.length) return null;
  return (
    <>
      {/* The fan closes up around a card you lift out, and spreads again when it goes back. */}
      <nav className="card-fan" aria-label="Loadout cards" style={{ width: 96 + Math.max(0, fan.length - 1) * 58 }}>
        {cards.map((x) => {
          const i = fan.indexOf(x);
          const mid = (fan.length - 1) / 2;
          const out = i < 0;
          return (
            <button key={x.id} className={`fan-card ${out ? 'out' : ''}`} aria-label={`${x.name} card`} aria-hidden={out} tabIndex={out ? -1 : 0}
              style={out ? { left: (fan.length * 58) / 2, zIndex: 0 } : { left: i * 58, zIndex: i + 1, transform: `rotate(${(i - mid) * 4}deg) translateY(${Math.abs(i - mid) * 4}px)` }}
              onClick={() => setOpen(x.id)}>
              <span className="fan-top"><DomainIcon domain={x.domain} size={16} /><Recall cost={x.recallCost} size={22} /></span>
              <span className="fan-name">{x.name}</span>
            </button>
          );
        })}
      </nav>
      {c && (
        <>
          <button className="s-scrim" aria-label="Close card" onClick={() => setOpen(null)} />
          <div key={c.id} className="lifted-card" role="dialog" aria-modal="true" aria-label={c.name}>
            <FeatureCard ch={ch} featureKey={`card:${c.id}`} name={c.name} text={c.text}
              meta={`${cap(c.domain)} · Level ${c.level} ${cap(c.type)}`}
              aside={<span style={{ display: 'flex', gap: 6, alignItems: 'center', flex: 'none' }}><DomainIcon domain={c.domain} /><Recall cost={c.recallCost} size={36} /></span>} />
            <button className="s-btn s-press" onClick={() => setOpen(null)}>Put it back</button>
          </div>
        </>
      )}
    </>
  );
}
