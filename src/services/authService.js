import {
  getAllEmployees,
  saveEmployees,
  searchEmployeesByUser,
  SaveSession,
  getActiveSession,
  closeActiveSession,
} from '../db/indexedDB';

const USE_RUST_BACKEND = false;
const API_BASE_URL = 'http://localhost:8080/api';

async function encryptSHA256(text) {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function InitEmployeesFromJSON() {
  const existing = await getAllEmployees();
  if (existing.length > 0) return;

  const answer = await fetch('/data/empleados.json');
  if (!answer.ok) {
    throw new Error('No se pudo obtener la lista de empleados. (code: 252-90 JSON)');
  }

  const empleadosJSON = await answer.json();
  const employeesWithHash = await Promise.all(
    empleadosJSON.map(async (emp) => ({
      id_emp: emp.id_emp,
      name: emp.name,
      user: emp.user.trim().toLowerCase(),
      password_hash: await encryptSHA256(emp.initial_password),
      role: emp.role,
      payment_scheme: emp.payment_scheme,
      active: emp.active,
    }))
  );

  await saveEmployees(employeesWithHash);
}

export async function authenticateEmployee(user, password) {
  const cleanUser = (user || '').trim().toLowerCase();

  if (USE_RUST_BACKEND) {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: cleanUser, password }),
    });

    const data = await response.json();
    if (!response.ok) {
      return { ok: false, mensaje: data.mensaje || 'Credenciales incorrectas.' };
    }

    await SaveSession(data.employee);
    return { ok: true, employee: data.employee };
  }

  await InitEmployeesFromJSON();

  const employee = await searchEmployeesByUser(cleanUser);
  if (!employee) {
    return { ok: false, mensaje: 'El usuario no existe.' };
  }

  if (!employee.active) {
    return {
      ok: false,
      mensaje:
        'El usuario ingresado no se encuentra activo. Contacte al administrador del sistema.',
    };
  }

  const passwordHash = await encryptSHA256(password);
  if (employee.password_hash !== passwordHash) {
    return { ok: false, mensaje: 'La contraseña ingresada es incorrecta.' };
  }

  const { password_hash: _hashOmitido, ...secureEmployee } = employee;
  await SaveSession(secureEmployee);
  return { ok: true, employee: secureEmployee };
}

export async function verifyAdminCredentials(user, password) {
  const cleanUser = (user || '').trim().toLowerCase();
  if (!cleanUser || !password) {
    return { ok: false, mensaje: 'Ingrese usuario y contraseña de administrador.' };
  }

  await InitEmployeesFromJSON();

  const employee = await searchEmployeesByUser(cleanUser);
  if (!employee) {
    return { ok: false, mensaje: 'El usuario ingresado no existe.' };
  }

  if (!employee.active) {
    return { ok: false, mensaje: 'Este usuario se encuentra inactivo.' };
  }

  const normalizedRole = (employee.role || '').trim().toLowerCase();
  if (normalizedRole !== 'administrador') {
    return {
      ok: false,
      mensaje: 'No cuenta con los permisos necesarios para esta acción.',
    };
  }

  const passwordHash = await encryptSHA256(password);
  if (employee.password_hash !== passwordHash) {
    return { ok: false, mensaje: 'Contraseña de administrador incorrecta.' };
  }

  const { password_hash: _omitted, ...secureAdmin } = employee;
  return { ok: true, admin: secureAdmin };
}

export { getActiveSession, closeActiveSession };