import mascotaImg from '../assets/la-planchita.png';
import logoTextoImg from '../assets/la-planchita2.png';
import '../styles/splash.css';

export default function SplashScreen({ employee }) {
  return (
    <div className="splash-wrapper" role="status" aria-live="polite">
      <div className="splash-burble splash-burble-1" />
      <div className="splash-burble splash-burble-2" />
      <div className="splash-burble splash-burble-3" />

      <div className="splash-card">
        <img
          src={mascotaImg}
          alt="Mascota La Planchita Express"
          className="splash-mascota"
        />
        <img
          src={logoTextoImg}
          alt="La Planchita Express"
          className="splash-logo-texto"
        />

        {employee && (
          <p className="splash-greeting">
            Bienvenido, <strong>{employee.name}</strong> ({employee.role})
          </p>
        )}

        <div className="splash-progress-track">
          <div className="splash-progress-bar" />
        </div>

        <span className="splash-status">Preparando espacio de trabajo...</span>
      </div>

      <span className="splash-version">v0.2.0-alpha</span>
    </div>
  );
}