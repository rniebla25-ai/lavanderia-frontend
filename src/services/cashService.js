import {
  STORES,
  getAllRecords,
  getRecordsByIndex,
  addRecord,
  putRecord,
} from '../db/indexedDB';

export async function getActiveShiftForEmployee(id_emp) {
  const shifts = await getRecordsByIndex(STORES.TURNOS_CAJA, 'id_emp', id_emp);
  return shifts.find((s) => s.estado === 'abierto') || null;
}

export async function getEncargadosWithShiftStatus() {
  const [employees, shifts] = await Promise.all([
    getAllRecords(STORES.EMPLEADOS),
    getAllRecords(STORES.TURNOS_CAJA),
  ]);

  const openShifts = shifts.filter((s) => s.estado === 'abierto');

  return employees
    .filter((emp) => {
      if (emp.active === false) return false;
      const role = (emp.role || '').trim().toLowerCase();
      return role === 'encargado';
    })
    .map((emp) => {
      const shift = openShifts.find((s) => s.id_emp === emp.id_emp) || null;
      return {
        employee: emp,
        shift,
      };
    });
}

export async function getShiftSummary(shift) {
  if (!shift?.id_turno) {
    return {
      fondo_inicial: 0,
      ingresos_efectivo: 0,
      ingresos_tarjeta: 0,
      ingresos_transferencia: 0,
      total_ingresos: 0,
      total_retiros: 0,
      efectivo_esperado: 0,
      movimientos: [],
    };
  }

  const [movs, anticipos] = await Promise.all([
    getRecordsByIndex(STORES.MOVIMIENTOS_CAJA, 'id_turno', shift.id_turno),
    getRecordsByIndex(STORES.ANTICIPOS, 'id_turno', shift.id_turno),
  ]);

  const fondo_inicial = movs
    .filter((m) => m.tipo === 'fondo')
    .reduce((sum, m) => sum + (Number(m.monto) || 0), 0);

  const total_retiros = movs
    .filter((m) => m.tipo === 'retiro')
    .reduce((sum, m) => sum + (Number(m.monto) || 0), 0);

  let ingresos_efectivo = 0;
  let ingresos_tarjeta = 0;
  let ingresos_transferencia = 0;

  anticipos.forEach((a) => {
    const monto = Number(a.monto) || 0;
    const metodo = (a.metodo_pago || 'Efectivo').toLowerCase();
    if (metodo === 'tarjeta') {
      ingresos_tarjeta += monto;
    } else if (metodo === 'transferencia') {
      ingresos_transferencia += monto;
    } else {
      ingresos_efectivo += monto;
    }
  });

  const total_ingresos = Number(
    (ingresos_efectivo + ingresos_tarjeta + ingresos_transferencia).toFixed(2)
  );
  const efectivo_esperado = Number(
    (fondo_inicial + ingresos_efectivo - total_retiros).toFixed(2)
  );

  return {
    fondo_inicial: Number(fondo_inicial.toFixed(2)),
    ingresos_efectivo: Number(ingresos_efectivo.toFixed(2)),
    ingresos_tarjeta: Number(ingresos_tarjeta.toFixed(2)),
    ingresos_transferencia: Number(ingresos_transferencia.toFixed(2)),
    total_ingresos,
    total_retiros: Number(total_retiros.toFixed(2)),
    efectivo_esperado,
    movimientos: movs.sort(
      (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
    ),
  };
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
      fondo_inicial: Number(
        ((Number(shift.fondo_inicial) || 0) + numericAmount).toFixed(2)
      ),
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
    notas: 'Ingreso de fondo de caja',
  });

  return shift;
}

export async function registerWithdrawal({
  shift,
  employee,
  admin,
  amount,
  motivo = '',
}) {
  if (!shift?.id_turno) {
    throw new Error('Este empleado no tiene un turno abierto con fondo.');
  }

  const numericAmount = Number(amount);
  if (Number.isNaN(numericAmount) || numericAmount <= 0) {
    throw new Error('Ingrese una cantidad válida mayor a $0.00.');
  }

  const summary = await getShiftSummary(shift);
  if (numericAmount > summary.efectivo_esperado) {
    throw new Error(
      `El retiro no puede superar el efectivo disponible en caja ($${summary.efectivo_esperado.toFixed(
        2
      )}).`
    );
  }

  const now = new Date().toISOString();
  await addRecord(STORES.MOVIMIENTOS_CAJA, {
    id_turno: shift.id_turno,
    id_emp: employee.id_emp,
    tipo: 'retiro',
    monto: Number(numericAmount.toFixed(2)),
    fecha: now,
    autorizado_por_id: admin.id_emp,
    autorizado_por_nombre: admin.name,
    notas: motivo.trim() || 'Retiro de efectivo',
  });

  return getShiftSummary(shift);
}

