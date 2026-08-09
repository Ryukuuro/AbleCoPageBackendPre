import React from "react";

// Mapeamos qué video corresponde a cada Tier completo
const VIDEO_REGISTRY = {
  0: "/vfx/novato.mp4",
  1: "/vfx/comun.mp4",
  2: "/vfx/mejorado.mp4",
  3: "/vfx/chispas.mp4",
  4: "/vfx/energia.mp4",
  5: "/vfx/fuego.mp4",
  6: "/vfx/holograma.mp4",
  7: "/vfx/legendario.mp4",
};

export default function RealisticVFX({ tier }) {
  const videoSrc = VIDEO_REGISTRY[Number(tier)];

  // Si el Tier no tiene video asignado (como el Tier 1 o 2), no renderizamos nada
  if (!videoSrc) return null;

  return (
    <video
      src={videoSrc}
      autoPlay
      loop
      muted       /* CRÍTICO: Si no está en mute, el navegador bloqueará el autoplay */
      playsInline /* CRÍTICO: Para que en móviles se reproduzca en la interfaz y no en pantalla completa */
style={{
        position: "absolute",
        inset: 0,               /* Esto es igual a top: 0, left: 0, right: 0, bottom: 0 */
        width: "100%",
        height: "100%",
        objectFit: "cover",
        mixBlendMode: "screen",
        pointerEvents: "none",
        zIndex: 10,
        borderRadius: "inherit" /* Hereda el borde redondeado de su contenedor */
      }}
    />
  );
}