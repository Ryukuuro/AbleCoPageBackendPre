import React from "react";

export default function Background() {
  return (
    <div className="bg-layer" aria-hidden="true">
      <div className="bg-grid" />
      <div className="bg-glow" />
      <div className="bg-vignette" />
    </div>
  );
}
