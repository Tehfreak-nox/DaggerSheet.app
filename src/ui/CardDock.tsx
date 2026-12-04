import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cardById } from '../data';
import type { Character } from '../rules';
import { FeatureCard } from './FeatureCard';
import { cap, DomainIcon, Recall } from './kit';

const MS = 300;
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Your loadout cards fanned along the bottom of the sheet, on every tab. Tap one and it grows up out of
 * the fan into a full card (the fan closes up behind it); put it back and it shrinks into its place.
 */
export function CardDock({ ch }: { ch: Character }) {
  const [open, setOpen] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const from = useRef<DOMRect | null>(null);
  const big = useRef<HTMLDivElement>(null);
  const cards = ch.cards.loadout.map((id) => cardById.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
  const c = open ? cardById.get(open) : undefined;
  const fan = closing ? cards : cards.filter((x) => x.id !== open);

  /** Transform that puts the big card exactly over the small one. */
  const flip = (el: HTMLElement, r: DOMRect) => {
    const b = el.getBoundingClientRect();
    const s = r.width / b.width;
    return `translate(${r.left + r.width / 2 - (b.left + b.width / 2)}px, ${r.top + r.height / 2 - (b.top + b.height / 2)}px) scale(${s})`;
  };

  // Grow from the fan into the middle of the screen.
  useLayoutEffect(() => {
    const el = big.current;
    if (!open || closing || !el || !from.current || reduced()) return;
    el.animate([{ transform: flip(el, from.current), opacity: 0.6 }, { transform: 'none', opacity: 1 }], { duration: MS, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }, [open]);

  const putBack = () => {
    const el = big.current;
    if (!el || !from.current || reduced()) { setOpen(null); return; }
    setClosing(true);
    // Shrink back to its place in the fan (the full fan is laid out the way it was when you tapped it).
    const a = el.animate([{ transform: 'none', opacity: 1 }, { transform: flip(el, from.current), opacity: 0.5 }], { duration: MS * 0.85, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
    a.onfinish = () => { setOpen(null); setClosing(false); };
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') putBack(); };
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
            <button key={x.id} data-id={x.id} className={`fan-card ${out ? 'out' : ''} ${closing && x.id === open ? 'landing' : ''}`} aria-label={`${x.name} card`}
              aria-hidden={out} tabIndex={out ? -1 : 0}
              style={out ? { left: (fan.length * 58) / 2, zIndex: 0 } : { left: i * 58, zIndex: i + 1, transform: `rotate(${(i - mid) * 4}deg) translateY(${Math.abs(i - mid) * 4}px)` }}
              onClick={(e) => { from.current = e.currentTarget.getBoundingClientRect(); setOpen(x.id); }}>
              <span className="fan-top"><DomainIcon domain={x.domain} size={16} /><Recall cost={x.recallCost} size={22} /></span>
              <span className="fan-name">{x.name}</span>
            </button>
          );
        })}
      </nav>
      {c && (
        <>
          <button className={`s-scrim ${closing ? 'fading' : ''}`} aria-label="Put the card back" onClick={putBack} />
          <div ref={big} key={c.id} className="lifted-card" role="dialog" aria-modal="true" aria-label={c.name}>
            <div className="lifted-body">
              <FeatureCard ch={ch} featureKey={`card:${c.id}`} name={c.name} text={c.text}
                meta={`${cap(c.domain)} · Level ${c.level} ${cap(c.type)}`}
                aside={<span style={{ display: 'flex', gap: 6, alignItems: 'center', flex: 'none' }}><DomainIcon domain={c.domain} /><Recall cost={c.recallCost} size={36} /></span>} />
            </div>
            <button className="s-btn s-press" onClick={putBack}>Put it back</button>
          </div>
        </>
      )}
    </>
  );
}
