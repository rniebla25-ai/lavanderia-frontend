import { useState, useEffect } from 'react';
import Toastify from 'toastify-js';
import 'toastify-js/src/toastify.css';
import Login from './components/login';
import SplashScreen from './components/SplashScreen';
import MainLayout from './components/MainLayout';
import { initAppData } from './services/initDataService';
import {
  getActiveSession,
  closeActiveSession,
} from './services/authService';

export default function App() {
  const [activeEmployee, setActiveEmployee] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [showSplash, setShowSplash] = useState(false);

useEffect(() => {
  Promise.all([initAppData(), getActiveSession()])
    .then(([, employee]) => setActiveEmployee(employee))
    .catch((err) => console.error('Error al inicializar datos locales:', err))
    .finally(() => setCheckingSession(false));
}, []);

  const handleLoginSuccess = (employee) => {
    setActiveEmployee(employee);
    setShowSplash(true);

    setTimeout(() => {
      setShowSplash(false);
    }, 1600);
  };

  const handleLogout = async () => {
    await closeActiveSession();
    setActiveEmployee(null);
    setShowSplash(false);

    Toastify({
      text: 'Sesión cerrada correctamente.',
      duration: 2800,
      gravity: 'top',
      position: 'right',
      style: {
        background: 'linear-gradient(135deg, #023e8a, #0077b6)',
        borderRadius: '10px',
        fontWeight: '600',
      },
    }).showToast();
  };

  if (checkingSession) {
    return <SplashScreen />;
  }

  if (!activeEmployee) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  if (showSplash) {
    return <SplashScreen employee={activeEmployee} />;
  }

  return (
    <MainLayout employee={activeEmployee} onLogout={handleLogout} />
  );
}