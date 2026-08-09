// Centralized app configuration: asset paths, animation params, API routes.
export const AppConfig = {
  unit: { name: "ABLE COMPANY", sub: "1st RANGER BN" },
  assets: {
    logo: "/logo.png",
    intro: "/intro.mp4",
  },
  orbit: {
    satelliteCount: 10,
    rings: [
      { radius: 520, tiltX: 63, tiltZ: -6, dir: 1, speed: 0.006 },
      { radius: 760, tiltX: 68, tiltZ: 7, dir: -1, speed: 0.0045 },
    ],
    hoverSlowFactor: 0.08,
    jumpSpeedFactor: 16,
    jumpDurationMs: 1500,
  },
  motion: {
    easeApple: "cubic-bezier(0.16, 1, 0.3, 1)",
    drawerMs: 480,
  },
  api: {
    miembros: "/api/miembros",
    medallas: "/api/medallas",
    logros: "/api/logros",
    login: "/api/login",
    otorgar: "/api/otorgar-medalla",
    auditoria: "/api/auditoria",
  },
  tiers: { 1: "Comun", 2: "Raro", 3: "Epico", 4: "Legendario" },
};

export default AppConfig;