export async function registerAudit({
  shift,
  employee,
  admin,
  countedAmount,
  notas = '',
}) {
  if (!shift?.id_turno) {
    throw new Error('Este empleado no tiene un turno abierto para arqueo.');
  }

  const contado = Number(countedAmount);
  if (Number.isNaN(contado) || contado < 0) {
    throw new Error('Ingrese un monto contado válido ($0.00 o mayor).');
  }

  const summary = await getShiftSummary(shift);
  const diferencia = Number((contado - summary.efectivo_esperado).toFixed(2));
  const now = new Date().toISOString();

  const auditRecord = {
    id_turno: shift.id_turno,
    id_emp: employee.id_emp,
    tipo: 'arqueo',
    monto: Number(contado.toFixed(2)),
    esperado: summary.efectivo_esperado,
    contado: Number(contado.toFixed(2)),
    diferencia,
    fecha: now,
    autorizado_por_id: admin.id_emp,
    autorizado_por_nombre: admin.name,
    notas: notas.trim() || 'Arqueo parcial de caja',
  };

  await addRecord(STORES.MOVIMIENTOS_CAJA, auditRecord);
  return { ...auditRecord, summary };
}

export async function registerCashCut({
  shift,
  employee,
  admin,
  countedAmount,
}) {
  if (!shift?.id_turno) {
    throw new Error('Este empleado no tiene un turno abierto para cerrar.');
  }

  const contado = Number(countedAmount);
  if (Number.isNaN(contado) || contado < 0) {
    throw new Error('Ingrese un monto contado válido ($0.00 o mayor).');
  }

  const summary = await getShiftSummary(shift);
  const diferencia = Number((contado - summary.efectivo_esperado).toFixed(2));
  // Solo se acumula saldo negativo (faltante); el sobrante se omite
  const faltante = diferencia < 0 ? Number(Math.abs(diferencia).toFixed(2)) : 0;
  const now = new Date().toISOString();

  await addRecord(STORES.MOVIMIENTOS_CAJA, {
    id_turno: shift.id_turno,
    id_emp: employee.id_emp,
    tipo: 'corte',
    monto: Number(contado.toFixed(2)),
    fondo_inicial: summary.fondo_inicial,
    ingresos_efectivo: summary.ingresos_efectivo,
    ingresos_tarjeta: summary.ingresos_tarjeta,
    ingresos_transferencia: summary.ingresos_transferencia,
    total_retiros: summary.total_retiros,
    esperado: summary.efectivo_esperado,
    contado: Number(contado.toFixed(2)),
    diferencia,
    faltante_acumulado: faltante,
    fecha: now,
    autorizado_por_id: admin.id_emp,
    autorizado_por_nombre: admin.name,
    notas:
      faltante > 0
        ? `Corte con faltante de $${faltante.toFixed(2)} acumulado al encargado`
        : 'Corte de caja cerrado',
  });

  // Cerrar el turno actual
  await putRecord(STORES.TURNOS_CAJA, {
    ...shift,
    estado: 'cerrado',
    tiene_fondo: false,
    fecha_cierre: now,
    cerrado_por_id: admin.id_emp,
    cerrado_por_nombre: admin.name,
    diferencia_final: diferencia,
  });

  // Si hubo faltante, acumularlo en el registro del encargado
  if (faltante > 0) {
    const allEmps = await getAllRecords(STORES.EMPLEADOS);
    const empRecord = allEmps.find((e) => e.id_emp === employee.id_emp);
    if (empRecord) {
      const saldoActual = Number(empRecord.saldo_pendiente) || 0;
      await putRecord(STORES.EMPLEADOS, {
        ...empRecord,
        saldo_pendiente: Number((saldoActual + faltante).toFixed(2)),
      });
    }
  }

  return {
    summary,
    contado: Number(contado.toFixed(2)),
    diferencia,
    faltante,
  };
}