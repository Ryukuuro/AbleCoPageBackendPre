import React, { useEffect } from "react";
import { X } from "lucide-react";

export default function PhotoViewer({ src, alt, open, onClose }) {
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !src) return null;

  return (
    <div className="photo-modal-backdrop" onClick={onClose}>
      <div className="photo-modal-card" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <button className="photo-modal-close" type="button" onClick={onClose} aria-label="Cerrar imagen">
          <X size={18} />
        </button>
        <img className="photo-modal-img" src={src} alt={alt || "Foto ampliada"} />
      </div>
    </div>
  );
}
