import { STORES, getAllRecords, addRecord } from '../db/indexedDB';

export async function getActiveProducts() {
  const all = await getAllRecords(STORES.PRODUCTOS);
  return all.filter((p) => p.activo !== false);
}

export async function getAllClients() {
  return getAllRecords(STORES.CLIENTES);
}

export async function createQuickClient({ nombre, telefono, notas = '' }) {
  const cleanName = (nombre || '').trim();
  if (!cleanName) {
    throw new Error('El nombre del cliente es obligatorio.');
  }

  const newClient = {
    nombre: cleanName,
    telefono: (telefono || '').trim() || 'Sin teléfono',
    notas: notas.trim(),
    fecha_registro: new Date().toISOString(),
  };

  const id_cliente = await addRecord(STORES.CLIENTES, newClient);
  return { ...newClient, id_cliente };
}

export async function registerSale({
  client,
  items,
  anticipo,
  metodoPago,
  fechaEntrega,
  notas,
  employee,
  shift,
}) {
  if (!items || items.length === 0) {
    throw new Error('Agregue al menos un servicio a la nota.');
  }

  const total = Number(
    items.reduce((sum, item) => sum + item.precio * item.cantidad, 0).toFixed(2)
  );
  const pagado = Number((Number(anticipo) || 0).toFixed(2));

  if (pagado < 0 || pagado > total) {
    throw new Error('El anticipo debe estar entre $0.00 y el total de la nota.');
  }

  const saldo_pendiente = Number((total - pagado).toFixed(2));
  const now = new Date().toISOString();

  const saleData = {
    id_cliente: client?.id_cliente || 1,
    cliente_nombre: client?.nombre || 'Público en general',
    cliente_telefono: client?.telefono || '',
    items: items.map((item) => ({
      id_prod: item.id_prod,
      nombre: item.nombre,
      precio: item.precio,
      cantidad: item.cantidad,
      subtotal: Number((item.precio * item.cantidad).toFixed(2)),
      requiere_planchado: Boolean(item.requiere_planchado),
      piezas_equivalentes: item.piezas_equivalentes || 1,
    })),
    total,
    pagado,
    saldo_pendiente,
    estado: 'recibido',
    fecha: now,
    fecha_entrega: fechaEntrega || '',
    notas: (notas || '').trim(),
    id_emp: employee.id_emp,
    empleado_nombre: employee.name,
    id_turno: shift?.id_turno || null,
  };

  const folio = await addRecord(STORES.VENTAS, saleData);

  if (pagado > 0) {
    await addRecord(STORES.ANTICIPOS, {
      folio,
      monto: pagado,
      metodo_pago: metodoPago || 'Efectivo',
      tipo: saldo_pendiente === 0 ? 'liquidacion_inicial' : 'anticipo_inicial',
      fecha: now,
      id_emp: employee.id_emp,
      id_turno: shift?.id_turno || null,
    });
  }

  return { ...saleData, folio, metodo_pago: metodoPago };
}