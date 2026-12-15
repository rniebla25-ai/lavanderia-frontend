import { useState, useEffect } from 'react';
import Toastify from 'toastify-js';
import Sidebar from './Sidebar';
import Modal from './Modal';
import EntregasModule from './EntregasModule';
import AdminAuthModal from './AdminAuthModal';
import FundAmountModal from './FundAmountModal';
import PosModule from './PosModule';
import PlanchadoAdminModule from './PlanchadoAdminModule';
import PlanchadoEmpleadoModule from './PlanchadoEmpleadoModule';
import ClientesModule from './ClientesModule';
import CatalogoModule from './CatalogoModule';
import PersonalModule from './PersonalModule';
import CajaModule from './CajaModule';
import { getDashboardMetrics } from '../services/dashboardService';
import { getMenuForRole } from '../config/menuConfig';
import {
  getActiveShiftForEmployee,
  registerInitialFund,
} from '../services/cashService';
import '../styles/layout.css';

function formatCurrentDate() {
  return new Date().toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function MainLayout({ employee, onLogout }) {
  const allowedModules = getMenuForRole(employee?.role);
  const defaultModule = allowedModules[0]?.id || 'dashboard';

  const [activeModule, setActiveModule] = useState(defaultModule);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // Control de turno, fondo y sesión provisional de Administrador
  const [activeShift, setActiveShift] = useState(null);
  const [showNoFundWarning, setShowNoFundWarning] = useState(false);
  const [showAdminAuthForFund, setShowAdminAuthForFund] = useState(false);
  const [provisionalAdmin, setProvisionalAdmin] = useState(null);

  const normalizedRole = (employee?.role || '').trim().toLowerCase();
  const isEncargado = normalizedRole === 'encargado';
  const requiresFund = isEncargado && !activeShift?.tiene_fondo;

  useEffect(() => {
    if (!employee?.id_emp) return;
    getActiveShiftForEmployee(employee.id_emp)
      .then((shift) => setActiveShift(shift))
      .catch((err) => console.error('Error al consultar turno activo:', err));
  }, [employee?.id_emp]);

// ✅ ASÍ DEBE QUEDAR
  const currentModuleInfo =
    allowedModules.find((item) => item.id === activeModule) || allowedModules[0];
  const quickActions = allowedModules.filter((item) => item.id !== 'dashboard');
  const hasDashboard = allowedModules.some((item) => item.id === 'dashboard');

  const [metrics, setMetrics] = useState({
    notasHoy: 0,
    pendientesEntrega: 0,
    saldoPorCobrar: 0,
    piezasPlanchadasHoy: 0,
    montoDestajoHoy: 0,
  });

  useEffect(() => {
    if (activeModule !== 'dashboard' || !hasDashboard) return;
    getDashboardMetrics()
      .then((data) => setMetrics(data))
      .catch((err) => console.error('Error al cargar KPIs:', err));
  }, [activeModule, hasDashboard]);

  const handleSelectModule = (moduleId) => {
    if (moduleId === 'pos' && requiresFund) {
      setShowNoFundWarning(true);
      return;
    }
    setActiveModule(moduleId);
  };

  const handleStartFundFlow = () => {
    setShowNoFundWarning(false);
    setShowAdminAuthForFund(true);
  };

  const handleAdminAuthorizedForFund = (adminObj) => {
    setShowAdminAuthForFund(false);
    setProvisionalAdmin(adminObj);
  };

  const handleConfirmFundAmount = async (amount) => {
    const updatedShift = await registerInitialFund({
      employee,
      admin: provisionalAdmin,
      amount,
    });
    setActiveShift(updatedShift);
    setProvisionalAdmin(null); // Cierra la sesión provisional del Admin

    Toastify({
      text: `Fondo de $${amount.toFixed(2)} ingresado correctamente.`,
      duration: 3200,
      gravity: 'top',
      position: 'right',
      style: {
        background: 'linear-gradient(135deg, #059669, #10b981)',
        borderRadius: '10px',
        fontWeight: '600',
      },
    }).showToast();
  };

  const handleConfirmLogout = () => {
    setShowLogoutModal(false);
    onLogout();
  };

  return (
    <div className="app-shell">
      <Sidebar
        employee={employee}
        activeModule={activeModule}
        onSelectModule={handleSelectModule}
        onLogout={() => setShowLogoutModal(true)}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="topbar-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menú"
            >
              ☰
            </button>
            <div>
              <h1 className="topbar-title">
                {currentModuleInfo?.icon} {currentModuleInfo?.label || 'Inicio'}
              </h1>
              <p className="topbar-subtitle">
                {currentModuleInfo?.description}
              </p>
            </div>
          </div>

          <div className="topbar-right">
            <span className="topbar-date">{formatCurrentDate()}</span>
            <span className="topbar-scheme">
              Esquema: <strong>{employee?.payment_scheme || 'N/A'}</strong>
            </span>
          </div>
        </header>

        <main className="app-content">
          {activeModule === 'dashboard' ? (
            <section className="dashboard-view">
              <div className="welcome-banner">
                <div>
                  <h2>¡Hola, {employee?.name}!</h2>
                  <p>
                    Sesión iniciada como <strong>{employee?.role}</strong> (ID #
                    {employee?.id_emp}). Selecciona un módulo para comenzar la
                    jornada.
                  </p>
                </div>
                {allowedModules.some((m) => m.id === 'pos') && (
                  <button
                    type="button"
                    className="welcome-cta"
                    onClick={() => handleSelectModule('pos')}
                  >
                    + Nueva Nota (POS)
                  </button>
                )}
              </div>

              {requiresFund && (
                <div className="fund-alert-banner" role="alert">
                  <div>
                    <h3>⚠️ Caja sin fondo inicial</h3>
                    <p>
                      Aún no se ha asignado un fondo para tu turno. Solicita al
                      administrador ingresar el fondo para habilitar ventas.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="fund-alert-btn"
                    onClick={handleStartFundFlow}
                  >
                    Ingresar fondo
                  </button>
                </div>
              )}

              <div className="kpi-grid">
                  <article
                    className="kpi-card kpi-card--blue"
                    onClick={() => handleSelectModule('entregas')}
                    style={{ cursor: 'pointer' }}
                  >
                    <span className="kpi-label">Notas registradas hoy</span>
                    <strong className="kpi-value">{metrics.notasHoy}</strong>
                    <span className="kpi-foot">Mostrador y recepción</span>
                  </article>

                  <article
                    className="kpi-card kpi-card--yellow"
                    onClick={() => handleSelectModule('entregas')}
                    style={{ cursor: 'pointer' }}
                  >
                    <span className="kpi-label">Pendientes de entrega</span>
                    <strong className="kpi-value">{metrics.pendientesEntrega}</strong>
                    <span className="kpi-foot">En proceso o listas</span>
                  </article>

                  <article
                    className="kpi-card kpi-card--red"
                    onClick={() => handleSelectModule('entregas')}
                    style={{ cursor: 'pointer' }}
                  >
                    <span className="kpi-label">Saldo por cobrar</span>
                    <strong className="kpi-value">
                      ${metrics.saldoPorCobrar.toFixed(2)}
                    </strong>
                    <span className="kpi-foot">Bloqueo activo sin liquidar</span>
                  </article>

                  <article
                    className="kpi-card kpi-card--green"
                    onClick={() => handleSelectModule('planchado')}
                    style={{ cursor: 'pointer' }}
                  >
                    <span className="kpi-label">Piezas planchadas hoy</span>
                    <strong className="kpi-value">{metrics.piezasPlanchadasHoy} pz</strong>
                    <span className="kpi-foot">
                      Destajo hoy: ${metrics.montoDestajoHoy.toFixed(2)} ($4.90 / pz)
                    </span>
                  </article>
                </div>

              <div className="quick-section">
                <h3 className="section-heading">Accesos rápidos disponibles</h3>
                <div className="quick-grid">
                  {quickActions.map((mod) => (
                    <button
                      key={mod.id}
                      type="button"
                      className="quick-card"
                      onClick={() => handleSelectModule(mod.id)}
                    >
                      <span className="quick-card-icon" aria-hidden="true">
                        {mod.icon}
                      </span>
                      <strong className="quick-card-title">{mod.label}</strong>
                      <p className="quick-card-desc">{mod.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          ) : activeModule === 'pos' ? (
          <PosModule
              employee={employee}
              activeShift={activeShift}
              requiresFund={requiresFund}
              onRequireFundWarning={() => setShowNoFundWarning(true)}
            />
          ) : activeModule === 'entregas' ? (
            <EntregasModule
              employee={employee}
              activeShift={activeShift}
              requiresFund={requiresFund}
              onRequireFundWarning={() => setShowNoFundWarning(true)}
            />
          ) : activeModule === 'planchado' ? (
            <PlanchadoAdminModule employee={employee} />
          ) : activeModule === 'mis-trabajos' ? (
            <PlanchadoEmpleadoModule employee={employee} mode="activos" />
          ) : activeModule === 'mi-historial' ? (
            <PlanchadoEmpleadoModule employee={employee} mode="historial" />
          ) : activeModule === 'reportes' ? (
          <CajaModule
              employee={employee}
              activeShift={activeShift}
              onShiftUpdated={setActiveShift}
              onExitToDashboard={() => setActiveModule('dashboard')}
            />
          ) : activeModule === 'clientes' ? (
            <ClientesModule />
          ) : activeModule === 'catalogo' ? (
            <CatalogoModule />
          ) : activeModule === 'empleados' ? (
            <PersonalModule currentEmployee={employee} />
          ) : (
            <section className="module-placeholder">
              <div className="placeholder-icon" aria-hidden="true">
                {currentModuleInfo?.icon}
              </div>
              <h2>{currentModuleInfo?.label}</h2>
              <p>{currentModuleInfo?.description}</p>
              {hasDashboard && (
                <button
                  type="button"
                  className="placeholder-back-btn"
                  onClick={() => setActiveModule('dashboard')}
                >
                  Volver al Inicio
                </button>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Modal: Advertencia de venta sin fondo */}
      <Modal
        isOpen={showNoFundWarning}
        onClose={() => setShowNoFundWarning(false)}
        title="Advertencia"
        icon="⚠️"
        variant="warning"
        footer={
          <>
            <button
              type="button"
              className="modal-btn modal-btn--secondary"
              onClick={() => setShowNoFundWarning(false)}
            >
              Cerrar
            </button>
            <button
              type="button"
              className="modal-btn modal-btn--success"
              onClick={handleStartFundFlow}
            >
              Ingresar fondo
            </button>
          </>
        }
      >
        <p style={{ marginBottom: '10px' }}>
          Para realizar ventas es necesario que el administrador ingrese un
          fondo.
        </p>
        <p style={{ fontSize: '0.84rem', color: '#64748b' }}>
          O bien, contacte al administrador.
        </p>
      </Modal>

      {/* Modal: Credenciales provisionales de Administrador */}
      <AdminAuthModal
        isOpen={showAdminAuthForFund}
        onClose={() => setShowAdminAuthForFund(false)}
        onAuthorized={handleAdminAuthorizedForFund}
        title="Autorización para Ingresar Fondo"
        subtitle="Un administrador debe ingresar sus credenciales para asignar el fondo inicial."
      />

      {/* Modal: Captura de cantidad de fondo */}
      <FundAmountModal
        isOpen={Boolean(provisionalAdmin)}
        admin={provisionalAdmin}
        employee={employee}
        onCancel={() => setProvisionalAdmin(null)}
        onConfirm={handleConfirmFundAmount}
      />

      {/* Modal: Confirmación de cierre de sesión */}
      <Modal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        title="Cerrar sesión"
        icon="🚪"
        variant="danger"
        footer={
          <>
            <button
              type="button"
              className="modal-btn modal-btn--secondary"
              onClick={() => setShowLogoutModal(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="modal-btn modal-btn--danger"
              onClick={handleConfirmLogout}
            >
              Sí, cerrar sesión
            </button>
          </>
        }
      >
        <p>
          ¿Seguro que deseas cerrar tu sesión actual,{' '}
          <strong>{employee?.name}</strong>?
        </p>
      </Modal>
    </div>
  );
}