import logoTextoImg from '../assets/la-planchita2.png';
import { getMenuForRole } from '../config/menuConfig';
import '../styles/sidebar.css';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function Sidebar({
  employee,
  activeModule,
  onSelectModule,
  onLogout,
  isOpen = false,
  onClose,
}) {
  const menuItems = getMenuForRole(employee?.role);

  const handleSelect = (moduleId) => {
    onSelectModule(moduleId);
    if (onClose) onClose();
  };

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}
        aria-label="Menú principal"
      >
        <div className="sidebar-brand">
          <img
            src={logoTextoImg}
            alt="La Planchita Express"
            className="sidebar-logo-img"
          />
          <span className="sidebar-brand-tag">Sistema Interno POS</span>
        </div>

        <div className="sidebar-user">
          <div className="sidebar-avatar" aria-hidden="true">
            {getInitials(employee?.name)}
          </div>
          <div className="sidebar-user-info">
            <p className="sidebar-user-name" title={employee?.name}>
              {employee?.name || 'Empleado'}
            </p>
            <span className="sidebar-role-badge">
              {employee?.role || 'Sin rol'}
            </span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <p className="sidebar-section-label">Módulos</p>
          <ul className="sidebar-menu">
            {menuItems.map((item) => {
              const isActive = activeModule === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`sidebar-link ${isActive ? 'sidebar-link--active' : ''}`}
                    onClick={() => handleSelect(item.id)}
                    title={item.description}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="sidebar-link-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="sidebar-link-text">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-logout-btn"
            onClick={onLogout}
          >
            Cerrar sesión
          </button>
          <span className="sidebar-version">v0.2.0-alpha</span>
        </div>
      </aside>
    </>
  );
}