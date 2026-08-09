import React, { useEffect, useMemo, useRef, useState } from "react";
import { Shield, Flame } from "lucide-react";
import audio from "../audio/TacticalAudioEngine";
import { assetUrl } from "../api";
import { AppConfig } from "../config";

// 3D orbital math (per replication spec)
function computePos(radius, tiltX, tiltZ, angleDeg, minDistance = 0) {
  const a = (angleDeg * Math.PI) / 180;
  let x = radius * Math.cos(a);
  let y = 0;
  let z = radius * Math.sin(a);

  if (minDistance > 0) {
    const dist = Math.hypot(x, z);
    if (dist < minDistance) {
      const scale = minDistance / Math.max(dist, 1);
      x *= scale;
      z *= scale;
    }
  }

  const tx = (tiltX * Math.PI) / 180;
  const y1 = y * Math.cos(tx) - z * Math.sin(tx);
  const z1 = y * Math.sin(tx) + z * Math.cos(tx);
  y = y1;
  z = z1;
  const tz = (tiltZ * Math.PI) / 180;
  const x2 = x * Math.cos(tz) - y * Math.sin(tz);
  const y2 = x * Math.sin(tz) + y * Math.cos(tz);
  return { x: x2, y: y2, z };
}

const RINGS = AppConfig.orbit.rings;

const UNIT_GLOW_MAP = {
  alpha: { base: "#f55000", strong: "#f55000" },
  delta: { base: "#1451c2", strong: "#1451c2" },
  recon: { base: "#9826da", strong: "#9826da" },
  soar: { base: "#674103", strong: "#674103" },
  hqsec: { base: "#e2004f", strong: "#e2004f" },
};

function getUnitGlow(unidad) {
  const normalized = (unidad || "").toLowerCase().replace(/[^a-z]/g, "");
  return UNIT_GLOW_MAP[normalized] || { base: "rgba(245,166,35,0.14)", strong: "rgba(245,166,35,0.55)" };
}

