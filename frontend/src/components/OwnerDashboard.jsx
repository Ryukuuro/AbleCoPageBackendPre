import React, { useCallback, useEffect, useState } from "react";
import { Trash2, Hammer, UserPlus, ScrollText, LogOut, Terminal, Edit3, X, Star } from "lucide-react";
import DataService from "../services/dataService";
import audio from "../audio/TacticalAudioEngine";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { AppConfig } from "../config";
import { TIER_OPTIONS } from "../tierSystem";

const UNIDADES = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Soar", "Recon", "HQSec"];
const CATEGORIAS = ["Tirador", "Medico", "Liderazgo", "Campaña", "Especial"];
const MARCOS = ["Bronce", "Plata", "Oro", "Platino"];
const EFECTOS = ["Ninguno", "Brillo", "Fuego"];

// Owner "Alto Mando" dashboard — sober terminal-style admin. The 3D orbital
// engine is intentionally hidden for this role.
export default function OwnerDashboard() {
  const { auth, logout } = useAuth();
  const { push } = useToast();
  const [members, setMembers] = useState([]);
  const [medals, setMedals] = useState([]);
  const [audit, setAudit] = useState([]);
  const [busy, setBusy] = useState(false);
  const [editMedal, setEditMedal] = useState(null);
  const [editMedalFile, setEditMedalFile] = useState(null);
  const [motmId, setMotmId] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [m, md] = await Promise.all([
        DataService.getMiembros({ limit: 100 }),
        DataService.getMedallas(),
      ]);
      setMembers(m);
      setMedals(md);
      try { const cur = await DataService.getMiembroDelMes(); setMotmId(cur?.id ? String(cur.id) : ""); } catch {}
      try { setAudit(await DataService.getAuditoria()); } catch {}
    } catch {
      push("Error cargando datos", "error");
    }
  }, [push]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const submitMedal = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await DataService.createMedal(new FormData(e.target));
      audio.playAward();
      push("Medalla forjada");
      e.target.reset();
      loadAll();
    } catch (err) {
      audio.playError();
      push(err.response?.data?.error || "Error al forjar", "error");
    } finally { setBusy(false); }
  };

  const submitMember = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await DataService.createMember(new FormData(e.target));
      audio.playClick();
      push("Operativo registrado");
      e.target.reset();
      loadAll();
    } catch (err) {
      audio.playError();
      push(err.response?.data?.error || "Error al registrar", "error");
    } finally { setBusy(false); }
  };

  const delMedal = async (id) => {
    if (!window.confirm("Borrar esta medalla del catalogo?")) return;
    await DataService.deleteMedal(id); push("Medalla eliminada"); loadAll();
  };
  const saveMedalEdit = async () => {
    try {
      await DataService.updateMedal(editMedal.id, {
        nombre: editMedal.nombre,
        categoria: editMedal.categoria,
        marco: editMedal.marco,
        efecto: editMedal.efecto,
        tier: String(editMedal.tier),
        descripcion: editMedal.descripcion || "",
      });
      if (editMedalFile) await DataService.updateMedalImage(editMedal.id, editMedalFile);
      audio.playClick();
      push("Medalla actualizada");
      setEditMedal(null);
      setEditMedalFile(null);
      loadAll();
    } catch (err) {
      audio.playError();
      push(err.response?.data?.error || "Error al actualizar", "error");
    }
  };

  const changeMotm = async (id) => {
    setMotmId(id);
    try {
      await DataService.setMiembroDelMes(id || null);
      audio.playClick();
      push(id ? "Miembro del Mes fijado" : "Miembro del Mes en automatico");
    } catch {
      audio.playError();
      push("Error al fijar Miembro del Mes", "error");
    }
  };
  const delMember = async (id) => {
    if (!window.confirm("Dar de baja a este operativo?")) return;
    await DataService.deleteMember(id); push("Operativo dado de baja"); loadAll();
  };

  return (
    <div className="owner-dash" data-testid="owner-dashboard">
      <header className="owner-bar">
        <div className="owner-brand">
          <img src={AppConfig.assets.logo} alt="logo" />
          <div>
            <div className="owner-brand__name">ALTO MANDO // PUESTO DE MANDO</div>
            <div className="owner-brand__sub mono"><Terminal size={10} style={{ verticalAlign: "-1px" }} /> {AppConfig.unit.name} · SESION: {auth?.usuario}</div>
          </div>
        </div>
        <button className="btn btn--ghost btn--mini" onClick={() => { logout(); audio.playClick(); }} data-testid="owner-logout">
          <LogOut size={13} style={{ verticalAlign: "-2px", marginRight: 6 }} />Cerrar sesion
        </button>
      </header>

      <div className="owner-grid">
        <form className="owner-panel" onSubmit={submitMedal} data-testid="medal-form">
          <h3><Hammer size={15} /> Forjar condecoracion</h3>
          <div className="field"><label>Nombre</label><input name="nombre" required placeholder="Tirador de Elite" data-testid="medal-nombre" /></div>
          <div className="inline-row" style={{ marginBottom: 12 }}>
            <div className="field"><label>Categoria</label><select name="categoria" required data-testid="medal-categoria">{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select></div>
            <div className="field"><label>Tier</label><select name="tier" required defaultValue="1" data-testid="medal-tier">{TIER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
          </div>
          <div className="inline-row" style={{ marginBottom: 12 }}>
            <div className="field"><label>Marco</label><select name="marco" data-testid="medal-marco">{MARCOS.map((m) => <option key={m}>{m}</option>)}</select></div>
            <div className="field"><label>Efecto</label><select name="efecto" data-testid="medal-efecto">{EFECTOS.map((m) => <option key={m}>{m}</option>)}</select></div>
          </div>
          <div className="field"><label>Imagen (max 5MB)</label><input type="file" name="imagen" accept="image/*" required data-testid="medal-imagen" /></div>
          <div className="field"><label>Descripcion / Lore</label><textarea name="descripcion" placeholder="Historia y significado de la condecoracion..." data-testid="medal-descripcion" /></div>
          <button className="btn btn--primary btn--block" disabled={busy} data-testid="medal-submit">Forjar</button>
        </form>

        <form className="owner-panel" onSubmit={submitMember} data-testid="member-form">
          <h3><UserPlus size={15} /> Registrar operativo</h3>
          <div className="field"><label>Callsign / Nombre</label><input name="nombre" required placeholder="VORTEX-1" data-testid="member-nombre" /></div>
          <div className="inline-row" style={{ marginBottom: 12 }}>
            <div className="field"><label>Rango</label><input name="rango" required placeholder="Capitan (O-3)" data-testid="member-rango" /></div>
            <div className="field"><label>Unidad</label><select name="unidad" required data-testid="member-unidad">{UNIDADES.map((u) => <option key={u}>{u}</option>)}</select></div>
          </div>
          <div className="field"><label>Foto (opcional)</label><input type="file" name="foto" accept="image/*" data-testid="member-foto" /></div>
          <button className="btn btn--primary btn--block" disabled={busy} data-testid="member-submit">Registrar</button>
        </form>

        <div className="owner-panel" data-testid="motm-panel">
          <h3><Star size={15} /> Miembro del Mes</h3>
          <div className="field">
            <label>Operativo destacado en el nucleo</label>
            <select value={motmId} onChange={(e) => changeMotm(e.target.value)} data-testid="motm-select">
              <option value="">Automatico (mas condecorado)</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.nombre} · {m.rango}</option>)}
            </select>
          </div>
          <p className="medal-empty" style={{ margin: 0 }}>Aparece en el reverso del nucleo central para todos los visitantes.</p>
        </div>

        <div className="owner-panel">
          <h3><Trash2 size={15} /> Catalogo ({medals.length})</h3>
          {medals.length === 0 && <p className="medal-empty">Sin medallas.</p>}
          {medals.map((m) => (
            <div className="list-row" key={m.id} data-testid={`forja-medal-${m.id}`}>
              <span>{m.nombre} <small>{m.categoria} · T{m.tier}</small></span>
              <span style={{ display: "flex", gap: 6 }}>
                <button className="btn btn--ghost btn--mini" onClick={() => { audio.playClick(); setEditMedal({ ...m }); setEditMedalFile(null); }} data-testid={`edit-medal-${m.id}`}><Edit3 size={12} /></button>
                <button className="btn btn--danger btn--mini" onClick={() => delMedal(m.id)} data-testid={`del-medal-${m.id}`}><Trash2 size={12} /></button>
              </span>
            </div>
          ))}
          <h3 style={{ marginTop: 20 }}>Operativos ({members.length})</h3>
          {members.map((m) => (
            <div className="list-row" key={m.id} data-testid={`forja-member-${m.id}`}>
              <span>{m.nombre} <small>{m.rango} · {m.unidad}</small></span>
              <button className="btn btn--danger btn--mini" onClick={() => delMember(m.id)} data-testid={`del-member-${m.id}`}><Trash2 size={12} /></button>
            </div>
          ))}
        </div>

        <div className="owner-panel">
          <h3><ScrollText size={15} /> Auditoria</h3>
          {audit.length === 0 && <p className="medal-empty">Sin eventos.</p>}
          {audit.slice(0, 40).map((a) => (
            <div className="list-row" key={a.id}>
              <span><b className="mono" style={{ color: "var(--gold)", fontSize: 10 }}>{a.accion}</b><br /><small>{a.detalles}</small></span>
              <small>{a.usuario || "sys"}</small>
            </div>
          ))}
        </div>
      </div>

      {editMedal && (
        <div className="modal-center" onClick={() => setEditMedal(null)} data-testid="edit-medal-modal">
          <div className="glass modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="icon-btn modal-close" onClick={() => setEditMedal(null)} data-testid="edit-medal-close"><X size={16} /></button>
            <h3><Edit3 size={14} /> Editar condecoracion</h3>
            <div className="field"><label>Nombre</label>
              <input value={editMedal.nombre || ""} onChange={(e) => setEditMedal({ ...editMedal, nombre: e.target.value })} data-testid="edit-medal-nombre" /></div>
            <div className="inline-row" style={{ marginBottom: 14 }}>
              <div className="field"><label>Categoria</label>
                <select value={editMedal.categoria || "Campaña"} onChange={(e) => setEditMedal({ ...editMedal, categoria: e.target.value })} data-testid="edit-medal-categoria">
                  {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
                </select></div>
              <div className="field"><label>Tier</label>
                <select value={String(editMedal.tier)} onChange={(e) => setEditMedal({ ...editMedal, tier: e.target.value })} data-testid="edit-medal-tier">
                  {TIER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select></div>
            </div>
            <div className="inline-row" style={{ marginBottom: 14 }}>
              <div className="field"><label>Marco</label>
                <select value={editMedal.marco || "Bronce"} onChange={(e) => setEditMedal({ ...editMedal, marco: e.target.value })} data-testid="edit-medal-marco">
                  {MARCOS.map((m) => <option key={m}>{m}</option>)}
                </select></div>
              <div className="field"><label>Efecto</label>
                <select value={editMedal.efecto || "Ninguno"} onChange={(e) => setEditMedal({ ...editMedal, efecto: e.target.value })} data-testid="edit-medal-efecto">
                  {EFECTOS.map((m) => <option key={m}>{m}</option>)}
                </select></div>
            </div>
            <div className="field"><label>Descripcion / Lore</label>
              <textarea value={editMedal.descripcion || ""} onChange={(e) => setEditMedal({ ...editMedal, descripcion: e.target.value })} data-testid="edit-medal-descripcion" /></div>
            <div className="field"><label>Reemplazar imagen (opcional)</label>
              <input type="file" accept="image/*" onChange={(e) => setEditMedalFile(e.target.files?.[0] || null)} data-testid="edit-medal-imagen" /></div>
            <button className="btn btn--primary btn--block" onClick={saveMedalEdit} data-testid="edit-medal-save">Guardar cambios</button>
          </div>
        </div>
      )}
    </div>
  );
}
