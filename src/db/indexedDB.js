const DB_NAME = 'PlanchitaExpressDB';
const DB_VERSION = 3;

export const STORES = {
  EMPLEADOS: 'empleados',
  SESSION: 'session',
  TURNOS_CAJA: 'turnos_caja',
  MOVIMIENTOS_CAJA: 'movimientos_caja',
  CLIENTES: 'clientes',
  PRODUCTOS: 'productos',
  VENTAS: 'ventas',
  ANTICIPOS: 'anticipos',
  TRABAJOS_PLANCHADO: 'trabajos_planchado',
};

export function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(STORES.EMPLEADOS)) {
        const storeEmpleados = db.createObjectStore(STORES.EMPLEADOS, {
          keyPath: 'user',
        });
        storeEmpleados.createIndex('id_emp', 'id_emp', { unique: true });
      }

      if (!db.objectStoreNames.contains(STORES.SESSION)) {
        db.createObjectStore(STORES.SESSION, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORES.TURNOS_CAJA)) {
        const storeTurnos = db.createObjectStore(STORES.TURNOS_CAJA, {
          keyPath: 'id_turno',
          autoIncrement: true,
        });
        storeTurnos.createIndex('id_emp', 'id_emp', { unique: false });
        storeTurnos.createIndex('estado', 'estado', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.MOVIMIENTOS_CAJA)) {
        const storeMovs = db.createObjectStore(STORES.MOVIMIENTOS_CAJA, {
          keyPath: 'id_mov',
          autoIncrement: true,
        });
        storeMovs.createIndex('id_turno', 'id_turno', { unique: false });
        storeMovs.createIndex('tipo', 'tipo', { unique: false });
        storeMovs.createIndex('fecha', 'fecha', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.CLIENTES)) {
        const storeClientes = db.createObjectStore(STORES.CLIENTES, {
          keyPath: 'id_cliente',
          autoIncrement: true,
        });
        storeClientes.createIndex('telefono', 'telefono', { unique: false });
        storeClientes.createIndex('nombre', 'nombre', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.PRODUCTOS)) {
        const storeProductos = db.createObjectStore(STORES.PRODUCTOS, {
          keyPath: 'id_prod',
          autoIncrement: true,
        });
        storeProductos.createIndex('categoria', 'categoria', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.VENTAS)) {
        const storeVentas = db.createObjectStore(STORES.VENTAS, {
          keyPath: 'folio',
          autoIncrement: true,
        });
        storeVentas.createIndex('id_cliente', 'id_cliente', { unique: false });
        storeVentas.createIndex('estado', 'estado', { unique: false });
        storeVentas.createIndex('fecha', 'fecha', { unique: false });
        storeVentas.createIndex('id_turno', 'id_turno', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.ANTICIPOS)) {
        const storeAnticipos = db.createObjectStore(STORES.ANTICIPOS, {
          keyPath: 'id_anticipo',
          autoIncrement: true,
        });
        storeAnticipos.createIndex('folio', 'folio', { unique: false });
        storeAnticipos.createIndex('id_turno', 'id_turno', { unique: false });
        storeAnticipos.createIndex('fecha', 'fecha', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.TRABAJOS_PLANCHADO)) {
        const storeTrabajos = db.createObjectStore(STORES.TRABAJOS_PLANCHADO, {
          keyPath: 'id_trabajo',
          autoIncrement: true,
        });
        storeTrabajos.createIndex('id_emp', 'id_emp', { unique: false });
        storeTrabajos.createIndex('folio', 'folio', { unique: false });
        storeTrabajos.createIndex('estado', 'estado', { unique: false });
        storeTrabajos.createIndex('fecha_fin', 'fecha_fin', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/* =========================================================
   HELPERS GENÉRICOS REUTILIZABLES PARA TODOS LOS MÓDULOS
   ========================================================= */

export async function getAllRecords(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

export async function getRecordByKey(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const request = store.get(key);

    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

export async function getRecordsByIndex(storeName, indexName, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const index = store.index(indexName);
    const request = index.getAll(value);

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

export async function addRecord(storeName, record) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const request = store.add(record);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function putRecord(storeName, record) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const request = store.put(record);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function putManyRecords(storeName, records = []) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);

    records.forEach((item) => store.put(item));

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteRecord(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.delete(key);

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

/* =========================================================
   FUNCIONES EXISTENTES DE EMPLEADOS Y SESIÓN
   ========================================================= */

export async function getAllEmployees() {
  return getAllRecords(STORES.EMPLEADOS);
}

export async function saveEmployees(employeesList) {
  return putManyRecords(STORES.EMPLEADOS, employeesList);
}

export async function searchEmployeesByUser(user) {
  const key = (user || '').trim().toLowerCase();
  return getRecordByKey(STORES.EMPLEADOS, key);
}

export async function SaveSession(employee) {
  return putRecord(STORES.SESSION, {
    id: 'active',
    employee,
    fecha_ingreso: new Date().toISOString(),
  });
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

export async function getActiveSession() {
  const session = await getRecordByKey(STORES.SESSION, 'active');
  return session ? session.employee : null;
}

export async function closeActiveSession() {
  return deleteRecord(STORES.SESSION, 'active');
}