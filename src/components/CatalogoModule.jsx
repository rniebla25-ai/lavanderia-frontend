import { useState, useEffect, useMemo } from 'react';
import Toastify from 'toastify-js';
import Modal from './Modal';
import {
  getAllProducts,
  saveProduct,
  toggleProductStatus,
} from '../services/catalogService';
import '../styles/catalogs.css';

const EMPTY_PRODUCT = {
  id_prod: null,
  nombre: '',
  categoria: 'Planchado',
  precio: '',
  unidad: 'pieza',
  requiere_planchado: true,
  piezas_equivalentes: 1,
  activo: true,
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

export default function CatalogoModule() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(EMPTY_PRODUCT);
  const [saving, setSaving] = useState(false);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await getAllProducts();
      setProducts(data);
    } catch {
      notify('Error al cargar el catálogo de servicios.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        p.categoria.toLowerCase().includes(q)
    );
  }, [products, search]);

  const handleOpenNew = () => {
    setFormData(EMPTY_PRODUCT);
    setShowForm(true);
  };

  const handleOpenEdit = (prod) => {
    setFormData({
      id_prod: prod.id_prod,
      nombre: prod.nombre,
      categoria: prod.categoria,
      precio: String(prod.precio),
      unidad: prod.unidad || 'pieza',
      requiere_planchado: Boolean(prod.requiere_planchado),
      piezas_equivalentes: prod.piezas_equivalentes || 1,
      activo: prod.activo !== false,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveProduct(formData);
      setShowForm(false);
      notify(
        formData.id_prod
          ? 'Servicio actualizado.'
          : 'Servicio agregado al catálogo.'
      );
      await loadProducts();
    } catch (err) {
      notify(err.message, 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (prod) => {
    try {
      const updated = await toggleProductStatus(prod.id_prod);
      notify(
        updated.activo
          ? `"${updated.nombre}" activado en POS.`
          : `"${updated.nombre}" ocultado del POS.`
      );
      await loadProducts();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="catalog-container">
      <div className="catalog-toolbar">
        <input
          type="text"
          className="catalog-search"
          placeholder="Buscar servicio o categoría..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          className="catalog-add-btn"
          onClick={handleOpenNew}
        >
          + Nuevo Servicio
        </button>
      </div>

      <div className="catalog-card">
        {loading ? (
          <p className="catalog-empty">Cargando servicios...</p>
        ) : filtered.length === 0 ? (
          <p className="catalog-empty">No se encontraron servicios.</p>
        ) : (
          <div className="catalog-table-wrap">
            <table className="catalog-table">
              <thead>
                <tr>
                  <th>Servicio</th>
                  <th>Categoría</th>
                  <th>Precio</th>
                  <th>Planchado</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((prod) => {
                  const isActive = prod.activo !== false;
                  return (
                    <tr key={prod.id_prod}>
                      <td>
                        <strong>{prod.nombre}</strong>
                        <div className="catalog-subtext">
                          Unidad: {prod.unidad}
                        </div>
                      </td>
                      <td>{prod.categoria}</td>
                      <td>
                        <strong>${Number(prod.precio).toFixed(2)}</strong>
                      </td>
                      <td>
                        {prod.requiere_planchado
                          ? `Sí (${prod.piezas_equivalentes || 1} pz)`
                          : 'No'}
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
                            onClick={() => handleOpenEdit(prod)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className={`cat-btn ${
                              isActive ? 'cat-btn--danger' : 'cat-btn--success'
                            }`}
                            onClick={() => handleToggle(prod)}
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

      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title={formData.id_prod ? 'Editar Servicio' : 'Nuevo Servicio'}
        icon="🏷️"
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
              form="product-crud-form"
              className="modal-btn modal-btn--primary"
              disabled={saving}
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </>
        }
      >
        <form
          id="product-crud-form"
          className="catalog-form"
          onSubmit={handleSubmit}
        >
          <div className="pos-field">
            <label htmlFor="prod-nombre">Nombre del servicio *</label>
            <input
              id="prod-nombre"
              type="text"
              value={formData.nombre}
              onChange={(e) =>
                setFormData({ ...formData, nombre: e.target.value })
              }
              required
              autoFocus
            />
          </div>

          <div className="pos-two-cols">
            <div className="pos-field">
              <label htmlFor="prod-cat">Categoría</label>
              <select
                id="prod-cat"
                value={formData.categoria}
                onChange={(e) =>
                  setFormData({ ...formData, categoria: e.target.value })
                }
              >
                <option value="Planchado">Planchado</option>
                <option value="Lavandería">Lavandería</option>
                <option value="Mixto">Mixto</option>
                <option value="Edredones">Edredones</option>
                <option value="Otros">Otros</option>
              </select>
            </div>

            <div className="pos-field">
              <label htmlFor="prod-precio">Precio (MXN) *</label>
              <input
                id="prod-precio"
                type="number"
                min="1"
                step="0.50"
                value={formData.precio}
                onChange={(e) =>
                  setFormData({ ...formData, precio: e.target.value })
                }
                required
              />
            </div>
          </div>

          <div className="pos-two-cols">
            <div className="pos-field">
              <label htmlFor="prod-unidad">Unidad</label>
              <input
                id="prod-unidad"
                type="text"
                value={formData.unidad}
                onChange={(e) =>
                  setFormData({ ...formData, unidad: e.target.value })
                }
                placeholder="pieza / docena / carga"
              />
            </div>

            {formData.requiere_planchado && (
              <div className="pos-field">
                <label htmlFor="prod-piezas">Piezas equivalentes</label>
                <input
                  id="prod-piezas"
                  type="number"
                  min="1"
                  step="1"
                  value={formData.piezas_equivalentes}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      piezas_equivalentes: e.target.value,
                    })
                  }
                />
              </div>
            )}
          </div>

          <label className="catalog-checkbox">
            <input
              type="checkbox"
              checked={formData.requiere_planchado}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  requiere_planchado: e.target.checked,
                })
              }
            />
            Este servicio requiere planchado a destajo ($4.90/pz)
          </label>
        </form>
      </Modal>
    </div>
  );
}