import { useState, useEffect } from "react";
import Toastify from "toastify-js";
import "toastify-js/src/toastify.css";
import {
    authenticateEmployee,
    initEmployeeSession,
} from '../services/authService';
import '../styles/login.css';

function showToast(text, type = "info") {
    const fondos = {
        success: "linear-gradient(135deg, #059669, #10b981)",
        error: "linear-gradient(135deg, #9e1b1e, #e52521)",
        warning: "linear-gradient(135deg, #d97706, #f59e0b)",
        info: "linear-gradient(135deg, #023e8a, #0077b6)",
    };

    toastify({
        text: texto,
        duration: 3200,
        gravity: "top",
        position: "right",
        close: true,
        style: {
            background: fondos[type] || fondos.info,
            borderRadius: "10px",
            fontweight: "600",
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
        initEmployeeFromJSON().catch(() => {
            ShowToast("Error al inicializar la lista de empleados.", "error");
        });
    }, []);
    const fullFastAccess = (user, pass, label) => {
        setUser(user);
        setPassword(pass);
        showToast|(`Credenciales de ${label} cargadas.`, "info");
    };
    const handleSumit = async (e) => {
        e.preventDefault();
        if (!user,trim() || !password.trim()) {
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
                    <div className="brand-header-logo" aria-hidden="true">
                        <svg width="42" height="42" viewBox="0 0 64 64" fill="none">
                            <path
                                d="M12 44H54L46 22C44 17 39 14 33 14H22V20H33C36 20 39 22 40 25L41 28H24C16 28 12 34 12 44Z"
                                fill="#E52521"
                                stroke="#FFD000"
                                strokeWidth="3"
                                strokeLinejoin="round"
                                />
                            <circle cx="26" cy="36" r="2.5" fill="#FFFFFF" />
                            <circle cx="34" cy="36" r="2.5" fill="#FFFFFF" />
                            <path
                                d="M26 40C28 42 32 42 34 40"
                                stroke="#FFD000"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                            />
                        </svg>
                    </div>
                    <h1 className="brand-title">La Planchita</h1>
                    <p className="brand-subtitle">Express</p>
                    <span className="brand-tag">Sistema Interno POS y Administración</span>
                </header>
                <form onSubmit={handleSubmit} noValidate>
                    <div className="form-group">
                        <label htmlFor="user">Usuario: <span className="required-star">*</span></label>
                        <div className="input-wrapper">
                            <input
                                id="user"
                                type="text"
                                value={user}
                                onChange={(e) => setUser(e.target.value)}
                                placeholder="Ingrese su usuario"
                                autocomplete="username"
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
                                type="{showPass ? 'text' : 'password'}"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Ingrese su contraseña"
                                autocomplete="current-password"
                                required
                            />
                            <button
                                type="button"
                                className="toggle-pass-btn"
                                onclick={() => setShowPass((prev) => !prev)}
                            >
                                {showPass ? "Ocultar" : "Mostrar"}
                            </button>
                        </div>
                    </div>
                    <botton type="submit" className="login-btn" disabled={loading}>
                        {loading ? "Autenticando..." : "Iniciar Sesión"}
                    </botton>
                </form>
            </section>
        </main>
    );
}
