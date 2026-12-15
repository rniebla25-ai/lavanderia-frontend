import { useState, useEffect, useMemo } from 'react';
import Toastify from 'toastify-js';
import Modal from './Modal';
import {
  TARIFA_PLANCHADO,
  getIroningJobsByEmployee,
  completeIroningJob,
} from '../services/planchadoService';
import '../styles/planchado.css';

function notify(text, type = 'success') {
  const colors = {
    success: 'linear-gradient(135deg, #059669, #10b981)',
    error: 'linear-gradient(135deg, #9e1b1e, #e52521)',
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

function formatDayHeader(dateKey) {
  if (!dateKey) return 'Sin fecha';
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function PlanchadoEmpleadoModule({ employee, mode = 'activos' }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('');
  const [jobToFinish, setJobToFinish] = useState(null);
  const [finishing, setFinishing] = useState(false);

  const loadMyJobs = async () => {
    if (!employee?.id_emp) return;
    setLoading(true);
    try {
      const data = await getIroningJobsByEmployee(employee.id_emp);
      setJobs(data);
    } catch {
      notify('Error al cargar tus trabajos de planchado.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMyJobs();
  }, [employee?.id_emp]);

  const activeJobs = useMemo(
    () => jobs.filter((j) => j.estado === 'activo'),
    [jobs]
  );

  const groupedHistory = useMemo(() => {
    const finished = jobs.filter((j) => {
      if (j.estado !== 'finalizado') return false;
      if (dateFilter && j.fecha_dia !== dateFilter) return false;
      return true;
    });

    const groupsMap = new Map();
    finished.forEach((job) => {
      const key = job.fecha_dia || 'sin-fecha';
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          dateKey: key,
          items: [],
          totalPiezas: 0,
          totalMonto: 0,
        });
      }
      const group = groupsMap.get(key);
      group.items.push(job);
      group.totalPiezas += Number(job.piezas) || 0;
      group.totalMonto = Number(
        (group.totalMonto + (Number(job.monto) || 0)).toFixed(2)
      );
    });

    return Array.from(groupsMap.values()).sort((a, b) =>
      b.dateKey.localeCompare(a.dateKey)
    );
  }, [jobs, dateFilter]);

  const handleConfirmFinish = async () => {
    if (!jobToFinish) return;
    setFinishing(true);
    try {
      await completeIroningJob(jobToFinish.id_trabajo);
      setJobToFinish(null);
      notify('Trabajo marcado como finalizado.');
      await loadMyJobs();
    } catch (err) {
      notify(err.message || 'No se pudo finalizar el trabajo.', 'error');
    } finally {
      setFinishing(false);
    }
  };

  if (loading) {
    return <div className="planchado-empty">Cargando tus trabajos...</div>;
  }

  if (mode === 'activos') {
    const totalActivePieces = activeJobs.reduce(
      (sum, j) => sum + (Number(j.piezas) || 0),
      0
    );

    return (
      <div className="planchado-container">
        <div className="settlement-kpis">
          <div className="settlement-kpi">
            <span>Trabajos activos</span>
            <strong>{activeJobs.length}</strong>
          </div>
          <div className="settlement-kpi">
            <span>Piezas por planchar</span>
            <strong>{totalActivePieces} pz</strong>
          </div>
          <div className="settlement-kpi settlement-kpi--highlight">
            <span>Tarifa por pieza</span>
            <strong>${TARIFA_PLANCHADO.toFixed(2)}</strong>
          </div>
        </div>

        {activeJobs.length === 0 ? (
          <div className="planchado-empty">
            No tienes trabajos de planchado activos en este momento.
          </div>
        ) : (
          <div className="emp-jobs-grid">
            {activeJobs.map((job) => (
              <article key={job.id_trabajo} className="emp-job-card">
                <div className="job-item-top">
                  <span className="nota-folio">
                    {job.folio ? `Folio #${job.folio}` : `Trabajo #${job.id_trabajo}`}
                  </span>
                  <span className="job-badge job-badge--activo">En curso</span>
                </div>

                <strong className="emp-job-client">{job.cliente_nombre}</strong>
                {job.descripcion && (
                  <p className="job-desc">{job.descripcion}</p>
                )}

                <div className="emp-job-stats">
                  <span>🔥 {job.piezas} pieza(s)</span>
                  <strong>${Number(job.monto).toFixed(2)}</strong>
                </div>

                <span className="job-time">
                  Asignado: {formatDateTime(job.fecha_asignacion)}
                </span>

                <button
                  type="button"
                  className="emp-finish-btn"
                  onClick={() => setJobToFinish(job)}
                >
                  ✅ Dar por finalizado
                </button>
              </article>
            ))}
          </div>
        )}

        <Modal
          isOpen={Boolean(jobToFinish)}
          onClose={() => setJobToFinish(null)}
          title="Finalizar trabajo de planchado"
          icon="✅"
          variant="success"
          footer={
            <>
              <button
                type="button"
                className="modal-btn modal-btn--secondary"
                onClick={() => setJobToFinish(null)}
                disabled={finishing}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="modal-btn modal-btn--success"
                onClick={handleConfirmFinish}
                disabled={finishing}
              >
                {finishing ? 'Guardando...' : 'Sí, finalizar'}
              </button>
            </>
          }
        >
          {jobToFinish && (
            <p>
              ¿Confirmas que terminaste las{' '}
              <strong>{jobToFinish.piezas} pieza(s)</strong> de{' '}
              <strong>
                {jobToFinish.folio
                  ? `Folio #${jobToFinish.folio}`
                  : jobToFinish.cliente_nombre}
              </strong>
              ? Se agregará a tu historial de hoy.
            </p>
          )}
        </Modal>
      </div>
    );
  }

  return (
    <div className="planchado-container">
      <div className="planchado-card history-filter-bar">
        <div className="pos-field" style={{ maxWidth: '240px' }}>
          <label htmlFor="hist-date">Filtrar por día</label>
          <input
            id="hist-date"
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />
        </div>
        {dateFilter && (
          <button
            type="button"
            className="nota-btn nota-btn--ghost"
            onClick={() => setDateFilter('')}
          >
            Ver todos los días
          </button>
        )}
      </div>

      {groupedHistory.length === 0 ? (
        <div className="planchado-empty">
          Aún no tienes trabajos finalizados para mostrar.
        </div>
      ) : (
        <div className="history-days-list">
          {groupedHistory.map((group) => (
            <section key={group.dateKey} className="planchado-card">
              <div className="history-day-header">
                <h3 className="history-day-title">
                  📅 {formatDayHeader(group.dateKey)}
                </h3>
                <div className="history-day-totals">
                  <span>{group.items.length} trabajo(s)</span>
                  <span>·</span>
                  <strong>{group.totalPiezas} pz</strong>
                  <span>·</span>
                  <strong className="settlement-pay">
                    ${group.totalMonto.toFixed(2)}
                  </strong>
                </div>
              </div>

              <div className="planchado-jobs-list">
                {group.items.map((job) => (
                  <div key={job.id_trabajo} className="job-item">
                    <div className="job-item-top">
                      <strong>
                        {job.folio
                          ? `Folio #${job.folio} — ${job.cliente_nombre}`
                          : job.cliente_nombre}
                      </strong>
                      <span className="job-pieces">
                        {job.piezas} pz · ${Number(job.monto).toFixed(2)}
                      </span>
                    </div>
                    {job.descripcion && (
                      <p className="job-desc">{job.descripcion}</p>
                    )}
                    <span className="job-time">
                      Finalizado: {formatDateTime(job.fecha_fin)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}