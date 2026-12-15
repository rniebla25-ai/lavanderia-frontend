import {
  STORES,
  getAllRecords,
  putManyRecords,
  addRecord,
} from '../db/indexedDB';

export async function initAppData() {
  const existingProducts = await getAllRecords(STORES.PRODUCTOS);
  if (existingProducts.length === 0) {
    const response = await fetch('/data/productos.json');
    if (response.ok) {
      const productsJSON = await response.json();
      await putManyRecords(STORES.PRODUCTOS, productsJSON);
    }
  }

  const existingClients = await getAllRecords(STORES.CLIENTES);
  if (existingClients.length === 0) {
    await addRecord(STORES.CLIENTES, {
      nombre: 'Público en general',
      telefono: '0000000000',
      notas: 'Cliente de mostrador sin registro previo',
      fecha_registro: new Date().toISOString(),
    });
  }
}