export const MENU_ITEMS = [
  {
    id: 'dashboard',
    label: 'Inicio',
    icon: '🏠',
    description: 'Resumen operativo del día y accesos rápidos.',
    roles: ['administrador', 'encargado'],
  },
  {
    id: 'pos',
    label: 'Punto de Venta',
    icon: '🧺',
    description: 'CU-01: Recepción de prendas, cálculo de nota y anticipo inicial.',
    roles: ['administrador', 'encargado'],
  },
  {
    id: 'entregas',
    label: 'Notas y Entregas',
    icon: '📦',
    description: 'CU-02: Seguimiento de folios, abonos y entrega con validación de saldo.',
    roles: ['administrador', 'encargado'],
  },
  {
    id: 'planchado',
    label: 'Control de Planchado',
    icon: '🔥',
    description: 'Asignación de planchado y liquidación por pieza ($4.90).',
    roles: ['administrador', 'encargado'],
  },
  {
    id: 'mis-trabajos',
    label: 'Mis Trabajos Activos',
    icon: '🔥',
    description: 'Consulta tus trabajos de planchado activos y márcalos como finalizados.',
    roles: ['planchadora', 'empleado general'],
  },
  {
    id: 'mi-historial',
    label: 'Historial por Día',
    icon: '📅',
    description: 'Consulta tu historial de trabajos de planchado finalizados por día.',
    roles: ['planchadora', 'empleado general'],
  },
  {
    id: 'clientes',
    label: 'Clientes',
    icon: '👥',
    description: 'Registro de clientes frecuentes y consulta de historial.',
    roles: ['administrador', 'encargado'],
  },
  {
    id: 'catalogo',
    label: 'Servicios y Precios',
    icon: '🏷️',
    description: 'Administración del catálogo de servicios de lavandería y planchado.',
    roles: ['administrador'],
  },
  {
    id: 'reportes',
    label: 'Corte de Caja',
    icon: '📊',
    description: 'Resumen de ingresos, métodos de pago y cierre de jornada.',
    roles: ['administrador', 'encargado'],
  },
  {
    id: 'empleados',
    label: 'Personal',
    icon: '🛡️',
    description: 'Gestión de empleados, permisos de acceso y esquemas de pago.',
    roles: ['administrador'],
  },
];

export function getMenuForRole(role = '') {
  const normalizedRole = role.trim().toLowerCase();
  return MENU_ITEMS.filter((item) => item.roles.includes(normalizedRole));
}