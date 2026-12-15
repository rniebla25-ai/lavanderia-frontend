import { useState } from 'react';
import Modal from './Modal';

export default function FundAmountModal({
  isOpen,
  admin,
  employee,
  onCancel,
  onConfirm,
}) {
  const [amount, setAmount] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const handleClose = () => {
    setAmount('');
    setErrorMsg('');
    setSaving(false);
    if (onCancel) onCancel();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const num = Number(amount);

    if (Number.isNaN(num) || num <= 0) {
      setErrorMsg('Ingrese un monto válido mayor a $0.00.');
      return;
    }

    setSaving(true);
    try {
      await onConfirm(num);
      setAmount('');
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo guardar el fondo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Ingresar Fondo de Caja"
      icon="💵"
      variant="success"
      closeOnBackdrop={false}
      footer={
        <>
          <button
            type="button"
            className="modal-btn modal-btn--secondary"
            onClick={handleClose}
            disabled={saving}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="fund-amount-form"
            className="modal-btn modal-btn--success"
            disabled={saving}
          >
            {saving ? 'Guardando...' : 'Guardar Fondo'}
          </button>
        </>
      }
    >
      <p style={{ marginBottom: '12px' }}>
        Autorizado por: <strong>{admin?.name}</strong> (sesión provisional).
        <br />
        Asignar fondo al turno de: <strong>{employee?.name}</strong>.
      </p>

      <form id="fund-amount-form" onSubmit={handleSubmit} noValidate>
        <div className="pos-field">
          <label htmlFor="fund-amount-input">Cantidad de fondo (MXN) *</label>
          <input
            id="fund-amount-input"
            type="number"
            min="1"
            step="0.50"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Ej. 500.00"
            autoFocus
          />
        </div>
        {errorMsg && <p className="pos-inline-error">{errorMsg}</p>}
      </form>
    </Modal>
  );
}