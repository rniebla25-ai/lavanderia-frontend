import {
  STORES,
  getAllRecords,
  getRecordByKey,
  getRecordsByIndex,
  addRecord,
  putRecord,
} from '../db/indexedDB';

export async function getAllSales() {
  const sales = await getAllRecords(STORES.VENTAS);
  return sales.sort((a, b) => Number(b.folio) - Number(a.folio));
}

export async function getPaymentsByFolio(folio) {
  const payments = await getRecordsByIndex(
    STORES.ANTICIPOS,
    'folio',
    Number(folio)
  );
  return payments.sort(
    (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
  );
}

export async function registerSalePayment({
  folio,
  monto,
  metodoPago,
  employee,
  shift,
}) {
  const sale = await getRecordByKey(STORES.VENTAS, Number(folio));
  if (!sale) {
    throw new Error('No se encontró la nota seleccionada.');
  }

  if (sale.estado === 'entregado') {
    throw new Error('Esta nota ya fue entregada.');
  }

  const numericAmount = Number(Number(monto).toFixed(2));
  const currentSaldo = Number(Number(sale.saldo_pendiente).toFixed(2));

  if (Number.isNaN(numericAmount) || numericAmount <= 0) {
    throw new Error('Ingrese un monto válido mayor a $0.00.');
  }

  if (numericAmount > currentSaldo) {
    throw new Error(
      `El abono no puede superar el saldo pendiente ($${currentSaldo.toFixed(2)}).`
    );
  }

  const now = new Date().toISOString();
  const nuevoPagado = Number((Number(sale.pagado) + numericAmount).toFixed(2));
  const nuevoSaldo = Number((Number(sale.total) - nuevoPagado).toFixed(2));

  const updatedSale = {
    ...sale,
    pagado: nuevoPagado,
    saldo_pendiente: nuevoSaldo < 0 ? 0 : nuevoSaldo,
  };

  await putRecord(STORES.VENTAS, updatedSale);

  await addRecord(STORES.ANTICIPOS, {
    folio: Number(folio),
    monto: numericAmount,
    metodo_pago: metodoPago || 'Efectivo',
    tipo: updatedSale.saldo_pendiente === 0 ? 'liquidacion' : 'abono',
    fecha: now,
    id_emp: employee.id_emp,
    empleado_nombre: employee.name,
    id_turno: shift?.id_turno || null,
  });

  return updatedSale;
}

export async function updateSaleStatus({ folio, newStatus, employee }) {
  const sale = await getRecordByKey(STORES.VENTAS, Number(folio));
  if (!sale) {
    throw new Error('No se encontró la nota seleccionada.');
  }

  if (newStatus === 'entregado' && Number(sale.saldo_pendiente) > 0) {
    throw new Error(
      `Entrega bloqueada: la nota #${folio} tiene un saldo pendiente de $${Number(
        sale.saldo_pendiente
      ).toFixed(2)}. Debe liquidarse antes de entregar.`
    );
  }

  const updatedSale = {
    ...sale,
    estado: newStatus,
    ...(newStatus === 'entregado'
      ? {
          fecha_entregado: new Date().toISOString(),
          entregado_por_id: employee?.id_emp || null,
          entregado_por_nombre: employee?.name || '',
        }
      : {}),
  };

  await putRecord(STORES.VENTAS, updatedSale);
  return updatedSale;
}