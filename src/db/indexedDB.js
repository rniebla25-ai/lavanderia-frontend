const DB_NAME = 'PlanchitaExpressDB';
const DB_VERSION = 2;

export function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains('empleados')) {
        const storeEmpleados = db.createObjectStore('empleados', {
          keyPath: 'user',
        });
        storeEmpleados.createIndex('id_emp', 'id_emp', { unique: true });
      }

      if (!db.objectStoreNames.contains('session')) {
        db.createObjectStore('session', { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getAllEmployees() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('empleados', 'readonly');
    const store = tx.objectStore('empleados');
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

export async function saveEmployees(employeesList) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('empleados', 'readwrite');
    const store = tx.objectStore('empleados');

    (employeesList || []).forEach((emp) => store.put(emp));

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function searchEmployeesByUser(user) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('empleados', 'readonly');
    const store = tx.objectStore('empleados');
    const key = (user || '').trim().toLowerCase();
    const request = store.get(key);

    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

export async function SaveSession(employee) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('session', 'readwrite');
    const store = tx.objectStore('session');

    store.put({
      id: 'active',
      employee,
      fecha_ingreso: new Date().toISOString(),
    });

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getActiveSession() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('session', 'readonly');
    const store = tx.objectStore('session');
    const request = store.get('active');

    request.onsuccess = () =>
      resolve(request.result ? request.result.employee : null);
    request.onerror = () => reject(request.error);
  });
}

export async function closeActiveSession() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('session', 'readwrite');
    const store = tx.objectStore('session');

    store.delete('active');

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}