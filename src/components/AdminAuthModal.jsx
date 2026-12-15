import { useState } from 'react';
import Modal from './Modal';
import { verifyAdminCredentials } from '../services/authService';

export default function AdminAuthModal({
  isOpen,
  onClose,
  onAuthorized,
  title = 'Autorización de Administrador',
  subtitle = 'Ingrese las credenciales de un administrador para continuar.',
}) {
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const resetAndClose = () => {
    setUser('');
    setPassword('');
    setErrorMsg('');
    setLoading(false);
    if (onClose) onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!user.trim() || !password) {
      setErrorMsg('Complete usuario y contraseña.');
      return;
    }

    setLoading(true);
    try {
      const result = await verifyAdminCredentials(user, password);
      if (!result.ok) {
        setErrorMsg(result.mensaje);
        return;
      }

      const validatedAdmin = result.admin;
      setUser('');
      setPassword('');
      setErrorMsg('');
      onAuthorized(validatedAdmin);
    } catch {
      setErrorMsg('Error al validar credenciales. Intente de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={resetAndClose}
      title={title}
      icon="🛡️"
      variant="warning"
      closeOnBackdrop={false}
      footer={
        <>
          <button
            type="button"
            className="modal-btn modal-btn--secondary"
            onClick={resetAndClose}
            disabled={loading}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="admin-auth-form"
            className="modal-btn modal-btn--primary"
            disabled={loading}
          >
            {loading ? 'Validando...' : 'Autorizar'}
          </button>
        </>
      }
    >
      <p style={{ marginBottom: '14px' }}>{subtitle}</p>

      <form id="admin-auth-form" onSubmit={handleSubmit} noValidate>
        <div className="pos-field" style={{ marginBottom: '12px' }}>
          <label htmlFor="admin-user-input">Usuario Administrador *</label>
          <input
            id="admin-user-input"
            type="text"
            value={user}
            onChange={(e) => setUser(e.target.value)}
            placeholder="Usuario de administrador"
            autoComplete="off"
            autoFocus
          />
        </div>

        <div className="pos-field">
          <label htmlFor="admin-pass-input">Contraseña *</label>
          <input
            id="admin-pass-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Contraseña"
            autoComplete="off"
          />
        </div>

        {errorMsg && <p className="pos-inline-error">{errorMsg}</p>}
      </form>
    </Modal>
  );
}