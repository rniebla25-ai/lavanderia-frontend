import { useState, useEffect, useMemo } from 'react';
import Toastify from 'toastify-js';
import Modal from './Modal';
import {
  getClientsWithStats,
  getClientSalesHistory,
  saveClient,
} from '../services/catalogService';
import '../styles/catalogs.css';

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

export default function ClientesModule() {
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Modal alta / edición
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    id_cliente: null,
    nombre: '',
    telefono: '',
    notas: '',
  });
  const [saving, setSaving] = useState(false);

  // Modal historial de notas
  const [historyClient, setHistoryClient] = useState(null);
  const [historySales, setHistorySales] = useState([]);

  const loadClients = async () => {
    setLoading(true);
    try {
      const data = await getClientsWithStats();
      setClients(data);
    } catch {
      notify('Error al cargar clientes.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients();
  }, []);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        (c.nombre || '').toLowerCase().includes(q) ||
        (c.telefono || '').toLowerCase().includes(q)
    );
  }, [clients, search]);

  const openNewModal = () => {
    setFormData({ id_cliente: null, nombre: '', telefono: '', notas: '' });
    setShowForm(true);
  };

  const openEditModal = (client) => {
    setFormData({
      id_cliente: client.id_cliente,
      nombre: client.nombre,
      telefono: client.telefono === 'Sin teléfono' ? '' : client.telefono,
      notas: client.notas || '',
    });
    setShowForm(true);
  };

  const openHistoryModal = async (client) => {
    setHistoryClient(client);
    try {
      const sales = await getClientSalesHistory(client.id_cliente);
      setHistorySales(sales);
    } catch {
      setHistorySales([]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveClient(formData);
      setShowForm(false);
      notify(
        formData.id_cliente
          ? 'Cliente actualizado correctamente.'
          : 'Cliente registrado con éxito.'
      );
      await loadClients();
    } catch (err) {
      notify(err.message, 'warning');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="catalog-container">
      <div className="catalog-toolbar">
        <input
          type="text"
          className="catalog-search"
          placeholder="Buscar cliente por nombre o teléfono..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          className="catalog-add-btn"
          onClick={openNewModal}
        >
          + Nuevo Cliente
        </button>
      </div>

      <div className="catalog-card">
        {loading ? (
          <p className="catalog-empty">Cargando directorio de clientes...</p>
        ) : filteredClients.length === 0 ? (
          <p className="catalog-empty">No se encontraron clientes.</p>
        ) : (
          <div className="catalog-table-wrap">
            <table className="catalog-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nombre</th>
                  <th>Teléfono</th>
                  <th>Notas</th>
                  <th>Saldo Pendiente</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredClients.map((client) => (
                  <tr key={client.id_cliente}>
                    <td>#{client.id_cliente}</td>
                    <td>
                      <strong>{client.nombre}</strong>
                      {client.notas && (
                        <div className="catalog-subtext">{client.notas}</div>
                      )}
                    </td>
                    <td>{client.telefono}</td>
                    <td>{client.total_notas}</td>
                    <td>
                      <strong
                        className={
                          client.saldo_total > 0 ? 'text-debt' : 'text-paid'
                        }
                      >
                        ${client.saldo_total.toFixed(2)}
                      </strong>
                    </td>
                    <td>
                      <div className="catalog-actions">
                        <button
                          type="button"
                          className="cat-btn cat-btn--info"
                          onClick={() => openHistoryModal(client)}
                        >
                          Historial
                        </button>
                        {client.id_cliente !== 1 && (
                          <button
                            type="button"
                            className="cat-btn cat-btn--edit"
                            onClick={() => openEditModal(client)}
                          >
                            Editar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Alta / Edición */}
      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title={formData.id_cliente ? 'Editar Cliente' : 'Nuevo Cliente'}
        icon="👥"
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
              form="client-crud-form"
              className="modal-btn modal-btn--primary"
              disabled={saving}
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </>
        }
      >
        <form
          id="client-crud-form"
          className="catalog-form"
          onSubmit={handleSubmit}
        >
          <div className="pos-field">
            <label htmlFor="cli-nombre">Nombre completo *</label>
            <input
              id="cli-nombre"
              type="text"
              value={formData.nombre}
              onChange={(e) =>
                setFormData({ ...formData, nombre: e.target.value })
              }
              required
              autoFocus
            />
          </div>
          <div className="pos-field">
            <label htmlFor="cli-tel">Teléfono</label>
            <input
              id="cli-tel"
              type="tel"
              value={formData.telefono}
              onChange={(e) =>
                setFormData({ ...formData, telefono: e.target.value })
              }
              placeholder="Ej. 6671234567"
            />
          </div>
          <div className="pos-field">
            <label htmlFor="cli-notas">Notas / Preferencias</label>
            <input
              id="cli-notas"
              type="text"
              value={formData.notas}
              onChange={(e) =>
                setFormData({ ...formData, notas: e.target.value })
              }
              placeholder="Ej. Sin almidón, entrega por la tarde"
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Historial de notas */}
      <Modal
        isOpen={Boolean(historyClient)}
        onClose={() => setHistoryClient(null)}
        title={`Historial — ${historyClient?.nombre || ''}`}
        icon="📋"
        variant="info"
        footer={
          <button
            type="button"
            className="modal-btn modal-btn--primary"
            onClick={() => setHistoryClient(null)}
          >
            Cerrar
          </button>
        }
      >
        {historySales.length === 0 ? (
          <p className="catalog-subtext">
            Este cliente aún no tiene notas registradas.
          </p>
        ) : (
          <ul className="catalog-history-list">
            {historySales.map((s) => (
              <li key={s.folio}>
                <strong>Folio #{s.folio}</strong> · {s.estado} · Total: $
                {Number(s.total).toFixed(2)} · Saldo: $
                {Number(s.saldo_pendiente).toFixed(2)}
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}