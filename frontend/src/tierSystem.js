import audio from "./audio/TacticalAudioEngine";

// Centralized medal rarity subsystem (Tier 0-7): metadata, colors, audio placeholders.
export const TIERS = {
  0: { name: "Pyle / Novato", emoji: "🤡", color: "#ff5db1", glow: "rgba(255,93,177,0.55)", audio: "/assets/audio/tier_0_honk.mp3" },
  1: { name: "Comun / Basico", emoji: "⚪", color: "#c3ccd8", glow: "rgba(195,204,216,0.40)", audio: "/assets/audio/tier_1_click.mp3" },
  2: { name: "Poco Comun / Mejorado", emoji: "🟢", color: "#4ade80", glow: "rgba(74,222,128,0.45)", audio: "/assets/audio/tier_2_steel.mp3" },
  3: { name: "Raro / Destacado", emoji: "🔵", color: "#38bdf8", glow: "rgba(56,189,248,0.50)", audio: "/assets/audio/tier_3_spark.mp3" },
  4: { name: "Epico / Elite", emoji: "🟣", color: "#a855f7", glow: "rgba(168,85,247,0.55)", audio: "/assets/audio/tier_4_energy.mp3" },
  5: { name: "Mitico / Excepcional", emoji: "🔴", color: "#ef4444", glow: "rgba(239,68,68,0.55)", audio: "/assets/audio/tier_5_mythic.mp3" },
  6: { name: "Exotico / Exclusivo", emoji: "🟡", color: "#f5c518", glow: "rgba(245,197,24,0.60)", audio: "/assets/audio/tier_6_exotic.mp3" },
  7: { name: "Legendario / Maximo", emoji: "👑", color: "#ffd700", glow: "rgba(255,215,0,0.70)", audio: "/assets/audio/tier_7_legendary.mp3" },
};

export const getTier = (t) => {
  const n = Number(t);
  return TIERS[n] || TIERS[1];
};

// Dropdown options for owner forms.
export const TIER_OPTIONS = Object.entries(TIERS).map(([k, v]) => ({
  value: k,
  label: `T${k} ${v.emoji} ${v.name}`,
}));

// Plays the tier's audio placeholder; if the mp3 is missing, falls back to a
// synthetic tone from the tactical engine so there is always audible feedback.
export function playTierSound(t) {
  const tier = getTier(t);
  try {
    const a = new Audio(tier.audio);
    a.volume = 0.5;
    a.play().catch(() => audio.playTier(Number(t)));
  } catch {
    audio.playTier(Number(t));
  }
}
