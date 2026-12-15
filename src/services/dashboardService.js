import { STORES, getAllRecords } from '../db/indexedDB';
import { getLocalDateKey, TARIFA_PLANCHADO } from './planchadoService';

export async function getDashboardMetrics() {
  const [sales, ironingJobs] = await Promise.all([
    getAllRecords(STORES.VENTAS),
    getAllRecords(STORES.TRABAJOS_PLANCHADO),
  ]);

  const todayKey = getLocalDateKey(new Date());

  const notasHoy = sales.filter((sale) => {
    if (!sale.fecha) return false;
    return getLocalDateKey(new Date(sale.fecha)) === todayKey;
  }).length;

  const pendientes = sales.filter((sale) => sale.estado !== 'entregado');
  const pendientesEntrega = pendientes.length;

  const saldoPorCobrar = Number(
    pendientes
      .reduce((sum, sale) => sum + (Number(sale.saldo_pendiente) || 0), 0)
      .toFixed(2)
  );

  const trabajosHoy = ironingJobs.filter(
    (job) => job.estado === 'finalizado' && job.fecha_dia === todayKey
  );

  const piezasPlanchadasHoy = trabajosHoy.reduce(
    (sum, job) => sum + (Number(job.piezas) || 0),
    0
  );

  const montoDestajoHoy = Number(
    (piezasPlanchadasHoy * TARIFA_PLANCHADO).toFixed(2)
  );

  return {
    notasHoy,
    pendientesEntrega,
    saldoPorCobrar,
    piezasPlanchadasHoy,
    montoDestajoHoy,
  };
}