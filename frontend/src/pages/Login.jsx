import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api";
import audio from "../audio/TacticalAudioEngine";
import { useAuth } from "../context/AuthContext";
import Background from "../components/Background";

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    audio._ensureCtx();
    try {
      const { data } = await api.post("/api/login", { usuario, password, remember });
      audio.playAward();
      login(data);
      navigate("/");
    } catch (err) {
      audio.playError();
      setError(err.response?.data?.error || "Error de conexion.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Background />
      <div className="login-wrap">
        <form className="glass login-card fade-up" onSubmit={submit} data-testid="login-form">
          <div className="login-emblem"><img src="/logo.png" alt="Able Company" /></div>
          <div className="login-title">Control de Acceso</div>
          <div className="login-sub">// ABLE COMPANY · 1st RANGER BN</div>

          <div className="field">
            <label>Usuario</label>
            <input value={usuario} onChange={(e) => setUsuario(e.target.value)} required autoComplete="username" data-testid="login-usuario" />
          </div>
          <div className="field">
            <label>Contrasena</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" data-testid="login-password" />
          </div>
          <div className="checkbox-row">
            <input id="remember" type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} data-testid="login-remember" />
            <label htmlFor="remember">Mantener sesion iniciada </label>
          </div>

          <button className="btn btn--primary btn--block" type="submit" disabled={loading} data-testid="login-submit">
            {loading ? "Autenticando..." : "Autenticar"}
          </button>
          <div className="login-err" data-testid="login-error">{error}</div>

          <div style={{ textAlign: "center", marginTop: 10 }}>
            <Link to="/" className="ghost-link" data-testid="back-home">volver al salon de la fama</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
