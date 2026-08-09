import React, { useRef, useState } from "react";
import { Search } from "lucide-react";
import audio from "../audio/TacticalAudioEngine";

export default function SearchPill({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);

  const openPill = () => {
    setOpen(true);
    audio.playClick();
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  return (
    <div
      className={`search ${open || value ? "is-open" : ""}`}
      onClick={openPill}
      data-testid="search-pill"
    >
      <Search size={18} className="search__icon" />
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => !value && setOpen(false)}
        placeholder="Buscar tropa / unidad"
        data-testid="search-input"
      />
    </div>
  );
}