export default function OrbitalScene({ members, featured, onSelect, totalMembers, totalMedals }) {
  const satRefs = useRef([]);
  const hoverRef = useRef(null);
  const scaleRef = useRef(1);
  const phaseRef = useRef(0);
  const speedFactorRef = useRef(1);
  const jumpRef = useRef(false);
  const [hovered, setHovered] = useState(null);
  const [flipped, setFlipped] = useState(false);
  const [jumping, setJumping] = useState(false);

  const nodes = useMemo(() => {
    const list = members.slice(0, AppConfig.orbit.satelliteCount);
    const groups = [[], []];
    list.forEach((m, i) => groups[i % 2].push(m));
    const out = [];
    groups.forEach((grp, ring) => {
      const cfg = RINGS[ring];
      const n = grp.length;
      grp.forEach((m, j) => out.push({ member: m, ...cfg, baseAngle: n ? (360 / n) * j + ring * 24 : 0 }));
    });
    return out;
  }, [members]);

  useEffect(() => {
    const computeScale = () => {
      const s = Math.min(window.innerWidth, window.innerHeight) / 1000;
      scaleRef.current = Math.max(0.46, Math.min(1, s));
    };
    computeScale();
    window.addEventListener("resize", computeScale);
    const boostTimer = setTimeout(() => audio.playBoost(), 200);

    let raf;
    let last = performance.now();
    const tick = (now) => {
      const dt = now - last;
      last = now;
      const target = jumpRef.current
        ? AppConfig.orbit.jumpSpeedFactor
        : hoverRef.current !== null
        ? AppConfig.orbit.hoverSlowFactor
        : 1;
      const lerp = jumpRef.current ? 0.25 : 0.12;
      speedFactorRef.current += (target - speedFactorRef.current) * lerp;
      phaseRef.current += dt * speedFactorRef.current;
      const phase = phaseRef.current;
      const sc = scaleRef.current;
      nodes.forEach((node, idx) => {
        const el = satRefs.current[idx];
        if (!el) return;
        const isHover = hoverRef.current === idx;
        const angle = node.baseAngle + node.dir * phase * node.speed;
        const radius = node.radius * sc;
        const centerGuard = 220;
        const pos = computePos(radius, node.tiltX, node.tiltZ, angle, centerGuard);
        const s = (1 + pos.z / 2600) * (isHover ? 1.16 : 1);
        el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, ${pos.z}px) scale(${s})`;
        el.style.opacity = pos.z < -260 ? "0.5" : "1";
        el.style.zIndex = "2500";
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(boostTimer);
      window.removeEventListener("resize", computeScale);
    };
  }, [nodes]);

  const setHover = (idx) => {
    hoverRef.current = idx;
    setHovered(idx);
    if (idx !== null) audio.playHover();
  };

  const jumpTo = (m) => {
    if (jumpRef.current) return;
    audio.playBoost();
    audio.startAmbientLoop();
    jumpRef.current = true;
    setJumping(true);
    hoverRef.current = null;
    setHovered(null);
    setTimeout(() => {
      jumpRef.current = false;
      setJumping(false);
      onSelect(m);
    }, AppConfig.orbit.jumpDurationMs);
  };

  const flip = () => {
    setFlipped((f) => !f);
    audio.playFlip();
  };

  const featFoto = featured ? assetUrl(featured.foto_url) : "";

  return (
    <div className={`scene ${jumping ? "is-warping" : ""}`} data-testid="orbital-scene">
      <div className="warp-flash" />
      <div className="stage">
        <div className="orbit-center">
          <div className="nucleus-outer">
            <div className="nucleus-wrapper" onClick={flip} data-testid="nucleus">
              <div className={`nucleus-flip ${flipped ? "is-flipped" : ""}`}>
                
                {/* === LADO FRONTAL === */}
                <div className="nucleus-face">
                  <div className="nucleus-emblem" style={{ height: "170px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <img 
                      src={AppConfig.assets.logo} 
                      alt="Able Company" 
                      style={{ width: "200px", height: "auto", objectFit: "contain" }} 
                    />
                  </div>
                  <div className="ranger-glow-text" style={{ marginTop: "20px" }}>RANGER DEL MES</div>
                </div>

                {/* === LADO TRASERO (OPERATIVO) === */}
                <div 
                  className="nucleus-face nucleus-face--back" 
                  data-testid="nucleus-back" 
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '16px' }}
                >
                  <div className="ranger-glow-text" style={{ marginBottom: "8px", fontSize: "1rem" }}>RANGER DEL MES</div>
                  
                  {featured ? (
                    <>
                      {featFoto ? (
                        <img 
                          className="motm-photo" 
                          src={featFoto} 
                          alt={featured.nombre} 
                          style={{ width: "90px", height: "90px", borderRadius: "50%", objectFit: "cover", flexShrink: 0, margin: "6px 0" }}
                        />
                      ) : (
                        <div 
                          className="motm-photo motm-photo--fb" 
                          style={{ width: "90px", height: "90px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, margin: "6px 0", backgroundColor: "rgba(255,255,255,0.05)", border: "2px solid #555" }}
                        >
                          <Shield size={40} />
                        </div>
                      )}
                      
                      <div className="motm-name" data-testid="motm-name" style={{ marginTop: "8px", fontSize: "1.4rem", fontWeight: "900", lineHeight: "1" }}>{featured.nombre}</div>
                      <div className="motm-rank" style={{ fontSize: "1rem", color: "#aaa", marginTop: "4px" }}>{featured.rango}</div>
                      
                      <div style={{ marginTop: "10px" }}>
                        <span className="sat-card__unit" style={{ fontSize: "0.9rem", padding: "4px 12px" }}>{featured.unidad || "S/U"}</span>
                      </div>
                    </>
                  ) : (
                    <div className="nucleus-sub">Sin datos</div>
                  )}
                  
                  <div className="nucleus-hint" style={{ marginTop: "auto", fontSize: "0.85rem", opacity: 0.7, paddingBottom: "4px" }}>
                    {totalMembers} ops · {totalMedals} medallas
                  </div>
                </div>
                
              </div>
            </div>
          </div>

          {/* Satellites */}
          {nodes.map((node, idx) => {
            const m = node.member;
            const foto = assetUrl(m.foto_url);
            const glow = getUnitGlow(m.unidad);
            return (
              <div key={m.id} className="satellite" ref={(el) => (satRefs.current[idx] = el)}>
                <div
                  className={`sat-card ${hovered === idx ? "is-hover" : ""}`}
                  style={{ "--sat-glow": glow.base, "--sat-glow-strong": glow.strong }}
                  onMouseEnter={() => setHover(idx)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => jumpTo(m)}
                  onPointerDown={() => jumpTo(m)}
                  data-testid={`satellite-${m.id}`}
                >
                  {Number(m.total_medallas) > 0 && <span className="sat-card__medals">{m.total_medallas}</span>}
                  {Number(m.medalla_rara) >= 4 && <Flame size={13} className="sat-card__tier4" />}
                  {foto ? (
                    <img className="sat-card__photo" src={foto} alt={m.nombre} draggable="false" />
                  ) : (
                    <div className="sat-card__photo sat-card__photo--fallback"><Shield size={30} /></div>
                  )}
                  <div className="sat-card__body">
                    <div className="sat-card__callsign">{m.nombre}</div>
                    <div className="sat-card__rank">{m.rango}</div>
                    <span className="sat-card__unit">{m.unidad || "S/U"}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {members.length === 0 && (
        <div className="empty-state" data-testid="empty-roster">
          <div className="mono">// sin operativos en el sistema</div>
          <p style={{ marginTop: 8 }}>El Alto Mando debe registrar tropas.</p>
        </div>
      )}
    </div>
  );
}