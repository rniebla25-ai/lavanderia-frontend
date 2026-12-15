import {
  STORES,
  getAllRecords,
  getRecordByKey,
  getRecordsByIndex,
  addRecord,
  putRecord,
} from '../db/indexedDB';

async function hashPasswordSHA256(password) {
  const data = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function getClientsWithStats() {
  const [clients, sales] = await Promise.all([
    getAllRecords(STORES.CLIENTES),
    getAllRecords(STORES.VENTAS),
  ]);

  return clients
    .map((client) => {
      const clientSales = sales.filter(
        (s) => Number(s.id_cliente) === Number(client.id_cliente)
      );
      const saldoTotal = clientSales.reduce(
        (sum, s) => sum + (Number(s.saldo_pendiente) || 0),
        0
      );
      return {
        ...client,
        total_notas: clientSales.length,
        saldo_total: Number(saldoTotal.toFixed(2)),
      };
    })
    .sort((a, b) => Number(a.id_cliente) - Number(b.id_cliente));
}

export async function getClientSalesHistory(id_cliente) {
  const sales = await getRecordsByIndex(
    STORES.VENTAS,
    'id_cliente',
    Number(id_cliente)
  );
  return sales.sort((a, b) => Number(b.folio) - Number(a.folio));
}

export async function saveClient({ id_cliente, nombre, telefono, notas = '' }) {
  const cleanName = (nombre || '').trim();
  if (!cleanName) {
    throw new Error('El nombre del cliente es obligatorio.');
  }

  if (id_cliente) {
    const existing = await getRecordByKey(STORES.CLIENTES, Number(id_cliente));
    if (!existing) throw new Error('No se encontró el cliente.');

    const updated = {
      ...existing,
      nombre: cleanName,
      telefono: (telefono || '').trim() || 'Sin teléfono',
      notas: notas.trim(),
    };
    await putRecord(STORES.CLIENTES, updated);
    return updated;
  }

  const newRecord = {
    nombre: cleanName,
    telefono: (telefono || '').trim() || 'Sin teléfono',
    notas: notas.trim(),
    fecha_registro: new Date().toISOString(),
  };
  const newId = await addRecord(STORES.CLIENTES, newRecord);
  return { ...newRecord, id_cliente: newId };
}


export async function getAllProducts() {
  const products = await getAllRecords(STORES.PRODUCTOS);
  return products.sort((a, b) => Number(a.id_prod) - Number(b.id_prod));
}

export async function saveProduct({
  id_prod,
  nombre,
  categoria,
  precio,
  unidad,
  requiere_planchado,
  piezas_equivalentes,
  activo = true,
}) {
  const cleanName = (nombre || '').trim();
  const cleanCat = (categoria || '').trim() || 'General';
  const numPrice = Number(precio);
  const numPiezas = Math.max(1, parseInt(piezas_equivalentes, 10) || 1);

  if (!cleanName) {
    throw new Error('El nombre del servicio es obligatorio.');
  }
  if (Number.isNaN(numPrice) || numPrice <= 0) {
    throw new Error('Ingresa un precio válido mayor a $0.00.');
  }

  const payload = {
    nombre: cleanName,
    categoria: cleanCat,
    precio: Number(numPrice.toFixed(2)),
    unidad: (unidad || 'pieza').trim(),
    requiere_planchado: Boolean(requiere_planchado),
    piezas_equivalentes: requiere_planchado ? numPiezas : 1,
    activo: Boolean(activo),
  };

  if (id_prod) {
    const updated = { ...payload, id_prod: Number(id_prod) };
    await putRecord(STORES.PRODUCTOS, updated);
    return updated;
  }

  const newId = await addRecord(STORES.PRODUCTOS, payload);
  return { ...payload, id_prod: newId };
}

export async function toggleProductStatus(id_prod) {
  const existing = await getRecordByKey(STORES.PRODUCTOS, Number(id_prod));
  if (!existing) throw new Error('No se encontró el servicio.');

  const updated = { ...existing, activo: existing.activo === false };
  await putRecord(STORES.PRODUCTOS, updated);
  return updated;
}

export async function getAllStaff() {
  const staff = await getAllRecords(STORES.EMPLEADOS);
  return staff.sort((a, b) => Number(a.id_emp) - Number(b.id_emp));
}

export async function saveEmployee({
  isEditing,
  user,
  name,
  role,
  payment_scheme,
  password,
  active = true,
}) {
  const cleanUser = (user || '').trim().toLowerCase();
  const cleanName = (name || '').trim();

  if (!cleanUser || /\s/.test(cleanUser)) {
    throw new Error('Ingresa un usuario válido (sin espacios).');
  }
  if (!cleanName) {
    throw new Error('El nombre del empleado es obligatorio.');
  }

  const existing = await getRecordByKey(STORES.EMPLEADOS, cleanUser);

  if (!isEditing) {
    if (existing) {
      throw new Error(`El usuario "${cleanUser}" ya está registrado.`);
    }
    if (!password || password.length < 4) {
      throw new Error('La contraseña debe tener al menos 4 caracteres.');
    }

    const allStaff = await getAllRecords(STORES.EMPLEADOS);
    const maxId = allStaff.reduce(
      (max, emp) => Math.max(max, Number(emp.id_emp) || 100),
      100
    );

    const password_hash = await hashPasswordSHA256(password);
    const newEmp = {
      id_emp: maxId + 1,
      user: cleanUser,
      name: cleanName,
      role,
      payment_scheme: payment_scheme || 'Fijo',
      password_hash,
      active: Boolean(active),
      saldo_pendiente: 0,
    };

    await putRecord(STORES.EMPLEADOS, newEmp);
    return newEmp;
  }

  if (!existing) {
    throw new Error('No se encontró el empleado a editar.');
  }

  let password_hash = existing.password_hash;
  if (password && password.trim().length > 0) {
    if (password.length < 4) {
      throw new Error('La nueva contraseña debe tener al menos 4 caracteres.');
    }
    password_hash = await hashPasswordSHA256(password);
  }

  const updatedEmp = {
    ...existing,
    name: cleanName,
    role,
    payment_scheme: payment_scheme || existing.payment_scheme,
    password_hash,
    active: Boolean(active),
  };

  await putRecord(STORES.EMPLEADOS, updatedEmp);
  return updatedEmp;
}

export async function toggleEmployeeStatus(user, currentUser) {
  const cleanUser = (user || '').trim().toLowerCase();
  if (cleanUser === (currentUser || '').trim().toLowerCase()) {
    throw new Error('No puedes desactivar tu propia cuenta en sesión.');
  }

  const existing = await getRecordByKey(STORES.EMPLEADOS, cleanUser);
  if (!existing) throw new Error('Empleado no encontrado.');

  const updated = { ...existing, active: !existing.active };
  await putRecord(STORES.EMPLEADOS, updated);
  return updated;
}

export async function settleEmployeeDebt(user) {
  const cleanUser = (user || '').trim().toLowerCase();
  const existing = await getRecordByKey(STORES.EMPLEADOS, cleanUser);
  if (!existing) throw new Error('Empleado no encontrado.');

  const updated = { ...existing, saldo_pendiente: 0 };
  await putRecord(STORES.EMPLEADOS, updated);
  return updated;
}