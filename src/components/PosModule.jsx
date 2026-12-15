import { useState, useEffect, useMemo } from 'react';
import Toastify from 'toastify-js';
import Modal from './Modal';
import {
  getActiveProducts,
  getAllClients,
  createQuickClient,
  registerSale,
} from '../services/posService';
import '../styles/pos.css';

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

export default function PosModule({
  employee,
  activeShift,
  requiresFund,
  onRequireFundWarning,
}) {
  const [products, setProducts] = useState([]);
  const [clients, setClients] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [cart, setCart] = useState([]);

  const [anticipo, setAnticipo] = useState('');
  const [metodoPago, setMetodoPago] = useState('Efectivo');
  const [fechaEntrega, setFechaEntrega] = useState('');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  // Modal cliente rápido
  const [showClientModal, setShowClientModal] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');

  // Modal ticket generado
  const [ticketData, setTicketData] = useState(null);

  useEffect(() => {
    Promise.all([getActiveProducts(), getAllClients()])
      .then(([prods, cls]) => {
        setProducts(prods);
        setClients(cls);
        if (cls.length > 0) {
          setSelectedClientId(String(cls[0].id_cliente));
        }
      })
      .catch(() => notify('Error al cargar catálogo o clientes.', 'error'));
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.categoria)));
    return ['Todas', ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCat =
        selectedCategory === 'Todas' || p.categoria === selectedCategory;
      const matchesSearch = p.nombre
        .toLowerCase()
        .includes(searchTerm.trim().toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [products, selectedCategory, searchTerm]);

  const total = useMemo(
    () => cart.reduce((sum, item) => sum + item.precio * item.cantidad, 0),
    [cart]
  );

  const numericAnticipo = Math.max(0, Number(anticipo) || 0);
  const saldoPendiente = Math.max(0, total - numericAnticipo);

  const addToCart = (product) => {
    if (requiresFund) {
      onRequireFundWarning();
      return;
    }

    setCart((prev) => {
      const exists = prev.find((i) => i.id_prod === product.id_prod);
      if (exists) {
        return prev.map((i) =>
          i.id_prod === product.id_prod ? { ...i, cantidad: i.cantidad + 1 } : i
        );
      }
      return [...prev, { ...product, cantidad: 1 }];
    });
  };

  const updateQty = (id_prod, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id_prod === id_prod
            ? { ...item, cantidad: item.cantidad + delta }
            : item
        )
        .filter((item) => item.cantidad > 0)
    );
  };

  const handleSaveQuickClient = async (e) => {
    e.preventDefault();
    try {
      const created = await createQuickClient({
        nombre: newClientName,
        telefono: newClientPhone,
      });
      setClients((prev) => [...prev, created]);
      setSelectedClientId(String(created.id_cliente));
      setNewClientName('');
      setNewClientPhone('');
      setShowClientModal(false);
      notify(`Cliente "${created.nombre}" registrado.`);
    } catch (err) {
      notify(err.message, 'warning');
    }
  };

  const handleConfirmSale = async () => {
    if (requiresFund) {
      onRequireFundWarning();
      return;
    }

    if (cart.length === 0) {
      notify('Agrega al menos un servicio a la nota.', 'warning');
      return;
    }

    if (numericAnticipo > total) {
      notify('El anticipo no puede ser mayor al total de la nota.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const clientObj = clients.find(
        (c) => String(c.id_cliente) === String(selectedClientId)
      );

      const savedSale = await registerSale({
        client: clientObj,
        items: cart,
        anticipo: numericAnticipo,
        metodoPago,
        fechaEntrega,
        notas,
        employee,
        shift: activeShift,
      });

      setTicketData(savedSale);
      setCart([]);
      setAnticipo('');
      setNotas('');
      setFechaEntrega('');
      notify(`Nota #${savedSale.folio} registrada con éxito.`);
    } catch (err) {
      notify(err.message || 'No se pudo registrar la venta.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pos-container">
      <section className="pos-catalog">
        <div className="pos-toolbar">
          <input
            type="text"
            className="pos-search"
            placeholder="Buscar servicio o prenda..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <div className="pos-categories">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`pos-cat-btn ${
                  selectedCategory === cat ? 'pos-cat-btn--active' : ''
                }`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="pos-grid">
          {filteredProducts.map((prod) => (
            <button
              key={prod.id_prod}
              type="button"
              className="pos-product-card"
              onClick={() => addToCart(prod)}
            >
              <span className="pos-product-cat">{prod.categoria}</span>
              <strong className="pos-product-name">{prod.nombre}</strong>
              <span className="pos-product-price">
                ${Number(prod.precio).toFixed(2)}{' '}
                <small>/ {prod.unidad}</small>
              </span>
            </button>
          ))}
        </div>
      </section>

      <aside className="pos-cart">
        <div className="pos-cart-header">
          <h3>Nueva Nota de Servicio</h3>
          <button
            type="button"
            className="pos-clear-btn"
            onClick={() => setCart([])}
            disabled={cart.length === 0}
          >
            Vaciar
          </button>
        </div>

        <div className="pos-field">
          <label htmlFor="pos-client-select">Cliente</label>
          <div className="pos-client-row">
            <select
              id="pos-client-select"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
            >
              {clients.map((c) => (
                <option key={c.id_cliente} value={c.id_cliente}>
                  {c.nombre} ({c.telefono})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="pos-add-client-btn"
              onClick={() => setShowClientModal(true)}
              title="Nuevo cliente"
            >
              + Nuevo
            </button>
          </div>
        </div>

        <div className="pos-cart-items">
          {cart.length === 0 ? (
            <p className="pos-empty">
              Selecciona servicios del catálogo para agregarlos a la nota.
            </p>
          ) : (
            cart.map((item) => (
              <div key={item.id_prod} className="pos-cart-row">
                <div className="pos-cart-info">
                  <strong>{item.nombre}</strong>
                  <span>
                    ${item.precio.toFixed(2)} c/u · Subtotal: $
                    {(item.precio * item.cantidad).toFixed(2)}
                  </span>
                </div>
                <div className="pos-qty-controls">
                  <button
                    type="button"
                    onClick={() => updateQty(item.id_prod, -1)}
                  >
                    −
                  </button>
                  <span>{item.cantidad}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(item.id_prod, 1)}
                  >
                    +
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="pos-payment-box">
          <div className="pos-two-cols">
            <div className="pos-field">
              <label htmlFor="pos-metodo">Método de pago</label>
              <select
                id="pos-metodo"
                value={metodoPago}
                onChange={(e) => setMetodoPago(e.target.value)}
              >
                <option value="Efectivo">Efectivo</option>
                <option value="Tarjeta">Tarjeta</option>
                <option value="Transferencia">Transferencia</option>
              </select>
            </div>

            <div className="pos-field">
              <label htmlFor="pos-anticipo">Anticipo ($)</label>
              <div className="pos-anticipo-row">
                <input
                  id="pos-anticipo"
                  type="number"
                  min="0"
                  step="0.50"
                  max={total}
                  value={anticipo}
                  onChange={(e) => setAnticipo(e.target.value)}
                  placeholder="0.00"
                />
                <button
                  type="button"
                  className="pos-pay-all-btn"
                  onClick={() => setAnticipo(total.toFixed(2))}
                  disabled={total === 0}
                >
                  Todo
                </button>
              </div>
            </div>
          </div>

          <div className="pos-two-cols">
            <div className="pos-field">
              <label htmlFor="pos-entrega">Entrega estimada</label>
              <input
                id="pos-entrega"
                type="date"
                value={fechaEntrega}
                onChange={(e) => setFechaEntrega(e.target.value)}
              />
            </div>

            <div className="pos-field">
              <label htmlFor="pos-notas">Observaciones</label>
              <input
                id="pos-notas"
                type="text"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Ej. sin suavizante"
              />
            </div>
          </div>

          <div className="pos-totals">
            <div>
              <span>Total:</span>
              <strong>${total.toFixed(2)}</strong>
            </div>
            <div>
              <span>Anticipo:</span>
              <span>${numericAnticipo.toFixed(2)}</span>
            </div>
            <div className="pos-saldo">
              <span>Saldo pendiente:</span>
              <strong>${saldoPendiente.toFixed(2)}</strong>
            </div>
          </div>

          <button
            type="button"
            className="pos-submit-btn"
            onClick={handleConfirmSale}
            disabled={saving || cart.length === 0}
          >
            {saving ? 'Registrando...' : 'Registrar Nota y Generar Folio'}
          </button>
        </div>
      </aside>

      {/* Modal: Nuevo cliente rápido */}
      <Modal
        isOpen={showClientModal}
        onClose={() => setShowClientModal(false)}
        title="Registrar Nuevo Cliente"
        icon="👤"
        variant="info"
        footer={
          <>
            <button
              type="button"
              className="modal-btn modal-btn--secondary"
              onClick={() => setShowClientModal(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="quick-client-form"
              className="modal-btn modal-btn--primary"
            >
              Guardar Cliente
            </button>
          </>
        }
      >
        <form id="quick-client-form" onSubmit={handleSaveQuickClient}>
          <div className="pos-field" style={{ marginBottom: '12px' }}>
            <label htmlFor="qc-name">Nombre completo *</label>
            <input
              id="qc-name"
              type="text"
              value={newClientName}
              onChange={(e) => setNewClientName(e.target.value)}
              placeholder="Ej. María López"
              required
            />
          </div>
          <div className="pos-field">
            <label htmlFor="qc-phone">Teléfono</label>
            <input
              id="qc-phone"
              type="tel"
              value={newClientPhone}
              onChange={(e) => setNewClientPhone(e.target.value)}
              placeholder="Ej. 6671234567"
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Resumen de ticket generado */}
      <Modal
        isOpen={Boolean(ticketData)}
        onClose={() => setTicketData(null)}
        title={`Nota Registrada — Folio #${ticketData?.folio || ''}`}
        icon="🧾"
        variant="success"
        footer={
          <button
            type="button"
            className="modal-btn modal-btn--primary"
            onClick={() => setTicketData(null)}
          >
            Aceptar
          </button>
        }
      >
        {ticketData && (
          <div className="pos-ticket-summary">
            <p>
              <strong>Cliente:</strong> {ticketData.cliente_nombre}
            </p>
            <p>
              <strong>Atendió:</strong> {ticketData.empleado_nombre}
            </p>
            <hr />
            <ul>
              {ticketData.items.map((i) => (
                <li key={i.id_prod}>
                  {i.cantidad}x {i.nombre} — ${i.subtotal.toFixed(2)}
                </li>
              ))}
            </ul>
            <hr />
            <p>
              <strong>Total:</strong> ${ticketData.total.toFixed(2)}
            </p>
            <p>
              <strong>Pagado ({ticketData.metodo_pago}):</strong> $
              {ticketData.pagado.toFixed(2)}
            </p>
            <p className="pos-ticket-saldo">
              <strong>Saldo pendiente:</strong> $
              {ticketData.saldo_pendiente.toFixed(2)}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}