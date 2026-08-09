import React, { useEffect, useRef, useState } from "react";
import { X, Shield, ChevronLeft, Award, Edit3, Trash2, Save, Camera, Crosshair, Medal, History } from "lucide-react";
import { assetUrl } from "../api";
import DataService from "../services/dataService";
import audio from "../audio/TacticalAudioEngine";
import MedalEmblem from "./MedalEmblem";
import PhotoViewer from "./PhotoViewer";
import { getTier, playTierSound } from "../tierSystem";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

// === INYECCIÓN DEL PROYECTOR VFX ===
import RealisticVFX from "./RealisticVFX"; 

const UNIDADES = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Soar", "Recon", "HQSec"];

export default function MemberDrawer({ member, catalog, onClose, onChanged }) {
  const { isStaff, isOwner } = useAuth();
  const { push } = useToast();
  const [data, setData] = useState(member);
  const [medals, setMedals] = useState([]);
  const [detail, setDetail] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ nombre: "", rango: "", unidad: "Alpha" });
  const [awardId, setAwardId] = useState("");
  const [motivoDraft, setMotivoDraft] = useState("");
  const [photoBust, setPhotoBust] = useState("");
  const [photoOpen, setPhotoOpen] = useState(false);
  const fileRef = useRef(null);

  const open = !!member;

  useEffect(() => {
    if (member) {
      setData(member);
      setForm({ nombre: member.nombre, rango: member.rango, unidad: member.unidad || "Alpha" });
      setEditing(false);
      setDetail(null);
      setPhotoBust("");
      loadMedals(member.id);
    }
  }, [member]);

  const loadMedals = async (id) => {
    try { setMedals(await DataService.getMemberMedals(id)); } catch { setMedals([]); }
  };

  const saveEdit = async () => {
    try {
      await DataService.updateMember(data.id, form);
      audio.playClick(); push("Expediente actualizado"); setEditing(false);
      setData({ ...data, ...form }); onChanged?.();
    } catch { audio.playError(); push("Error al actualizar", "error"); }
  };

  const onPickPhoto = () => fileRef.current?.click();
  const onPhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { foto_url } = await DataService.updateMemberPhoto(data.id, file);
      audio.playClick(); push("Foto actualizada");
      setData({ ...data, foto_url }); setPhotoBust(`?t=${Date.now()}`); onChanged?.();
    } catch { audio.playError(); push("Error al subir foto", "error"); }
    finally { if (fileRef.current) fileRef.current.value = ""; }
  };

  const deleteMember = async () => {
    if (!window.confirm("Dar de baja a este operativo definitivamente?")) return;
    try { await DataService.deleteMember(data.id); push("Operativo dado de baja"); onChanged?.(); onClose(); }
    catch { audio.playError(); push("Error al dar de baja", "error"); }
  };

  const award = async () => {
    if (!awardId) return;
    try {
      await DataService.awardMedal({ miembro_id: data.id, medalla_id: awardId, motivo: "" });
      const med = catalog.find((c) => String(c.id) === String(awardId));
      if (med && Number(med.tier) >= 3) audio.playAward(); else audio.playClick();
      push("Condecoracion otorgada"); setAwardId(""); loadMedals(data.id); onChanged?.();
    } catch { audio.playError(); push("Error al otorgar", "error"); }
  };

  const openDetail = (m) => {
    playTierSound(m.tier);
    setDetail(m); setMotivoDraft(m.motivo || "");
  };

  const saveMotivo = async () => {
    try { await DataService.updateMotivo(detail.logro_id, motivoDraft); audio.playClick(); push("Motivo actualizado"); loadMedals(data.id); }
    catch { audio.playError(); push("Error al guardar motivo", "error"); }
  };

  const retire = async () => {
    if (!window.confirm("Retirar esta condecoracion del expediente?")) return;
    try { await DataService.retireMedal(detail.logro_id); push("Condecoracion retirada"); setDetail(null); loadMedals(data.id); onChanged?.(); }
    catch { audio.playError(); push("Error al retirar", "error"); }
  };

  if (!data) return null;
  const foto = data.foto_url ? assetUrl(data.foto_url) + photoBust : "";
  const maxTier = medals.reduce((a, m) => Math.max(a, Number(m.tier || 0)), 0);
  const combatIndex = medals.reduce((a, m) => a + Number(m.tier || 0), 0);
  const history = [...medals].sort((a, b) => new Date(b.fecha || 0) - new Date(a.fecha || 0));

  return (
    <>
      {open && <div className="overlay" onClick={onClose} data-testid="drawer-overlay" />}
      <aside className={`drawer ${open ? "is-open" : ""}`} data-testid="member-drawer">
        <button className="icon-btn drawer__close" onClick={onClose} data-testid="drawer-close"><X size={18} /></button>

        <div className="drawer__head">
          <div className="drawer__photo-wrap">
            {foto ? (
              <button className="drawer__photo-btn" type="button" onClick={() => setPhotoOpen(true)} aria-label={`Ampliar foto de ${data.nombre}`}>
                <img className="drawer__photo" src={foto} alt={data.nombre} />
              </button>
            ) : (
              <div className="drawer__photo drawer__photo--fallback"><Shield size={34} /></div>
            )}
            {isStaff && (
              <button className="photo-edit-btn" onClick={onPickPhoto} title="Cambiar foto" data-testid="btn-edit-photo"><Camera size={14} /></button>
            )}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPhotoChange} data-testid="photo-input" />
          </div>
          <div>
            <div className="drawer__name" data-testid="drawer-name">{data.nombre}</div>
            <div className="drawer__rank">{data.rango}</div>
            <span className="unit-badge">{data.unidad || "Sin unidad"}</span>
          </div>
        </div>

        <div className="drawer__body">
          {/* Combat stats */}
          <div className="section-title"><Crosshair size={12} /> Estadisticas de combate</div>
          <div className="combat-stats" data-testid="combat-stats">
            <div className="combat-stat"><b>{medals.length}</b><span>Condecoraciones</span></div>
            <div className="combat-stat"><b style={{ color: getTier(maxTier).color }}>{maxTier ? `T${maxTier}` : "—"}</b><span>Rareza max</span></div>
            <div className="combat-stat"><b>{combatIndex}</b><span>Indice combate</span></div>
            <div className="combat-stat"><b>{data.unidad || "—"}</b><span>Unidad</span></div>
          </div>

          {isStaff && (
            <div className="staff-strip">
              <button className="btn btn--ghost btn--mini" onClick={() => setEditing((e) => !e)} data-testid="btn-edit-toggle">
                <Edit3 size={13} style={{ verticalAlign: "-2px", marginRight: 6 }} />Editar perfil
              </button>
              {isOwner && (
                <button className="btn btn--danger btn--mini" onClick={deleteMember} data-testid="btn-delete-member">
                  <Trash2 size={13} style={{ verticalAlign: "-2px", marginRight: 6 }} />Dar de baja
                </button>
              )}
            </div>
          )}

          {editing && (
            <div style={{ marginTop: 16 }} data-testid="edit-form">
              <div className="field"><label>Callsign / Nombre</label>
                <input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} data-testid="edit-nombre" /></div>
              <div className="inline-row" style={{ marginBottom: 14 }}>
                <div className="field"><label>Rango</label><input value={form.rango} onChange={(e) => setForm({ ...form, rango: e.target.value })} data-testid="edit-rango" /></div>
                <div className="field"><label>Unidad</label>
                  <select value={form.unidad} onChange={(e) => setForm({ ...form, unidad: e.target.value })} data-testid="edit-unidad">
                    {UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select></div>
              </div>
              <button className="btn btn--primary btn--block" onClick={saveEdit} data-testid="btn-save-edit">Guardar cambios</button>
            </div>
          )}

          {isStaff && (
            <>
              <div className="section-title"><Award size={12} /> Otorgar condecoracion</div>
              <div className="inline-row">
                <div className="field">
                  <select value={awardId} onChange={(e) => setAwardId(e.target.value)} data-testid="award-select">
                    <option value="">Selecciona medalla...</option>
                    {catalog.map((c) => <option key={c.id} value={c.id}>{c.nombre} (Tier {c.tier})</option>)}
                  </select>
                </div>
                <button className="btn btn--primary" onClick={award} disabled={!awardId} data-testid="btn-award"><Award size={14} style={{ verticalAlign: "-2px" }} /></button>
              </div>
            </>
          )}

          <div className="section-title"><Medal size={12} /> Biblioteca de medallas ({medals.length})</div>
          {medals.length === 0 ? (
            <p className="medal-empty" data-testid="no-medals">Sin condecoraciones registradas.</p>
          ) : (
            <div className="medal-grid" data-testid="medal-grid">
              {medals.map((m) => (
                <div className="medal-cell" key={m.logro_id} onClick={() => openDetail(m)} data-testid={`medal-${m.logro_id}`}>
                  
{/* === ENVOLTORIO TÁCTICO PARA EL EFECTO EN LA CUADRÍCULA === */}
<div style={{ position: 'relative', overflow: 'visible' }}>
  <MedalEmblem src={assetUrl(m.imagen_thumb)} tier={m.tier} size="thumb" alt={m.nombre} />
  
  {/* Cortamos la energía de los proyectores de fondo si hay un detalle abierto */}
  {!detail && <RealisticVFX tier={m.tier} />}
</div>

                  <p>{m.nombre}</p>
                </div>
              ))}
            </div>
          )}

        </div>

        {detail && (
          <div className="medal-detail" data-testid="medal-detail">
            <button className="btn btn--ghost btn--mini" onClick={() => setDetail(null)} data-testid="medal-detail-back"><ChevronLeft size={14} style={{ verticalAlign: "-2px" }} /> Volver</button>
            
            {/* === ENVOLTORIO TÁCTICO PARA EL EFECTO EN EL DETALLE GRANDE === */}
            <div style={{ position: 'relative', width: 'fit-content', margin: '0 auto' }}>
              <MedalEmblem src={assetUrl(detail.imagen_full)} tier={detail.tier} size="detail" alt={detail.nombre} />
              <RealisticVFX tier={detail.tier} />
            </div>

            <div style={{ textAlign: "center", fontSize: 20, fontWeight: 800 }}>{detail.nombre}</div>
            <div style={{ textAlign: "center", margin: "8px 0 4px" }}>
              <span className="tier-badge" style={{ "--tfx-color": getTier(detail.tier).color }} data-testid="tier-badge">
                {getTier(detail.tier).emoji} Tier {detail.tier} · {getTier(detail.tier).name}
              </span>
            </div>
            <div className="detail-line"><span>Categoria</span><span>{detail.categoria}</span></div>
            <div className="detail-line"><span>Rareza</span><span style={{ color: getTier(detail.tier).color }} data-testid="detail-rareza">{getTier(detail.tier).emoji} Tier {detail.tier} · {getTier(detail.tier).name}</span></div>
            <div className="detail-line"><span>Marco</span><span>{detail.marco || "—"}</span></div>
            <div className="detail-line"><span>Otorgada</span><span>{detail.fecha ? new Date(detail.fecha).toLocaleDateString() : "—"}</span></div>
            {detail.descripcion ? (
              <div className="medal-lore" data-testid="medal-lore">
                <div className="section-title">Lore</div>
                <p>{detail.descripcion}</p>
              </div>
            ) : null}
            {isStaff ? (
              <>
                <div className="section-title">Motivo de la condecoracion</div>
                <textarea value={motivoDraft} onChange={(e) => setMotivoDraft(e.target.value)} placeholder="Escribe el motivo..." data-testid="motivo-textarea" />
                <div className="staff-strip">
                  <button className="btn btn--primary btn--mini" onClick={saveMotivo} data-testid="btn-save-motivo"><Save size={13} style={{ verticalAlign: "-2px", marginRight: 6 }} />Guardar</button>
                  <button className="btn btn--danger btn--mini" onClick={retire} data-testid="btn-retire-medal"><Trash2 size={13} style={{ verticalAlign: "-2px", marginRight: 6 }} />Retirar</button>
                </div>
              </>
            ) : (
              <p className="detail-motivo">"{detail.motivo || "Por valor y servicio destacado."}"</p>
            )}
          </div>
        )}
      </aside>
      <PhotoViewer src={foto || ""} alt={data.nombre} open={photoOpen} onClose={() => setPhotoOpen(false)} />
    </>
  );
}