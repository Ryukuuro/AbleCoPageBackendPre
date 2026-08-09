import React from "react";
import { useAuth } from "../context/AuthContext";
import { Navigate } from "react-router-dom";
import Background from "../components/Background";
import OwnerDashboard from "../components/OwnerDashboard";

// The owner dashboard now lives at "/". This route stays as a convenience alias.
export default function Forja() {
  const { isOwner } = useAuth();
  if (!isOwner) return <Navigate to="/login" replace />;
  return (
    <div>
      <Background />
      <OwnerDashboard />
    </div>
  );
}
