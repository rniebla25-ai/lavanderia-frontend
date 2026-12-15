import {
  STORES,
  getRecordsByIndex,
  addRecord,
  putRecord,
} from '../db/indexedDB';

export async function getActiveShiftForEmployee(id_emp) {
  const shifts = await getRecordsByIndex(STORES.TURNOS_CAJA, 'id_emp', id_emp);
  return shifts.find((s) => s.estado === 'abierto') || null;
}

export async function registerInitialFund({ employee, admin, amount }) {
  const numericAmount = Number(amount);
  if (Number.isNaN(numericAmount) || numericAmount <= 0) {
    throw new Error('Ingrese una cantidad válida mayor a $0.00.');
  }

  const now = new Date().toISOString();
  let shift = await getActiveShiftForEmployee(employee.id_emp);

  if (!shift) {
    const id_turno = await addRecord(STORES.TURNOS_CAJA, {
      id_emp: employee.id_emp,
      nombre_emp: employee.name,
      estado: 'abierto',
      tiene_fondo: true,
      fondo_inicial: numericAmount,
      fecha_apertura: now,
      autorizado_por_id: admin.id_emp,
      autorizado_por_nombre: admin.name,
    });
    shift = {
      id_turno,
      id_emp: employee.id_emp,
      nombre_emp: employee.name,
      estado: 'abierto',
      tiene_fondo: true,
      fondo_inicial: numericAmount,
      fecha_apertura: now,
    };
  } else {
    shift = {
      ...shift,
      tiene_fondo: true,
      fondo_inicial: (Number(shift.fondo_inicial) || 0) + numericAmount,
      autorizado_por_id: admin.id_emp,
      autorizado_por_nombre: admin.name,
    };
    await putRecord(STORES.TURNOS_CAJA, shift);
  }

  await addRecord(STORES.MOVIMIENTOS_CAJA, {
    id_turno: shift.id_turno,
    id_emp: employee.id_emp,
    tipo: 'fondo',
    monto: numericAmount,
    fecha: now,
    autorizado_por_id: admin.id_emp,
    autorizado_por_nombre: admin.name,
    notas: 'Ingreso de fondo inicial de caja',
  });

  return shift;
}