import { useState, useEffect, useMemo } from 'react';
import Toastify from 'toastify-js';
import Modal from './Modal';
import {
  TARIFA_PLANCHADO,
  getLocalDateKey,
  getIroningStaff,
  getAllIroningJobs,
  getSalesWithIroning,
  assignIroningJob,
  completeIroningJob,
  cancelIroningJob,
} from '../services/planchadoService';
import '../styles/planchado.css';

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

function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function PlanchadoAdminModule({ employee }) {
  const [activeTab, setActiveTab] = useState('asignacion');
  const [staff, setStaff] = useState([]);
  const [sales, setSales] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Formulario de asignación
  const [selectedFolio, setSelectedFolio] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [piezas, setPiezas] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [saving, setSaving] = useState(false);

  // Filtro de estado en seguimiento
  const [jobFilter, setJobFilter] = useState('activo');

  // Fecha de liquidación
  const [settlementDate, setSettlementDate] = useState(getLocalDateKey());

  // Modal de confirmación para cancelar asignación
  const [jobToCancel, setJobToCancel] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [staffList, salesList, jobsList] = await Promise.all([
        getIroningStaff(),
        getSalesWithIroning(),
        getAllIroningJobs(),
      ]);
      setStaff(staffList);
      setSales(salesList);
      setJobs(jobsList);
      if (staffList.length > 0 && !selectedEmpId) {
        setSelectedEmpId(String(staffList[0].id_emp));
      }
    } catch {
      notify('Error al cargar los datos de planchado.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSelectFolio = (folioValue) => {
    setSelectedFolio(folioValue);
    if (!folioValue) return;
    const found = sales.find((s) => String(s.folio) === String(folioValue));
    if (found) {
      const suggested =
        found.piezas_pendientes > 0
          ? found.piezas_pendientes
          : found.total_piezas_planchado;
      setPiezas(String(suggested));
      setDescripcion(`Folio #${found.folio} — ${found.cliente_nombre}`);
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    const staffMember = staff.find(
      (s) => String(s.id_emp) === String(selectedEmpId)
    );
    const saleObj = sales.find((s) => String(s.folio) === String(selectedFolio));

    setSaving(true);
    try {
      await assignIroningJob({
        folio: saleObj ? saleObj.folio : null,
        cliente_nombre: saleObj ? saleObj.cliente_nombre : '',
        staffMember,
        piezas,
        descripcion,
        assignedBy: employee,
      });
      setSelectedFolio('');
      setPiezas('');
      setDescripcion('');
      notify('Trabajo de planchado asignado correctamente.');
      await loadData();
    } catch (err) {
      notify(err.message || 'No se pudo asignar el trabajo.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkDone = async (id_trabajo) => {
    try {
      await completeIroningJob(id_trabajo);
      notify('Trabajo marcado como finalizado.');
      await loadData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleConfirmCancel = async () => {
    if (!jobToCancel) return;
    try {
      await cancelIroningJob(jobToCancel.id_trabajo);
      setJobToCancel(null);
      notify('Asignación eliminada.');
      await loadData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const filteredJobs = useMemo(() => {
    if (jobFilter === 'todos') return jobs;
    return jobs.filter((j) => j.estado === jobFilter);
  }, [jobs, jobFilter]);

  const dailySettlement = useMemo(() => {
    const finalizedOnDate = jobs.filter(
      (j) => j.estado === 'finalizado' && j.fecha_dia === settlementDate
    );

    const byEmployee = new Map();
    finalizedOnDate.forEach((job) => {
      const current = byEmployee.get(job.id_emp) || {
        id_emp: job.id_emp,
        nombre: job.empleado_nombre,
        trabajos: 0,
        piezas: 0,
        totalPago: 0,
      };
      current.trabajos += 1;
      current.piezas += Number(job.piezas) || 0;
      current.totalPago = Number(
        (current.totalPago + (Number(job.monto) || 0)).toFixed(2)
      );
      byEmployee.set(job.id_emp, current);
    });

    const rows = Array.from(byEmployee.values());
    const totalPiezas = rows.reduce((s, r) => s + r.piezas, 0);
    const totalPagar = Number(
      rows.reduce((s, r) => s + r.totalPago, 0).toFixed(2)
    );

    return { rows, totalPiezas, totalPagar, count: finalizedOnDate.length };
  }, [jobs, settlementDate]);

  return (
    <div className="planchado-container">
      <div className="planchado-tabs">
        <button
          type="button"
          className={`planchado-tab ${
            activeTab === 'asignacion' ? 'planchado-tab--active' : ''
          }`}
          onClick={() => setActiveTab('asignacion')}
        >
          🔥 Asignación y Seguimiento
        </button>
        <button
          type="button"
          className={`planchado-tab ${
            activeTab === 'liquidacion' ? 'planchado-tab--active' : ''
          }`}
          onClick={() => setActiveTab('liquidacion')}
        >
          💰 Liquidación Diaria ($4.90/pz)
        </button>
      </div>

      {activeTab === 'asignacion' ? (
        <div className="planchado-grid">
          <section className="planchado-card">
            <h3 className="planchado-card-title">Asignar trabajo de planchado</h3>

            {staff.length === 0 ? (
              <p className="planchado-empty">
                No hay empleados activos con rol de Planchadora o Empleado
                General registrados.
              </p>
            ) : (
              <form className="planchado-form" onSubmit={handleAssignSubmit}>
                <div className="pos-field">
                  <label htmlFor="pl-folio">
                    Nota con planchado (opcional)
                  </label>
                  <select
                    id="pl-folio"
                    value={selectedFolio}
                    onChange={(e) => handleSelectFolio(e.target.value)}
                  >
                    <option value="">— Asignación directa sin folio —</option>
                    {sales.map((s) => (
                      <option key={s.folio} value={s.folio}>
                        Folio #{s.folio} · {s.cliente_nombre} (
                        {s.piezas_pendientes} pz pendientes de{' '}
                        {s.total_piezas_planchado})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pos-field">
                  <label htmlFor="pl-emp">Planchadora / Empleado *</label>
                  <select
                    id="pl-emp"
                    value={selectedEmpId}
                    onChange={(e) => setSelectedEmpId(e.target.value)}
                    required
                  >
                    {staff.map((emp) => (
                      <option key={emp.id_emp} value={emp.id_emp}>
                        {emp.name} ({emp.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pos-two-cols">
                  <div className="pos-field">
                    <label htmlFor="pl-piezas">Cantidad de piezas *</label>
                    <input
                      id="pl-piezas"
                      type="number"
                      min="1"
                      step="1"
                      value={piezas}
                      onChange={(e) => setPiezas(e.target.value)}
                      placeholder="Ej. 12"
                      required
                    />
                  </div>

                  <div className="pos-field">
                    <label>Pago estimado ($4.90/pz)</label>
                    <div className="planchado-estimate">
                      $
                      {(
                        (Math.max(0, parseInt(piezas, 10) || 0)) *
                        TARIFA_PLANCHADO
                      ).toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="pos-field">
                  <label htmlFor="pl-desc">Descripción / Prendas</label>
                  <input
                    id="pl-desc"
                    type="text"
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    placeholder="Ej. 6 camisas, 4 pantalones, 2 vestidos"
                  />
                </div>

                <button
                  type="submit"
                  className="planchado-submit-btn"
                  disabled={saving}
                >
                  {saving ? 'Asignando...' : 'Asignar Trabajo'}
                </button>
              </form>
            )}
          </section>

          <section className="planchado-card">
            <div className="planchado-list-header">
              <h3 className="planchado-card-title">Trabajos registrados</h3>
              <div className="planchado-filter-pills">
                {[
                  { id: 'activo', label: 'Activos' },
                  { id: 'finalizado', label: 'Finalizados' },
                  { id: 'todos', label: 'Todos' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`planchado-pill ${
                      jobFilter === f.id ? 'planchado-pill--active' : ''
                    }`}
                    onClick={() => setJobFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <p className="planchado-empty">Cargando trabajos...</p>
            ) : filteredJobs.length === 0 ? (
              <p className="planchado-empty">
                No hay trabajos de planchado en esta categoría.
              </p>
            ) : (
              <div className="planchado-jobs-list">
                {filteredJobs.map((job) => (
                  <article key={job.id_trabajo} className="job-item">
                    <div className="job-item-top">
                      <div>
                        <strong>{job.empleado_nombre}</strong>
                        <span className="job-meta">
                          {job.folio
                            ? ` · Folio #${job.folio}`
                            : ' · Sin folio'}
                        </span>
                      </div>
                      <span
                        className={`job-badge job-badge--${job.estado}`}
                      >
                        {job.estado === 'activo' ? 'Activo' : 'Finalizado'}
                      </span>
                    </div>

                    <p className="job-desc">
                      {job.descripcion || job.cliente_nombre}
                    </p>

                    <div className="job-item-bottom">
                      <span className="job-pieces">
                        🔥 <strong>{job.piezas} pz</strong> · $
                        {Number(job.monto).toFixed(2)}
                      </span>
                      <span className="job-time">
                        {job.estado === 'finalizado'
                          ? `Fin: ${formatDateTime(job.fecha_fin)}`
                          : `Asignado: ${formatDateTime(job.fecha_asignacion)}`}
                      </span>
                    </div>

                    {job.estado === 'activo' && (
                      <div className="job-actions">
                        <button
                          type="button"
                          className="job-btn job-btn--done"
                          onClick={() => handleMarkDone(job.id_trabajo)}
                        >
                          ✅ Marcar finalizado
                        </button>
                        <button
                          type="button"
                          className="job-btn job-btn--cancel"
                          onClick={() => setJobToCancel(job)}
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className="planchado-card">
          <div className="settlement-header">
            <div>
              <h3 className="planchado-card-title">
                Liquidación diaria de destajo
              </h3>
              <p className="settlement-sub">
                Tarifa vigente: <strong>${TARIFA_PLANCHADO.toFixed(2)}</strong>{' '}
                por pieza finalizada.
              </p>
            </div>
            <div className="pos-field">
              <label htmlFor="settlement-date">Fecha a consultar</label>
              <input
                id="settlement-date"
                type="date"
                value={settlementDate}
                onChange={(e) => setSettlementDate(e.target.value)}
              />
            </div>
          </div>

          <div className="settlement-kpis">
            <div className="settlement-kpi">
              <span>Trabajos finalizados</span>
              <strong>{dailySettlement.count}</strong>
            </div>
            <div className="settlement-kpi">
              <span>Total de piezas</span>
              <strong>{dailySettlement.totalPiezas} pz</strong>
            </div>
            <div className="settlement-kpi settlement-kpi--highlight">
              <span>Total a liquidar</span>
              <strong>${dailySettlement.totalPagar.toFixed(2)}</strong>
            </div>
          </div>

          {dailySettlement.rows.length === 0 ? (
            <p className="planchado-empty">
              No hay trabajos finalizados registrados para el {settlementDate}.
            </p>
          ) : (
            <div className="settlement-table-wrap">
              <table className="settlement-table">
                <thead>
                  <tr>
                    <th>Empleado</th>
                    <th>Trabajos</th>
                    <th>Piezas</th>
                    <th>Tarifa</th>
                    <th>Total a pagar</th>
                  </tr>
                </thead>
                <tbody>
                  {dailySettlement.rows.map((row) => (
                    <tr key={row.id_emp}>
                      <td>
                        <strong>{row.nombre}</strong>
                      </td>
                      <td>{row.trabajos}</td>
                      <td>{row.piezas} pz</td>
                      <td>${TARIFA_PLANCHADO.toFixed(2)}</td>
                      <td className="settlement-pay">
                        ${row.totalPago.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <Modal
        isOpen={Boolean(jobToCancel)}
        onClose={() => setJobToCancel(null)}
        title="Cancelar asignación"
        icon="⚠️"
        variant="danger"
        footer={
          <>
            <button
              type="button"
              className="modal-btn modal-btn--secondary"
              onClick={() => setJobToCancel(null)}
            >
              Volver
            </button>
            <button
              type="button"
              className="modal-btn modal-btn--danger"
              onClick={handleConfirmCancel}
            >
              Sí, eliminar
            </button>
          </>
        }
      >
        {jobToCancel && (
          <p>
            ¿Deseas cancelar el trabajo de{' '}
            <strong>{jobToCancel.piezas} pieza(s)</strong> asignado a{' '}
            <strong>{jobToCancel.empleado_nombre}</strong>?
          </p>
        )}
      </Modal>
    </div>
  );
}