import React, { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import IntroVideo from "./components/IntroVideo";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Forja from "./pages/Forja";
import Comunidad from "./pages/Comunidad";
import audio from "./audio/TacticalAudioEngine";

function AppRoutes() {
  const location = useLocation();
  const [showIntro, setShowIntro] = useState(() => window.location.pathname === "/");

  useEffect(() => {
    if (location.pathname === "/" && !showIntro) {
      audio.startAmbientLoop();
    } else if (location.pathname !== "/") {
      audio.stopAmbientLoop();
    }
  }, [location.pathname, showIntro]);

  const finishIntro = () => {
    setShowIntro(false);
    audio.startAmbientLoop();
  };

  return (
    <>
      {showIntro && <IntroVideo onFinish={finishIntro} />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forja" element={<Forja />} />
        <Route path="/comunidad" element={<Comunidad />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}