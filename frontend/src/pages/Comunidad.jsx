import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { assetUrl } from "../api";
import Background from "../components/Background";

export default function Comunidad() {
  return (
    <div className="comunidad-page">
      <Background />
      <Link to="/" className="comunidad__back" data-testid="back-home">
        <ArrowLeft size={16} />
        <span>Volver al inicio</span>
      </Link>

      <div className="comunidad__card">
        <div className="comunidad__eyebrow">Able Company</div>
        <h1>Quienes somos</h1>
        <p>
          Somos una comunidad táctica, operativa y de camaradería. Aquí compartimos
          historias, reconocimientos, eventos y el espíritu de servicio que define a
          Able Company.
        </p>
        <p>
          Nuestra idea es crecer como unidad, mantener la disciplina y destacar por
          el trabajo en equipo, la preparación y el respeto entre todos los miembros.
        </p>
        <div className="comunidad__actions">
          <a
            href="https://discord.com/invite/XD8ty3egtS"
            target="_blank"
            rel="noreferrer"
            className="comunidad__discord"
          >
            <img src={assetUrl("/api/uploads/discord-mark.png")} alt="Discord" className="comunidad__discord-icon" />
            <MessageCircle size={18} />
            <span>Únete a Discord</span>
          </a>
        </div>
      </div>
    </div>
  );
}
