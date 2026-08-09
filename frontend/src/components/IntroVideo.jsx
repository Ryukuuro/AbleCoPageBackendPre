import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import audio from "../audio/TacticalAudioEngine";
import { AppConfig } from "../config";

export default function IntroVideo({ onFinish }) {
  const videoRef = useRef(null);
  const [needsTap, setNeedsTap] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [muted, setMuted] = useState(true);
  const finishedRef = useRef(false);

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setExiting(true);
    setTimeout(() => onFinish(), 700);
  };

  const startPlayback = () => {
    const v = videoRef.current;
    if (!v) return;

    v.muted = muted;
    v.preload = "auto";
    if (v.readyState >= 2) {
      const playPromise = v.play();
      if (playPromise?.catch) {
        playPromise.catch(() => setNeedsTap(true));
      }
      return;
    }

    const playPromise = v.play();
    if (playPromise?.catch) {
      playPromise.catch(() => setNeedsTap(true));
    }
  };

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const handleCanPlay = () => startPlayback();
    const timer = window.setTimeout(startPlayback, 120);

    v.addEventListener("canplay", handleCanPlay);
    v.addEventListener("loadedmetadata", handleCanPlay);

    return () => {
      clearTimeout(timer);
      v.removeEventListener("canplay", handleCanPlay);
      v.removeEventListener("loadedmetadata", handleCanPlay);
    };
  }, [muted]);

  const handleTap = () => {
    audio._ensureCtx();
    setNeedsTap(false);
    startPlayback();
  };

  const toggleSound = (e) => {
    e.stopPropagation();
    audio._ensureCtx();
    const v = videoRef.current;
    const next = !muted;
    setMuted(next);
    if (v) {
      v.muted = next;
      if (!next) {
        v.volume = 1;
        startPlayback();
      }
    }
  };

  return (
    <div className={`intro ${exiting ? "is-exit" : ""}`} data-testid="intro-overlay">
      <video
        ref={videoRef}
        src={AppConfig.assets.intro}
        muted
        autoPlay
        playsInline
        onEnded={finish}
        data-testid="intro-video"
      />
      {needsTap && (
        <div className="intro__tap" onClick={handleTap} data-testid="intro-tap">
          
        </div>
      )}
      <button className="intro__sound" onClick={toggleSound} data-testid="intro-sound">
        {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        <span>{muted ? "Activar sonido" : "Silenciar"}</span>
      </button>
      <button className="intro__skip" onClick={finish} data-testid="intro-skip">
        Saltar intro
      </button>
    </div>
  );
}
