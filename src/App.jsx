import { useState, useEffect } from 'react'
import Toastify from "toastify-js";
import "toastify-js/src/toastify.css";
import Login from './components/login';
import {
  getActiveSession,
  closeActiveSession,
} from './services/authService';

export default function App() {
  const [activeSession, setActiveSession] = useState(null);
  const [CheckingSession, SetCheckingSession] = useState(true);

  useEffect(() => {
    getActiveSession()
    .then((employee) => setActiveSession(employee))
    .finally(() => SetCheckingSession(false));
  }, []);
  const handleLogout = async () => {
    await closeActiveSession();
    setActiveSession(null);
  
    Toastify({
      text: "Sesión cerrada correctamente.",
      duration: 2800,
      gravity: "top",
      position: "right",
      style: {
        background: "linear-gradient(135deg, #023e8a, #0077b6)",
        borderRadius: "10px",
        fontWeight: "600",
      },
    }).showToast();
  };

  if (CheckingSession) {
    return (<p style={{ padding: "2rem", textAlign: "center", fontFamily: "Segoe UI, sans-serif" }}>Cargando Sesión...</p>
    );
  }
  if (!activeSession) {
    return <Login onLoginSuccess={setActiveSession} />;
  }

  return (
    <div style={{ padding: "2rem", fontFamily: "Segoe UI, sans-serif" }}>
      <h2 style={{ color: '#023e8a' }}>Panel Interno - La Planchita Express</h2>
      <p style={{ marginTop: "0.5rem" }}>
        Sesión activa: <strong>{activeSession.name}, ({activeSession.role})</strong> (ID #{activeSession.id_emp})
      </p>
      <button
        onClick={handleLogout}
        style={{
          marginTop: "1.2rem",
          padding: "10px 18px",
          border: "none",
          borderRadius: "8px",
          backgroundColor: "#e52521",
          color: "#fff",
          fontWeight: "bold",
          cursor: "pointer",
        }}
      >
        Cerrar Sesión
      </button>
    </div>
  );
}