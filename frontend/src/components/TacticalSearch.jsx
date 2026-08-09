import React, { useMemo, useRef, useState } from "react";
import { Search, Shield } from "lucide-react";
import audio from "../audio/TacticalAudioEngine";
import { assetUrl } from "../api";

// Fixed top-left glass search that expands on focus and filters operatives in
// real time. Selecting a result opens that operative's side drawer immediately.
export default function TacticalSearch({ members, onSelect }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return members
      .filter(
        (m) =>
          m.nombre?.toLowerCase().includes(q) ||
          m.unidad?.toLowerCase().includes(q) ||
          m.rango?.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [query, members]);

  const openPill = () => {
    setOpen(true);
    audio.playClick();
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  const pick = (m) => {
    audio.playClick();
    onSelect(m);
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
  };

  return (
    <div className="tac-search" data-testid="tac-search">
      <div className={`search ${open || query ? "is-open" : ""}`} onClick={openPill}>
        <Search size={18} className="search__icon" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          placeholder="Buscar operativo / unidad"
          data-testid="search-input"
        />
      </div>
      {open && results.length > 0 && (
        <div className="tac-results glass" data-testid="search-results">
          {results.map((m) => (
            <button key={m.id} className="tac-result" onMouseDown={() => pick(m)} data-testid={`search-result-${m.id}`}>
              {m.foto_url ? (
                <img src={assetUrl(m.foto_url)} alt="" />
              ) : (
                <span className="tac-result__fb"><Shield size={16} /></span>
              )}
              <span className="tac-result__txt">
                <b>{m.nombre}</b>
                <small>{m.rango} · {m.unidad || "S/U"}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
