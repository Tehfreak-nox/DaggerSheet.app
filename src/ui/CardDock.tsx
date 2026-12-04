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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);
  if (!cards.length) return null;
  return (
    <>
      <nav className="card-dock" aria-label="Loadout cards">
        {cards.map((x) => (
          <button key={x.id} className={`dock-card s-press ${open === x.id ? 'on' : ''}`} onClick={() => setOpen(open === x.id ? null : x.id)}>
            <DomainIcon domain={x.domain} size={18} />
            <span>{x.name}</span>
          </button>
        ))}
      </nav>
      {c && (
        <>
          <button className="s-scrim" aria-label="Close card" onClick={() => setOpen(null)} />
          <div className="dock-sheet" role="dialog" aria-modal="true" aria-label={c.name}>
            <FeatureCard ch={ch} featureKey={`card:${c.id}`} name={c.name} text={c.text}
              meta={`${cap(c.domain)} · Level ${c.level} ${cap(c.type)}`}
              aside={<span style={{ display: 'flex', gap: 6, alignItems: 'center', flex: 'none' }}><DomainIcon domain={c.domain} /><Recall cost={c.recallCost} size={36} /></span>} />
            <button className="s-btn s-press" onClick={() => setOpen(null)}>Close</button>
          </div>
        </>
      )}
    </>
  );
}
