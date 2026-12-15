import { useState, useEffect } from 'react';
import Toastify from 'toastify-js';
import Modal from './Modal';
import AdminAuthModal from './AdminAuthModal';
import {
  getEncargadosWithShiftStatus,
  getShiftSummary,
  registerInitialFund,
  registerWithdrawal,
  registerAudit,
  registerCashCut,
} from '../services/cashService';
import '../styles/caja.css';

function notify(text, type = 'success') {
  const colors = {
    success: 'linear-gradient(135deg, #059669, #10b981)',
    error: 'linear-gradient(135deg, #9e1b1e, #e52521)',
    warning: 'linear-gradient(135deg, #d97706, #f59e0b)',
  };
  Toastify({
    text,
    duration: 3500,
    gravity: 'top',
    position: 'right',
    style: {
      background: colors[type] || colors.success,
      borderRadius: '10px',
      fontWeight: '600',
    },
  }).showToast();
}

export default function CajaModule({
  employee,
  activeShift,
  onShiftUpdated,
  onExitToDashboard,
}) {
  const normalizedRole = (employee?.role || '').trim().toLowerCase();
  const isAdminSession = normalizedRole === 'administrador';

  // Sesión provisional del Admin (solo cuando entra un Encargado)
  const [provisionalAdmin, setProvisionalAdmin] = useState(
    isAdminSession ? employee : null
  );
  const [showAdminAuth, setShowAdminAuth] = useState(!isAdminSession);

  // Para sesión de Administrador: lista de encargados activos
  const [encargadosList, setEncargadosList] = useState([]);
  const [selectedTarget, setSelectedTarget] = useState(
    isAdminSession ? null : { employee, shift: activeShift }
  );

  // Acción elegida: 'fondo' | 'retiro' | 'arqueo' | 'corte' | null
  const [selectedAction, setSelectedAction] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  // Estados de formularios
  const [amountInput, setAmountInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [saving, setSaving] = useState(false);

  // Flujo de Arqueo y Corte
  const [auditResult, setAuditResult] = useState(null);
  const [cutStep, setCutStep] = useState('conteo'); // 'conteo' | 'revision'
  const [showFinalConfirm, setShowFinalConfirm] = useState(false);

  // Confirmación de salida (cierra sesión provisional sin guardar)
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const operatingAdmin = isAdminSession ? employee : provisionalAdmin;

  const loadEncargados = async () => {
    const list = await getEncargadosWithShiftStatus();
    setEncargadosList(list);
  };

  useEffect(() => {
    if (isAdminSession) {
      loadEncargados();
    } else {
      setSelectedTarget({ employee, shift: activeShift });
    }
  }, [isAdminSession, employee, activeShift]);

  const loadTargetSummary = async (shift) => {
    setLoadingSummary(true);
    try {
      const data = await getShiftSummary(shift);
      setSummary(data);
    } finally {
      setLoadingSummary(false);
    }
  };

  const handleSelectAction = async (actionId) => {
    const targetShift = selectedTarget?.shift;
    if (actionId !== 'fondo' && !targetShift?.tiene_fondo) {
      notify(
        'Este encargado aún no tiene un fondo inicial en el turno.',
        'warning'
      );
      return;
    }

    setAmountInput('');
    setNotesInput('');
    setAuditResult(null);
    setCutStep('conteo');
    setSelectedAction(actionId);

    if (targetShift) {
      await loadTargetSummary(targetShift);
    }
  };

  const handleConfirmExit = () => {
    setShowExitConfirm(false);
    setSelectedAction(null);
    setAmountInput('');
    setNotesInput('');
    setAuditResult(null);
    setCutStep('conteo');

    if (!isAdminSession) {
      setProvisionalAdmin(null);
      onExitToDashboard();
    } else {
      setSelectedTarget(null);
    }
  };

  const handleSaveFund = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updatedShift = await registerInitialFund({
        employee: selectedTarget.employee,
        admin: operatingAdmin,
        amount: amountInput,
      });

      if (!isAdminSession && onShiftUpdated) {
        onShiftUpdated(updatedShift);
        setProvisionalAdmin(null);
        notify(`Fondo de $${Number(amountInput).toFixed(2)} ingresado con éxito.`);
        onExitToDashboard();
      } else {
        notify(
          `Fondo de $${Number(amountInput).toFixed(2)} asignado a ${
            selectedTarget.employee.name
          }.`
        );
        await loadEncargados();
        setSelectedTarget({
          employee: selectedTarget.employee,
          shift: updatedShift,
        });
        setSelectedAction(null);
      }
    } catch (err) {
      notify(err.message || 'No se pudo ingresar el fondo.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWithdrawal = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await registerWithdrawal({
        shift: selectedTarget.shift,
        employee: selectedTarget.employee,
        admin: operatingAdmin,
        amount: amountInput,
        motivo: notesInput,
      });

      notify(`Retiro de $${Number(amountInput).toFixed(2)} registrado.`);
      if (!isAdminSession) {
        setProvisionalAdmin(null);
        onExitToDashboard();
      } else {
        setSelectedAction(null);
        await loadEncargados();
      }
    } catch (err) {
      notify(err.message || 'No se pudo registrar el retiro.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleRunAudit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await registerAudit({
        shift: selectedTarget.shift,
        employee: selectedTarget.employee,
        admin: operatingAdmin,
        countedAmount: amountInput,
        notas: notesInput,
      });
      setAuditResult(res);
      notify('Arqueo de caja registrado.');
    } catch (err) {
      notify(err.message || 'No se pudo realizar el arqueo.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewCut = async (e) => {
    e.preventDefault();
    const num = Number(amountInput);
    if (amountInput === '' || Number.isNaN(num) || num < 0) {
      notify('Ingresa un total contado válido ($0.00 o mayor).', 'warning');
      return;
    }
    await loadTargetSummary(selectedTarget.shift);
    setCutStep('revision');
  };

  const handleSendFinalCut = async () => {
    setSaving(true);
    try {
      await registerCashCut({
        shift: selectedTarget.shift,
        employee: selectedTarget.employee,
        admin: operatingAdmin,
        countedAmount: amountInput,
      });

      setShowFinalConfirm(false);
      if (!isAdminSession && onShiftUpdated) {
        onShiftUpdated(null);
        setProvisionalAdmin(null);
      }

      notify('El corte se ha realizado con éxito.');
      onExitToDashboard();
    } catch (err) {
      notify(err.message || 'Error al guardar el corte de caja.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const countedNumeric = Number(amountInput) || 0;
  const cutDifference = summary
    ? Number((countedNumeric - summary.efectivo_esperado).toFixed(2))
    : 0;

  // 1. Si es Encargado y aún no se autentica el Admin -> Modal de credenciales
  if (!isAdminSession && !provisionalAdmin) {
    return (
      <AdminAuthModal
        isOpen={showAdminAuth}
        onClose={() => {
          setShowAdminAuth(false);
          onExitToDashboard();
        }}
        onAuthorized={(adminObj) => {
          setProvisionalAdmin(adminObj);
          setShowAdminAuth(false);
        }}
        title="Acceso a Corte de Caja"
        subtitle="Esta sección requiere autorización de un Administrador. Ingrese sus credenciales."
      />
    );
  }

  // 2. Si es Encargado con Admin validado pero aún sin opción elegida -> Modal flotante con 4 opciones
  if (!isAdminSession && provisionalAdmin && !selectedAction) {
    return (
      <Modal
        isOpen
        onClose={() => setShowExitConfirm(true)}
        title="Operaciones de Caja"
        icon="💼"
        variant="info"
        closeOnBackdrop={false}
        footer={
          <button
            type="button"
            className="modal-btn modal-btn--danger"
            onClick={() => setShowExitConfirm(true)}
          >
            Salir
          </button>
        }
      >
        <p style={{ marginBottom: '14px' }}>
          Administrador activo: <strong>{provisionalAdmin.name}</strong>
          <br />
          Turno de: <strong>{employee.name}</strong>
        </p>

        <div className="caja-options-grid">
          <button
            type="button"
            className="caja-opt-btn caja-opt-btn--green"
            onClick={() => handleSelectAction('fondo')}
          >
            💵 Ingresar fondo
          </button>
          <button
            type="button"
            className="caja-opt-btn caja-opt-btn--blue"
            onClick={() => handleSelectAction('retiro')}
          >
            📤 Realizar retiro
          </button>
          <button
            type="button"
            className="caja-opt-btn caja-opt-btn--amber"
            onClick={() => handleSelectAction('arqueo')}
          >
            🔍 Realizar arqueo
          </button>
          <button
            type="button"
            className="caja-opt-btn caja-opt-btn--red"
            onClick={() => handleSelectAction('corte')}
          >
            📊 Realizar corte de caja
          </button>
        </div>

        <Modal
          isOpen={showExitConfirm}
          onClose={() => setShowExitConfirm(false)}
          title="Salir de Corte de Caja"
          icon="⚠️"
          variant="warning"
          closeOnBackdrop={false}
          footer={
            <>
              <button
                type="button"
                className="modal-btn modal-btn--secondary"
                onClick={() => setShowExitConfirm(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="modal-btn modal-btn--danger"
                onClick={handleConfirmExit}
              >
                Sí, salir
              </button>
            </>
          }
        >
          <p>¿Seguro que deseas salir? Ninguna acción se guardará.</p>
        </Modal>
      </Modal>
    );
  }

  // 3. Si es Administrador y aún no elige empleado/acción
  if (isAdminSession && !selectedAction) {
    return (
      <div className="caja-container">
        <section className="caja-card">
          <h3 className="caja-title">Encargados y Turnos Activos</h3>
          <p className="caja-sub">
            Selecciona un encargado para ingresar fondo, registrar un retiro,
            hacer arqueo o cerrar su corte de caja.
          </p>

          {encargadosList.length === 0 ? (
            <p className="planchado-empty">
              No hay encargados activos registrados.
            </p>
          ) : (
            <div className="caja-emp-grid">
              {encargadosList.map(({ employee: emp, shift }) => {
                const isSelected =
                  selectedTarget?.employee?.id_emp === emp.id_emp;
                return (
                  <button
                    key={emp.id_emp}
                    type="button"
                    className={`caja-emp-card ${
                      isSelected ? 'caja-emp-card--selected' : ''
                    }`}
                    onClick={() => setSelectedTarget({ employee: emp, shift })}
                  >
                    <div className="caja-emp-top">
                      <strong>{emp.name}</strong>
                      <span
                        className={`job-badge ${
                          shift?.tiene_fondo
                            ? 'job-badge--finalizado'
                            : 'job-badge--activo'
                        }`}
                      >
                        {shift?.tiene_fondo ? 'Con fondo' : 'Sin fondo'}
                      </span>
                    </div>
                    <span className="caja-emp-meta">
                      ID #{emp.id_emp} · Fondo inicial: $
                      {Number(shift?.fondo_inicial || 0).toFixed(2)}
                    </span>
                    {Number(emp.saldo_pendiente) > 0 && (
                      <span className="caja-emp-debt">
                        Saldo pendiente acumulado: $
                        {Number(emp.saldo_pendiente).toFixed(2)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {selectedTarget && (
            <div className="caja-admin-actions">
              <h4>
                Operaciones disponibles para{' '}
                <strong>{selectedTarget.employee.name}</strong>:
              </h4>
              <div className="caja-options-grid">
                <button
                  type="button"
                  className="caja-opt-btn caja-opt-btn--green"
                  onClick={() => handleSelectAction('fondo')}
                >
                  💵 Ingresar fondo
                </button>
                <button
                  type="button"
                  className="caja-opt-btn caja-opt-btn--blue"
                  onClick={() => handleSelectAction('retiro')}
                >
                  📤 Realizar retiro
                </button>
                <button
                  type="button"
                  className="caja-opt-btn caja-opt-btn--amber"
                  onClick={() => handleSelectAction('arqueo')}
                >
                  🔍 Realizar arqueo
                </button>
                <button
                  type="button"
                  className="caja-opt-btn caja-opt-btn--red"
                  onClick={() => handleSelectAction('corte')}
                >
                  📊 Realizar corte de caja
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  // 4. Pantalla de ejecución de la acción seleccionada
  return (
    <div className="caja-container">
      <div className="caja-session-bar">
        <div>
          <strong>Administrador:</strong> {operatingAdmin?.name} ·{' '}
          <strong>Encargado:</strong> {selectedTarget?.employee?.name}
        </div>
        <button
          type="button"
          className="modal-btn modal-btn--danger"
          onClick={() => setShowExitConfirm(true)}
        >
          Salir
        </button>
      </div>

      {/* INGRESAR FONDO */}
      {selectedAction === 'fondo' && (
        <section className="caja-card">
          <h3 className="caja-title">💵 Ingresar Fondo de Caja</h3>
          <form className="caja-form" onSubmit={handleSaveFund}>
            <div className="pos-field">
              <label htmlFor="caja-fondo">Cantidad de fondo (MXN) *</label>
              <input
                id="caja-fondo"
                type="number"
                min="1"
                step="0.50"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Ej. 500.00"
                required
                autoFocus
              />
            </div>
            <button
              type="submit"
              className="modal-btn modal-btn--success"
              disabled={saving}
            >
              {saving ? 'Guardando...' : 'Guardar Fondo'}
            </button>
          </form>
        </section>
      )}

      {/* REALIZAR RETIRO */}
      {selectedAction === 'retiro' && (
        <section className="caja-card">
          <h3 className="caja-title">📤 Realizar Retiro de Efectivo</h3>
          {summary && (
            <p className="caja-highlight">
              Efectivo disponible estimado en caja:{' '}
              <strong>${summary.efectivo_esperado.toFixed(2)}</strong>
            </p>
          )}
          <form className="caja-form" onSubmit={handleSaveWithdrawal}>
            <div className="pos-field">
              <label htmlFor="caja-retiro">Monto a retirar (MXN) *</label>
              <input
                id="caja-retiro"
                type="number"
                min="1"
                step="0.50"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Ej. 300.00"
                required
                autoFocus
              />
            </div>
            <div className="pos-field">
              <label htmlFor="caja-retiro-motivo">Motivo / Observación</label>
              <input
                id="caja-retiro-motivo"
                type="text"
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Ej. Resguardo en caja fuerte / compra de insumos"
              />
            </div>
            <button
              type="submit"
              className="modal-btn modal-btn--primary"
              disabled={saving}
            >
              {saving ? 'Registrando...' : 'Confirmar Retiro'}
            </button>
          </form>
        </section>
      )}

      {/* REALIZAR ARQUEO */}
      {selectedAction === 'arqueo' && (
        <section className="caja-card">
          <h3 className="caja-title">🔍 Realizar Arqueo de Caja</h3>
          {!auditResult ? (
            <form className="caja-form" onSubmit={handleRunAudit}>
              <div className="pos-field">
                <label htmlFor="caja-arqueo">
                  Total de efectivo contado físicamente (MXN) *
                </label>
                <input
                  id="caja-arqueo"
                  type="number"
                  min="0"
                  step="0.50"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="0.00"
                  required
                  autoFocus
                />
              </div>
              <div className="pos-field">
                <label htmlFor="caja-arqueo-notas">Observaciones</label>
                <input
                  id="caja-arqueo-notas"
                  type="text"
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Opcional"
                />
              </div>
              <button
                type="submit"
                className="modal-btn modal-btn--primary"
                disabled={saving}
              >
                {saving ? 'Calculando...' : 'Registrar Arqueo'}
              </button>
            </form>
          ) : (
            <div className="caja-summary-box">
              <div className="caja-summary-row">
                <span>Efectivo esperado en sistema:</span>
                <strong>${auditResult.esperado.toFixed(2)}</strong>
              </div>
              <div className="caja-summary-row">
                <span>Efectivo contado físicamente:</span>
                <strong>${auditResult.contado.toFixed(2)}</strong>
              </div>
              <div
                className={`caja-summary-row caja-diff ${
                  auditResult.diferencia < 0
                    ? 'caja-diff--neg'
                    : auditResult.diferencia > 0
                    ? 'caja-diff--pos'
                    : 'caja-diff--ok'
                }`}
              >
                <span>Diferencia:</span>
                <strong>
                  {auditResult.diferencia > 0 ? '+' : ''}$
                  {auditResult.diferencia.toFixed(2)}
                </strong>
              </div>
              <button
                type="button"
                className="modal-btn modal-btn--primary"
                onClick={() => {
                  if (!isAdminSession) {
                    setProvisionalAdmin(null);
                    onExitToDashboard();
                  } else {
                    setSelectedAction(null);
                  }
                }}
              >
                Finalizar Arqueo
              </button>
            </div>
          )}
        </section>
      )}

      {/* REALIZAR CORTE DE CAJA */}
      {selectedAction === 'corte' && (
        <section className="caja-card">
          <h3 className="caja-title">📊 Realizar Corte de Caja</h3>

          {cutStep === 'conteo' ? (
            <form className="caja-form" onSubmit={handlePreviewCut}>
              <p className="caja-sub">
                Cuenta el dinero físico en caja e ingresa el total exacto para
                calcular la diferencia del turno.
              </p>
              <div className="pos-field">
                <label htmlFor="caja-corte-contado">
                  Total de efectivo contado en físico (MXN) *
                </label>
                <input
                  id="caja-corte-contado"
                  type="number"
                  min="0"
                  step="0.50"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="0.00"
                  required
                  autoFocus
                />
              </div>
              <button
                type="submit"
                className="modal-btn modal-btn--primary"
                disabled={loadingSummary}
              >
                Calcular Diferencia y Revisar Corte
              </button>
            </form>
          ) : (
            summary && (
              <div className="caja-summary-box">
                <div className="caja-summary-row">
                  <span>Fondo inicial:</span>
                  <strong>${summary.fondo_inicial.toFixed(2)}</strong>
                </div>
                <div className="caja-summary-row">
                  <span>Ingresos en efectivo:</span>
                  <strong>${summary.ingresos_efectivo.toFixed(2)}</strong>
                </div>
                <div className="caja-summary-row">
                  <span>Ingresos con tarjeta:</span>
                  <strong>${summary.ingresos_tarjeta.toFixed(2)}</strong>
                </div>
                <div className="caja-summary-row">
                  <span>Ingresos por transferencia:</span>
                  <strong>${summary.ingresos_transferencia.toFixed(2)}</strong>
                </div>
                <div className="caja-summary-row">
                  <span>Retiros realizados:</span>
                  <strong>−${summary.total_retiros.toFixed(2)}</strong>
                </div>
                <hr />
                <div className="caja-summary-row">
                  <span>Efectivo esperado en caja:</span>
                  <strong>${summary.efectivo_esperado.toFixed(2)}</strong>
                </div>
                <div className="caja-summary-row">
                  <span>Total contado en físico:</span>
                  <strong>${countedNumeric.toFixed(2)}</strong>
                </div>
                <div
                  className={`caja-summary-row caja-diff ${
                    cutDifference < 0
                      ? 'caja-diff--neg'
                      : cutDifference > 0
                      ? 'caja-diff--pos'
                      : 'caja-diff--ok'
                  }`}
                >
                  <span>Diferencia:</span>
                  <strong>
                    {cutDifference > 0 ? '+' : ''}${cutDifference.toFixed(2)}
                  </strong>
                </div>

                {cutDifference < 0 && (
                  <p className="caja-note caja-note--neg">
                    ⚠️ El faltante de{' '}
                    <strong>${Math.abs(cutDifference).toFixed(2)}</strong> se
                    acumulará como saldo pendiente para{' '}
                    <strong>{selectedTarget.employee.name}</strong>.
                  </p>
                )}

                {cutDifference > 0 && (
                  <p className="caja-note caja-note--info">
                    ℹ️ Existe un sobrante de ${cutDifference.toFixed(2)} (no se
                    considera como saldo a favor).
                  </p>
                )}

                <div className="caja-review-actions">
                  <button
                    type="button"
                    className="modal-btn modal-btn--secondary"
                    onClick={() => setCutStep('conteo')}
                  >
                    ← Regresar a corregir monto
                  </button>
                  <button
                    type="button"
                    className="modal-btn modal-btn--success"
                    onClick={() => setShowFinalConfirm(true)}
                  >
                    Enviar corte final
                  </button>
                </div>
              </div>
            )
          )}
        </section>
      )}

      {/* Modal: Confirmación irreversible de Corte de Caja */}
      <Modal
        isOpen={showFinalConfirm}
        onClose={() => setShowFinalConfirm(false)}
        title="Confirmar Corte de Caja"
        icon="⚠️"
        variant="danger"
        closeOnBackdrop={false}
        footer={
          <>
            <button
              type="button"
              className="modal-btn modal-btn--secondary"
              onClick={() => setShowFinalConfirm(false)}
              disabled={saving}
            >
              Atrás
            </button>
            <button
              type="button"
              className="modal-btn modal-btn--success"
              onClick={handleSendFinalCut}
              disabled={saving}
            >
              {saving ? 'Enviando...' : 'La información es correcta'}
            </button>
          </>
        }
      >
        <p>
          Antes de continuar verifique si la información es correcta ya que esta
          acción no podrá deshacerse.
        </p>
      </Modal>

      {/* Modal: Confirmación de salida */}
      <Modal
        isOpen={showExitConfirm}
        onClose={() => setShowExitConfirm(false)}
        title="Salir de Corte de Caja"
        icon="⚠️"
        variant="warning"
        closeOnBackdrop={false}
        footer={
          <>
            <button
              type="button"
              className="modal-btn modal-btn--secondary"
              onClick={() => setShowExitConfirm(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="modal-btn modal-btn--danger"
              onClick={handleConfirmExit}
            >
              Sí, salir
            </button>
          </>
        }
      >
        <p>¿Seguro que deseas salir? Ninguna acción se guardará.</p>
      </Modal>
    </div>
  );
}