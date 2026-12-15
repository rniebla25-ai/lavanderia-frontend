import { useState, useEffect } from 'react';
import Toastify from 'toastify-js';
import Modal from './Modal';
import {
  getAllStaff,
  saveEmployee,
  toggleEmployeeStatus,
  settleEmployeeDebt,
} from '../services/catalogService';
import '../styles/catalogs.css';

const EMPTY_EMP = {
  isEditing: false,
  user: '',
  name: '',
  role: 'Encargado',
  payment_scheme: 'Fijo',
  password: '',
  active: true,
};

function notify(text, type = 'success') {
  const colors = {
    success: 'linear-gradient(135deg, #059669, #10b981)',
    error: 'linear-gradient(135deg, #9e1b1e, #e52521)',
    warning: 'linear-gradient(135deg, #d97706, #f59e0b)',
  };
  Toastify({
    text,
    duration: 3000,
    gravity: 'top',
    position: 'right',
    style: {
      background: colors[type] || colors.success,
      borderRadius: '10px',
      fontWeight: '600',
    },
  }).showToast();
}

export default function PersonalModule({ currentEmployee }) {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(EMPTY_EMP);
  const [saving, setSaving] = useState(false);

  const [debtTarget, setDebtTarget] = useState(null);

  const loadStaff = async () => {
    setLoading(true);
    try {
      const data = await getAllStaff();
      setStaff(data);
    } catch {
      notify('Error al cargar el personal.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, []);

  const handleOpenNew = () => {
    setFormData(EMPTY_EMP);
    setShowForm(true);
  };

  const handleOpenEdit = (emp) => {
    setFormData({
      isEditing: true,
      user: emp.user,
      name: emp.name,
      role: emp.role,
      payment_scheme: emp.payment_scheme || 'Fijo',
      password: '',
      active: emp.active !== false,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveEmployee(formData);
      setShowForm(false);
      notify(
        formData.isEditing
          ? 'Datos del empleado actualizados.'
          : 'Empleado registrado con éxito.'
      );
      await loadStaff();
    } catch (err) {
      notify(err.message, 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (emp) => {
    try {
      const updated = await toggleEmployeeStatus(
        emp.user,
        currentEmployee?.user
      );
      notify(
        updated.active
          ? `Acceso activado para ${updated.name}.`
          : `Acceso desactivado para ${updated.name}.`
      );
      await loadStaff();
    } catch (err) {
      notify(err.message, 'warning');
    }
  };

  const handleConfirmSettleDebt = async () => {
    if (!debtTarget) return;
    try {
      await settleEmployeeDebt(debtTarget.user);
      notify(`Saldo pendiente de ${debtTarget.name} marcado como liquidado.`);
      setDebtTarget(null);
      await loadStaff();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="catalog-container">
      <div className="catalog-toolbar">
        <div>
          <strong style={{ color: '#023e8a' }}>
            Total de empleados registrados: {staff.length}
          </strong>
        </div>
        <button
          type="button"
          className="catalog-add-btn"
          onClick={handleOpenNew}
        >
          + Nuevo Empleado
        </button>
      </div>

      <div className="catalog-card">
        {loading ? (
          <p className="catalog-empty">Cargando personal...</p>
        ) : (
          <div className="catalog-table-wrap">
            <table className="catalog-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Empleado / Usuario</th>
                  <th>Rol</th>
                  <th>Esquema</th>
                  <th>Saldo Faltante</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((emp) => {
                  const isActive = emp.active !== false;
                  const debt = Number(emp.saldo_pendiente) || 0;
                  return (
                    <tr key={emp.user}>
                      <td>#{emp.id_emp}</td>
                      <td>
                        <strong>{emp.name}</strong>
                        <div className="catalog-subtext">@{emp.user}</div>
                      </td>
                      <td>{emp.role}</td>
                      <td>{emp.payment_scheme}</td>
                      <td>
                        <strong className={debt > 0 ? 'text-debt' : 'text-paid'}>
                          ${debt.toFixed(2)}
                        </strong>
                      </td>
                      <td>
                        <span
                          className={`status-pill ${
                            isActive
                              ? 'status-pill--active'
                              : 'status-pill--inactive'
                          }`}
                        >
                          {isActive ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td>
                        <div className="catalog-actions">
                          <button
                            type="button"
                            className="cat-btn cat-btn--edit"
                            onClick={() => handleOpenEdit(emp)}
                          >
                            Editar
                          </button>
                          {debt > 0 && (
                            <button
                              type="button"
                              className="cat-btn cat-btn--success"
                              onClick={() => setDebtTarget(emp)}
                            >
                              Saldar
                            </button>
                          )}
                          <button
                            type="button"
                            className={`cat-btn ${
                              isActive ? 'cat-btn--danger' : 'cat-btn--info'
                            }`}
                            onClick={() => handleToggleStatus(emp)}
                          >
                            {isActive ? 'Desactivar' : 'Activar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Alta / Edición de empleado */}
      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title={formData.isEditing ? 'Editar Empleado' : 'Nuevo Empleado'}
        icon="🛡️"
        variant="info"
        footer={
          <>
            <button
              type="button"
              className="modal-btn modal-btn--secondary"
              onClick={() => setShowForm(false)}
              disabled={saving}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="emp-crud-form"
              className="modal-btn modal-btn--primary"
              disabled={saving}
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </>
        }
      >
        <form
          id="emp-crud-form"
          className="catalog-form"
          onSubmit={handleSubmit}
        >
          <div className="pos-field">
            <label htmlFor="emp-name">Nombre completo *</label>
            <input
              id="emp-name"
              type="text"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              required
              autoFocus
            />
          </div>

          <div className="pos-two-cols">
            <div className="pos-field">
              <label htmlFor="emp-user">Usuario de acceso *</label>
              <input
                id="emp-user"
                type="text"
                value={formData.user}
                disabled={formData.isEditing}
                onChange={(e) =>
                  setFormData({ ...formData, user: e.target.value })
                }
                placeholder="Ej. maria.perez"
                required
              />
            </div>

            <div className="pos-field">
              <label htmlFor="emp-pass">
                {formData.isEditing
                  ? 'Nueva contraseña (opcional)'
                  : 'Contraseña *'}
              </label>
              <input
                id="emp-pass"
                type="password"
                value={formData.password}
                onChange={(e) =>
                  setFormData({ ...formData, password: e.target.value })
                }
                placeholder={
                  formData.isEditing ? 'Dejar vacío para conservar' : 'Mín. 4 caracteres'
                }
                required={!formData.isEditing}
              />
            </div>
          </div>

          <div className="pos-two-cols">
            <div className="pos-field">
              <label htmlFor="emp-role">Rol</label>
              <select
                id="emp-role"
                value={formData.role}
                onChange={(e) =>
                  setFormData({ ...formData, role: e.target.value })
                }
              >
                <option value="Administrador">Administrador</option>
                <option value="Encargado">Encargado</option>
                <option value="Planchadora">Planchadora</option>
                <option value="Empleado General">Empleado General</option>
              </select>
            </div>

            <div className="pos-field">
              <label htmlFor="emp-scheme">Esquema de pago</label>
              <select
                id="emp-scheme"
                value={formData.payment_scheme}
                onChange={(e) =>
                  setFormData({ ...formData, payment_scheme: e.target.value })
                }
              >
                <option value="Fijo">Fijo</option>
                <option value="Destajo ($4.90/pz)">Destajo ($4.90/pz)</option>
                <option value="Mixto">Mixto</option>
              </select>
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal: Saldar faltante de caja */}
      <Modal
        isOpen={Boolean(debtTarget)}
        onClose={() => setDebtTarget(null)}
        title="Liquidar saldo pendiente"
        icon="💵"
        variant="success"
        footer={
          <>
            <button
              type="button"
              className="modal-btn modal-btn--secondary"
              onClick={() => setDebtTarget(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="modal-btn modal-btn--success"
              onClick={handleConfirmSettleDebt}
            >
              Confirmar liquidación
            </button>
          </>
        }
      >
        {debtTarget && (
          <p>
            ¿Confirmas que <strong>{debtTarget.name}</strong> liquidó su saldo
            pendiente de{' '}
            <strong>${Number(debtTarget.saldo_pendiente).toFixed(2)}</strong>? El
            saldo volverá a $0.00.
          </p>
        )}
      </Modal>
    </div>
  );
}