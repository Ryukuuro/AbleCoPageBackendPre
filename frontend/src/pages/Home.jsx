import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Volume2, VolumeX, LogOut } from "lucide-react";
import DataService from "../services/dataService";
import audio from "../audio/TacticalAudioEngine";
import { assetUrl } from "../api";
import { useAuth } from "../context/AuthContext";
import Background from "../components/Background";
import TacticalSearch from "../components/TacticalSearch";
import OrbitalScene from "../components/OrbitalScene";
import MemberDrawer from "../components/MemberDrawer";
import OwnerDashboard from "../components/OwnerDashboard";

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export default function Home() {
  const { auth, isOwner } = useAuth();
  const isNCO = auth?.rol === "oficial";

  const [allMembers, setAllMembers] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [selected, setSelected] = useState(null);
  const [soundOn, setSoundOn] = useState(audio.enabled);
  const [seed, setSeed] = useState(0); // bump to re-roll the orbital selection
  const [motm, setMotm] = useState(null);

  const loadAll = useCallback(async () => {
    try { setAllMembers(await DataService.getMiembros({ limit: 100 })); } catch { setAllMembers([]); }
  }, []);
  const loadCatalog = useCallback(async () => {
    try { setCatalog(await DataService.getMedallas()); } catch { setCatalog([]); }
  }, []);
  const loadMotm = useCallback(async () => {
    try { setMotm(await DataService.getMiembroDelMes()); } catch { setMotm(null); }
  }, []);

  useEffect(() => { loadAll(); loadCatalog(); loadMotm(); }, [loadAll, loadCatalog, loadMotm]);

  // Procedural: pick 10 random operatives each page load / re-roll.
  const orbital = useMemo(() => shuffle(allMembers).slice(0, 10), [allMembers, seed]); // eslint-disable-line
  // Featured "Miembro del Mes": owner-chosen (from backend) else most decorated.
  const featured = motm || allMembers[0] || null;
  const totalMedals = allMembers.reduce((acc, m) => acc + Number(m.total_medallas || 0), 0);

  const toggleSound = () => {
    const on = !soundOn;
    audio.setEnabled(on); setSoundOn(on); if (on) audio.playClick();
  };

  // Owner: hide the orbital engine entirely, show the admin dashboard.
  if (isOwner) {
    return (
      <div>
        <Background />
        <OwnerDashboard />
      </div>
    );
  }

  return (
    <div className={isNCO ? "has-banner" : ""}>
      <Background />
      {isNCO && <div className="nco-banner" data-testid="nco-banner">PERFIL DE NCO</div>}

      <TacticalSearch members={allMembers} onSelect={setSelected} />

      <header className="topbar topbar--right">
        <div className="topbar__spacer" />
        <div className="topbar__actions">
          <button className="icon-btn" onClick={toggleSound} title="Audio tactico" data-testid="sound-toggle">
            {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          {auth ? (
            <>
              <span className="role-badge" data-testid="role-badge">{auth.rol}</span>
              <LogoutButton />
            </>
          ) : (
            <Link to="/login" className="ghost-link" data-testid="access-link">acceso oficiales</Link>
          )}
        </div>
      </header>

      <div className="fade-up">
        <OrbitalScene
          members={orbital}
          featured={featured}
          onSelect={setSelected}
          totalMembers={allMembers.length}
          totalMedals={totalMedals}
        />
      </div>

      <MemberDrawer
        member={selected}
        catalog={catalog}
        onClose={() => setSelected(null)}
        onChanged={() => { loadAll(); loadMotm(); setSeed((s) => s + 1); }}
      />

      <a
        href="https://discord.com/invite/XD8ty3egtS"
        target="_blank"
        rel="noreferrer"
        className="floating-link floating-link--left"
        data-testid="community-link"
      >
        <img src={assetUrl("/api/uploads/discord-mark.png")} alt="Discord" className="floating-link__icon" />
        <span>Únete a nosotros</span>
      </a>

      <Link to="/comunidad" className="floating-link floating-link--right" data-testid="about-link">
        <span>Quienes somos</span>
      </Link>
    </div>
  );
}

// tiny inline logout button using the auth context
function LogoutButton() {
  const { logout } = useAuth();
  return (
    <button className="icon-btn" onClick={() => { logout(); audio.playClick(); }} title="Cerrar sesion" data-testid="logout-btn">
      <LogOut size={18} />
    </button>
  );
}
