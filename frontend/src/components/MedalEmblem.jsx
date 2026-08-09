import React from "react";
import { getTier } from "../tierSystem";

// Renders a medal image wrapped with tier-specific visual effect layers.
// Which layers are visible is decided purely by the `.tierfx-{n}` CSS class,
// keeping the logic centralized and the markup DRY.
export default function MedalEmblem({ src, tier, size = "thumb", alt = "" }) {
  const n = Number(tier);
  const meta = getTier(tier);
  const style = { "--tfx-color": meta.color, "--tfx-glow": meta.glow };

  return (
    <div className={`emblem emblem--${size} tierfx tierfx-${n}`} style={style} data-testid={`emblem-tier-${n}`}>
      <div className="fx fx-halo" />
      <div className="fx fx-aura" />
      <div className="fx fx-border" />
      <div className="fx fx-radar" />
      <span className="fx fx-eagle" aria-hidden="true">🦅</span>

      <img className="emblem__img" src={src} alt={alt} draggable="false" />

      <div className="fx fx-sheen" />
      <div className="fx fx-steel" />
      <div className="fx fx-smoke" />
      <div className="fx fx-flames" />
      <div className="fx fx-lightning" />
      <div className="fx fx-hud"><span /><span /><span /><span /></div>
      <span className="fx fx-nose" />
      <span className="fx fx-emoji" aria-hidden="true">{meta.emoji}</span>

      <div className="fx fx-particles">
        {Array.from({ length: 10 }).map((_, i) => (
          <span
            key={i}
            className="p"
            style={{ "--i": i, left: `${(i * 10 + 6) % 100}%`, animationDelay: `${(i % 5) * 0.24}s` }}
          />
        ))}
      </div>
    </div>
  );
}
