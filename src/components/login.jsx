import { useState, useEffect } from "react";
import Toastify from "toastify-js";
import "toastify-js/src/toastify.css";
import {
  authenticateEmployee,
  InitEmployeesFromJSON,
} from "../services/authService";
import "../styles/login.css";
import mascotaImg from "../assets/la-planchita.png";
import logoTextoImg from "../assets/la-planchita2.png";

function showToast(text, type = "info") {
  const fondos = {
    success: "linear-gradient(135deg, #059669, #10b981)",
    error: "linear-gradient(135deg, #9e1b1e, #e52521)",
    warning: "linear-gradient(135deg, #d97706, #f59e0b)",
    info: "linear-gradient(135deg, #023e8a, #0077b6)",
  };

  Toastify({
    text,
    duration: 3200,
    gravity: "top",
    position: "right",
    close: true,
    style: {
      background: fondos[type] || fondos.info,
      borderRadius: "10px",
      fontWeight: "600",
      boxShadow: "0 8px 20px rgba(0, 0, 0, 0.2)",
    },
  }).showToast();
}

export default function Login({ onLoginSuccess }) {
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    InitEmployeesFromJSON().catch(() => {
      showToast("Error al inicializar la lista de empleados.", "error");
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user.trim() || !password.trim()) {
      showToast("Por favor, complete todos los campos.", "warning");
      return;
    }

    setLoading(true);
    try {
      const result = await authenticateEmployee(user, password);

      if (!result.ok) {
        showToast(result.mensaje, "error");
        return;
      }

      showToast(`Bienvenido, ${result.employee.name}.`, "success");
      onLoginSuccess(result.employee);
    } catch {
      showToast("Error al autenticar. Intente nuevamente.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-wrapper">
      <span className="version-badge">v0.1.0-alpha</span>
      <div className="burble burble-1" />
      <div className="burble burble-2" />
      <div className="burble burble-3" />
      <div className="burble burble-4" />

      <section className="login-card" aria-label="Inicio de sesión de personal">
        <header className="brand-header">
          <div className="brand-logos">
            <img
              src={mascotaImg}
              alt="Mascota de La Planchita Express"
              className="mascota-img"
            />
            <img
              src={logoTextoImg}
              alt="Logo de La Planchita Express"
              className="logo-texto-img"
            />
          </div>
          <p className="brand-subtitle">Sistema Interno POS y Administración</p>
        </header>

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="user">
              Usuario: <span className="required-star">*</span>
            </label>
            <div className="input-wrapper">
              <input
                id="user"
                type="text"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                placeholder="Ingrese su usuario"
                autoComplete="username"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="password">
              Contraseña: <span className="required-star">*</span>
            </label>
            <div className="input-wrapper">
              <input
                id="password"
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingrese su contraseña"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="toggle-pass-btn"
                onClick={() => setShowPass((prev) => !prev)}
              >
                {showPass ? "Ocultar" : "Mostrar"}
              </button>
            </div>
          </div>

          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? "Autenticando..." : "Iniciar Sesión"}
          </button>
        </form>
      </section>
    </main>
  );
}