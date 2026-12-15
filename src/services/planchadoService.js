import {
  STORES,
  getAllRecords,
  getRecordByKey,
  getRecordsByIndex,
  addRecord,
  putRecord,
  deleteRecord,
} from '../db/indexedDB';

export const TARIFA_PLANCHADO = 4.9;

export function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function getIroningStaff() {
  const employees = await getAllRecords(STORES.EMPLEADOS);
  return employees.filter((emp) => {
    if (emp.active === false) return false;
    const role = (emp.role || '').trim().toLowerCase();
    return role === 'planchadora' || role === 'empleado general';
  });
}

export async function getAllIroningJobs() {
  const jobs = await getAllRecords(STORES.TRABAJOS_PLANCHADO);
  return jobs.sort(
    (a, b) =>
      new Date(b.fecha_asignacion).getTime() -
      new Date(a.fecha_asignacion).getTime()
  );
}

export async function getIroningJobsByEmployee(id_emp) {
  const jobs = await getRecordsByIndex(
    STORES.TRABAJOS_PLANCHADO,
    'id_emp',
    id_emp
  );
  return jobs.sort(
    (a, b) =>
      new Date(b.fecha_asignacion).getTime() -
      new Date(a.fecha_asignacion).getTime()
  );
}

export async function getSalesWithIroning() {
  const [sales, jobs] = await Promise.all([
    getAllRecords(STORES.VENTAS),
    getAllRecords(STORES.TRABAJOS_PLANCHADO),
  ]);

  return sales
    .filter((sale) => {
      if (sale.estado === 'entregado') return false;
      return (sale.items || []).some((item) => item.requiere_planchado);
    })
    .map((sale) => {
      const totalPiezas = (sale.items || []).reduce((sum, item) => {
        if (!item.requiere_planchado) return sum;
        const equiv = Number(item.piezas_equivalentes) || 1;
        return sum + Number(item.cantidad) * equiv;
      }, 0);

      const asignadas = jobs
        .filter((j) => Number(j.folio) === Number(sale.folio))
        .reduce((sum, j) => sum + (Number(j.piezas) || 0), 0);

      return {
        ...sale,
        total_piezas_planchado: totalPiezas,
        piezas_asignadas: asignadas,
        piezas_pendientes: Math.max(0, totalPiezas - asignadas),
      };
    })
    .sort((a, b) => Number(b.folio) - Number(a.folio));
}

export async function assignIroningJob({
  folio = null,
  cliente_nombre = '',
  staffMember,
  piezas,
  descripcion = '',
  assignedBy,
}) {
  if (!staffMember?.id_emp) {
    throw new Error('Selecciona una planchadora o empleado general.');
  }

  const numPiezas = parseInt(piezas, 10);
  if (Number.isNaN(numPiezas) || numPiezas <= 0) {
    throw new Error('Ingresa una cantidad válida de piezas (mínimo 1).');
  }

  const now = new Date().toISOString();
  const monto = Number((numPiezas * TARIFA_PLANCHADO).toFixed(2));

  const newJob = {
    folio: folio ? Number(folio) : null,
    cliente_nombre: (cliente_nombre || '').trim() || 'Asignación directa',
    id_emp: staffMember.id_emp,
    empleado_nombre: staffMember.name,
    piezas: numPiezas,
    tarifa: TARIFA_PLANCHADO,
    monto,
    descripcion: (descripcion || '').trim(),
    estado: 'activo',
    fecha_asignacion: now,
    fecha_fin: '',
    fecha_dia: '',
    asignado_por_id: assignedBy?.id_emp || null,
    asignado_por_nombre: assignedBy?.name || '',
  };

  const id_trabajo = await addRecord(STORES.TRABAJOS_PLANCHADO, newJob);

  // Si está ligado a una nota en estado "recibido", la pasamos a "en_proceso"
  if (folio) {
    const sale = await getRecordByKey(STORES.VENTAS, Number(folio));
    if (sale && sale.estado === 'recibido') {
      await putRecord(STORES.VENTAS, { ...sale, estado: 'en_proceso' });
    }
  }

  return { ...newJob, id_trabajo };
}

export async function completeIroningJob(id_trabajo) {
  const job = await getRecordByKey(
    STORES.TRABAJOS_PLANCHADO,
    Number(id_trabajo)
  );
  if (!job) {
    throw new Error('No se encontró el trabajo de planchado.');
  }
  if (job.estado === 'finalizado') {
    throw new Error('Este trabajo ya fue marcado como finalizado.');
  }

  const now = new Date();
  const updated = {
    ...job,
    estado: 'finalizado',
    fecha_fin: now.toISOString(),
    fecha_dia: getLocalDateKey(now),
  };

  await putRecord(STORES.TRABAJOS_PLANCHADO, updated);
  return updated;
}

export async function cancelIroningJob(id_trabajo) {
  const job = await getRecordByKey(
    STORES.TRABAJOS_PLANCHADO,
    Number(id_trabajo)
  );
  if (!job) {
    throw new Error('No se encontró el trabajo.');
  }
  if (job.estado === 'finalizado') {
    throw new Error('No se puede eliminar un trabajo ya finalizado.');
  }

  await deleteRecord(STORES.TRABAJOS_PLANCHADO, Number(id_trabajo));
  return true;
}