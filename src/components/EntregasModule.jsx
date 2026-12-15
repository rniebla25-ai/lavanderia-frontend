import { useState, useEffect, useMemo } from 'react';
import Toastify from 'toastify-js';
import Modal from './Modal';
import {
  getAllSales,
  getPaymentsByFolio,
  registerSalePayment,
  updateSaleStatus,
} from '../services/entregasService';
import '../styles/entregas.css';

const STATUS_LABELS = {
  recibido: 'Recibido',
  en_proceso: 'En proceso',
  listo: 'Listo para entrega',
  entregado: 'Entregado',
};

function notify(text, type = 'success') {
  const colors = {
    success: 'linear-gradient(135deg, #059669, #10b981)',
    error: 'linear-gradient(135deg, #9e1b1e, #e52521)',
    warning: 'linear-gradient(135deg, #d97706, #f59e0b)',
  };
  Toastify({
    text,
    duration: 3200,
    gravity: 'top',
    position: 'right',
    style: {
      background: colors[type] || colors.success,
      borderRadius: '10px',
      fontWeight: '600',
    },
  }).showToast();
}

function formatDateTime(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function EntregasModule({
  employee,
  activeShift,
  requiresFund,
  onRequireFundWarning,
}) {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');

  // Modal: Detalle e historial de pagos
  const [detailSale, setDetailSale] = useState(null);
  const [detailPayments, setDetailPayments] = useState([]);

  // Modal: Registrar abono / liquidación
  const [paymentSale, setPaymentSale] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Efectivo');
  const [savingPayment, setSavingPayment] = useState(false);

  // Modal: Confirmar entrega
  const [deliverSale, setDeliverSale] = useState(null);
  const [savingDelivery, setSavingDelivery] = useState(false);

  const loadSales = async () => {
    setLoading(true);
    try {
      const data = await getAllSales();
      setSales(data);
    } catch {
      notify('Error al cargar las notas registradas.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSales();
  }, []);

  const filteredSales = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sales.filter((sale) => {
      const matchesStatus =
        statusFilter === 'todos'
          ? true
          : statusFilter === 'con_saldo'
          ? Number(sale.saldo_pendiente) > 0 && sale.estado !== 'entregado'
          : sale.estado === statusFilter;

      if (!matchesStatus) return false;
      if (!q) return true;

      return (
        String(sale.folio).includes(q) ||
        (sale.cliente_nombre || '').toLowerCase().includes(q) ||
        (sale.cliente_telefono || '').toLowerCase().includes(q)
      );
    });
  }, [sales, searchTerm, statusFilter]);

  const handleOpenDetail = async (sale) => {
    setDetailSale(sale);
    try {
      const payments = await getPaymentsByFolio(sale.folio);
      setDetailPayments(payments);
    } catch {
      setDetailPayments([]);
    }
  };

  const handleOpenPayment = (sale) => {
    if (requiresFund) {
      onRequireFundWarning();
      return;
    }
    setPaymentSale(sale);
    setPaymentAmount(Number(sale.saldo_pendiente).toFixed(2));
    setPaymentMethod('Efectivo');
  };

  const handleConfirmPayment = async (e) => {
    e.preventDefault();
    if (!paymentSale) return;

    setSavingPayment(true);
    try {
      const updated = await registerSalePayment({
        folio: paymentSale.folio,
        monto: paymentAmount,
        metodoPago: paymentMethod,
        employee,
        shift: activeShift,
      });

      setSales((prev) =>
        prev.map((s) => (s.folio === updated.folio ? updated : s))
      );

      if (detailSale?.folio === updated.folio) {
        setDetailSale(updated);
        const payments = await getPaymentsByFolio(updated.folio);
        setDetailPayments(payments);
      }

      setPaymentSale(null);
      setPaymentAmount('');

      notify(
        updated.saldo_pendiente === 0
          ? `Nota #${updated.folio} liquidada. Ya puedes realizar la entrega.`
          : `Abono registrado en Nota #${updated.folio}.`
      );
    } catch (err) {
      notify(err.message || 'No se pudo registrar el pago.', 'warning');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleChangeStatus = async (sale, newStatus) => {
    if (newStatus === 'entregado') {
      if (Number(sale.saldo_pendiente) > 0) {
        notify(
          `Bloqueo activo: liquida los $${Number(sale.saldo_pendiente).toFixed(
            2
          )} pendientes antes de entregar.`,
          'error'
        );
        return;
      }
      setDeliverSale(sale);
      return;
    }

    try {
      const updated = await updateSaleStatus({
        folio: sale.folio,
        newStatus,
        employee,
      });
      setSales((prev) =>
        prev.map((s) => (s.folio === updated.folio ? updated : s))
      );
      notify(
        `Nota #${updated.folio} actualizada a "${STATUS_LABELS[newStatus]}".`
      );
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleConfirmDelivery = async () => {
    if (!deliverSale) return;
    setSavingDelivery(true);
    try {
      const updated = await updateSaleStatus({
        folio: deliverSale.folio,
        newStatus: 'entregado',
        employee,
      });
      setSales((prev) =>
        prev.map((s) => (s.folio === updated.folio ? updated : s))
      );
      setDeliverSale(null);
      notify(`Nota #${updated.folio} entregada correctamente.`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingDelivery(false);
    }
  };

  return (
    <div className="entregas-container">
      <div className="entregas-toolbar">
        <input
          type="text"
          className="entregas-search"
          placeholder="Buscar por folio (#), nombre de cliente o teléfono..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />

        <div className="entregas-filters">
          {[
            { id: 'todos', label: 'Todas' },
            { id: 'recibido', label: 'Recibido' },
            { id: 'en_proceso', label: 'En proceso' },
            { id: 'listo', label: 'Listas' },
            { id: 'con_saldo', label: 'Con saldo pendiente' },
            { id: 'entregado', label: 'Entregadas' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              className={`entregas-filter-btn ${
                statusFilter === f.id ? 'entregas-filter-btn--active' : ''
              }`}
              onClick={() => setStatusFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="entregas-empty">Cargando notas de servicio...</div>
      ) : filteredSales.length === 0 ? (
        <div className="entregas-empty">
          No se encontraron notas con los filtros actuales.
        </div>
      ) : (
        <div className="entregas-list">
          {filteredSales.map((sale) => {
            const hasDebt = Number(sale.saldo_pendiente) > 0;
            const isDelivered = sale.estado === 'entregado';

            return (
              <article key={sale.folio} className="nota-card">
                <div className="nota-card-top">
                  <div className="nota-folio-group">
                    <span className="nota-folio">Folio #{sale.folio}</span>
                    <span className={`nota-status nota-status--${sale.estado}`}>
                      {STATUS_LABELS[sale.estado] || sale.estado}
                    </span>
                    {hasDebt && !isDelivered && (
                      <span className="nota-lock-badge">
                        🔒 Bloqueada por saldo
                      </span>
                    )}
                  </div>
                  <span className="nota-date">
                    {formatDateTime(sale.fecha)}
                  </span>
                </div>

                <div className="nota-card-body">
                  <div className="nota-client">
                    <strong>{sale.cliente_nombre}</strong>
                    <span>{sale.cliente_telefono || 'Sin teléfono'}</span>
                    <small>
                      {sale.items?.length || 0} servicio(s) · Entrega est.:{' '}
                      {sale.fecha_entrega || 'No definida'}
                    </small>
                  </div>

                  <div className="nota-amounts">
                    <div>
                      <span>Total</span>
                      <strong>${Number(sale.total).toFixed(2)}</strong>
                    </div>
                    <div>
                      <span>Pagado</span>
                      <strong className="text-paid">
                        ${Number(sale.pagado).toFixed(2)}
                      </strong>
                    </div>
                    <div>
                      <span>Saldo</span>
                      <strong className={hasDebt ? 'text-debt' : 'text-paid'}>
                        ${Number(sale.saldo_pendiente).toFixed(2)}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="nota-card-actions">
                  <button
                    type="button"
                    className="nota-btn nota-btn--ghost"
                    onClick={() => handleOpenDetail(sale)}
                  >
                    Ver detalle
                  </button>

                  {!isDelivered && (
                    <>
                      <select
                        className="nota-status-select"
                        value={sale.estado}
                        onChange={(e) =>
                          handleChangeStatus(sale, e.target.value)
                        }
                        aria-label={`Cambiar estado de nota ${sale.folio}`}
                      >
                        <option value="recibido">Recibido</option>
                        <option value="en_proceso">En proceso</option>
                        <option value="listo">Listo para entrega</option>
                      </select>

                      {hasDebt && (
                        <button
                          type="button"
                          className="nota-btn nota-btn--pay"
                          onClick={() => handleOpenPayment(sale)}
                        >
                          💵 Abonar / Liquidar
                        </button>
                      )}

                      <button
                        type="button"
                        className={`nota-btn ${
                          hasDebt ? 'nota-btn--locked' : 'nota-btn--deliver'
                        }`}
                        onClick={() => handleChangeStatus(sale, 'entregado')}
                        title={
                          hasDebt
                            ? 'Liquida el saldo pendiente para habilitar la entrega'
                            : 'Marcar prendas como entregadas'
                        }
                      >
                        {hasDebt ? '🔒 Entregar' : '✅ Entregar'}
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal: Detalle de nota e historial de pagos */}
      <Modal
        isOpen={Boolean(detailSale)}
        onClose={() => setDetailSale(null)}
        title={`Detalle de Nota — Folio #${detailSale?.folio || ''}`}
        icon="📋"
        variant="info"
        footer={
          <button
            type="button"
            className="modal-btn modal-btn--primary"
            onClick={() => setDetailSale(null)}
          >
            Cerrar
          </button>
        }
      >
        {detailSale && (
          <div className="nota-detail-modal">
            <p>
              <strong>Cliente:</strong> {detailSale.cliente_nombre} (
              {detailSale.cliente_telefono || 'Sin teléfono'})
            </p>
            <p>
              <strong>Recibió:</strong> {detailSale.empleado_nombre} ·{' '}
              {formatDateTime(detailSale.fecha)}
            </p>
            {detailSale.notas && (
              <p>
                <strong>Observaciones:</strong> {detailSale.notas}
              </p>
            )}
            {detailSale.estado === 'entregado' && (
              <p className="nota-delivered-info">
                <strong>Entregada el:</strong>{' '}
                {formatDateTime(detailSale.fecha_entregado)} por{' '}
                {detailSale.entregado_por_nombre}
              </p>
            )}

            <hr />
            <strong>Servicios incluidos:</strong>
            <ul className="nota-detail-list">
              {(detailSale.items || []).map((item, idx) => (
                <li key={`${item.id_prod}-${idx}`}>
                  {item.cantidad}x {item.nombre} — $
                  {Number(item.subtotal).toFixed(2)}
                </li>
              ))}
            </ul>

            <hr />
            <strong>Historial de pagos y anticipos:</strong>
            {detailPayments.length === 0 ? (
              <p className="nota-no-payments">Sin pagos registrados aún.</p>
            ) : (
              <ul className="nota-detail-list">
                {detailPayments.map((p) => (
                  <li key={p.id_anticipo}>
                    <strong>${Number(p.monto).toFixed(2)}</strong> (
                    {p.metodo_pago}) · {formatDateTime(p.fecha)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>

      {/* Modal: Registrar abono o liquidación */}
      <Modal
        isOpen={Boolean(paymentSale)}
        onClose={() => setPaymentSale(null)}
        title={`Registrar Pago — Folio #${paymentSale?.folio || ''}`}
        icon="💵"
        variant="success"
        closeOnBackdrop={false}
        footer={
          <>
            <button
              type="button"
              className="modal-btn modal-btn--secondary"
              onClick={() => setPaymentSale(null)}
              disabled={savingPayment}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="abono-form"
              className="modal-btn modal-btn--success"
              disabled={savingPayment}
            >
              {savingPayment ? 'Guardando...' : 'Registrar Pago'}
            </button>
          </>
        }
      >
        {paymentSale && (
          <form id="abono-form" onSubmit={handleConfirmPayment}>
            <p style={{ marginBottom: '12px' }}>
              Cliente: <strong>{paymentSale.cliente_nombre}</strong>
              <br />
              Saldo pendiente actual:{' '}
              <strong style={{ color: '#e52521' }}>
                ${Number(paymentSale.saldo_pendiente).toFixed(2)}
              </strong>
            </p>

            <div className="pos-field" style={{ marginBottom: '12px' }}>
              <label htmlFor="abono-monto">Monto a pagar (MXN) *</label>
              <div className="pos-anticipo-row">
                <input
                  id="abono-monto"
                  type="number"
                  min="0.50"
                  step="0.50"
                  max={paymentSale.saldo_pendiente}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  required
                  autoFocus
                />
                <button
                  type="button"
                  className="pos-pay-all-btn"
                  onClick={() =>
                    setPaymentAmount(
                      Number(paymentSale.saldo_pendiente).toFixed(2)
                    )
                  }
                >
                  Liquidar
                </button>
              </div>
            </div>

            <div className="pos-field">
              <label htmlFor="abono-metodo">Método de pago</label>
              <select
                id="abono-metodo"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="Efectivo">Efectivo</option>
                <option value="Tarjeta">Tarjeta</option>
                <option value="Transferencia">Transferencia</option>
              </select>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal: Confirmación de entrega */}
      <Modal
        isOpen={Boolean(deliverSale)}
        onClose={() => setDeliverSale(null)}
        title={`Confirmar Entrega — Folio #${deliverSale?.folio || ''}`}
        icon="📦"
        variant="success"
        footer={
          <>
            <button
              type="button"
              className="modal-btn modal-btn--secondary"
              onClick={() => setDeliverSale(null)}
              disabled={savingDelivery}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="modal-btn modal-btn--success"
              onClick={handleConfirmDelivery}
              disabled={savingDelivery}
            >
              {savingDelivery ? 'Entregando...' : 'Confirmar Entrega'}
            </button>
          </>
        }
      >
        {deliverSale && (
          <p>
            La nota <strong>#{deliverSale.folio}</strong> de{' '}
            <strong>{deliverSale.cliente_nombre}</strong> se encuentra liquidada
            ($0.00 pendiente). ¿Deseas marcar las prendas como entregadas?
          </p>
        )}
      </Modal>
    </div>
  );
}