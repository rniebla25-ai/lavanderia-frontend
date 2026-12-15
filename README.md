# 🧺 La Planchita Express — Sistema Interno (Frontend)

Aplicación web de **Punto de Venta (POS), Control de Entregas, Planchado a Destajo y Gestión de Caja** diseñada para operar de forma local con **React**, **Vite** e **IndexedDB** (`PlanchitaExpressDB` v3).

---

## 👥 Integrantes del Proyecto
* Barajas Martínez Jesus Manuel
* Niebla Mejía Rafael
* Parra Meza Jesus Alexander
* Saavedra Ortega Juan Manuel

---

## 🎓 Materia e Institución
* **Materia:** Desarrollo Web del Lado del Cliente
* **Profesor(a):** Dra. Sandra Luz Lara Devora
* **Intitución:** Facultad de Informatica Culiacán / Universidad Autónoma de Sinaloa

---

## 🚀 Tecnologías utilizadas

* **React + Vite** (JavaScript)
* **IndexedDB** (persistencia local estructurada en 9 *object stores*)
* **Web Crypto API** (encriptación `SHA-256` para credenciales)
* **Toastify-JS** (notificaciones en pantalla)
* **CSS modular** por vista y componente

---

## ✨ Módulos y funcionalidades principales

* **Inicio (Dashboard en tiempo real):** KPIs actualizados desde IndexedDB (notas del día, pendientes de entrega, saldo por cobrar y piezas planchadas hoy) + accesos rápidos filtrados por rol.
* **Punto de Venta (`CU-01`):** Catálogo por categorías, buscador, alta rápida de clientes, carrito de servicios, registro de anticipo por método de pago (Efectivo, Tarjeta, Transferencia) y resumen de ticket con folio automático.
* **Notas y Entregas (`CU-02`):** Seguimiento por estado (`Recibido`, `En proceso`, `Listo`, `Entregado`), historial de pagos, registro de abonos/liquidaciones y **bloqueo automático de entrega** mientras exista saldo pendiente.
* **Control de Planchado a Destajo ($4.90 / pieza):**
  * *Administrador / Encargado:* Asignación de prendas ligadas a folio o directas, seguimiento y **liquidación diaria** por empleada.
  * *Planchadora / Empleado General:* Vistas exclusivas de **Mis Trabajos Activos** (para marcar como finalizados) e **Historial por Día**.
* **Control de Caja y Seguridad:**
  * Bloqueo de ventas/abonos para **Encargados** si su turno no cuenta con fondo inicial (con alerta visible en el Dashboard).
  * Autorización provisional de **Administrador** mediante modal flotante (sin sobreescribir la sesión del Encargado).
  * Operaciones de **Ingresar fondo**, **Realizar retiro**, **Realizar arqueo** y **Realizar corte de caja** con confirmación irreversible.
  * Acumulación automática de faltantes (diferencias negativas) al `saldo_pendiente` del encargado.
* **Catálogos CRUD:** Gestión de **Clientes** (con historial de notas), **Servicios y Precios** y **Personal y Usuarios** (con opción para saldar faltantes de caja).

---

## 👥 Control de acceso por roles (RBAC)

| Rol | Acceso principal |
| :--- | :--- |
| **Administrador** | Acceso total: Dashboard, POS, Entregas, Planchado, Caja (sin credenciales extra), Clientes, Servicios y Personal. |
| **Encargado** | Dashboard, POS, Entregas, Planchado, Clientes y Caja (requiere autorización provisional de Administrador para fondo, retiros, arqueos y cortes). |
| **Planchadora / Empleado General** | Acceso exclusivo a *Mis Trabajos Activos* e *Historial por Día*. |

---

## 🗄️ Base de datos local (`PlanchitaExpressDB` v3)

Al iniciar por primera vez en un navegador limpio, el sistema precarga automáticamente los usuarios iniciales desde `public/data/empleados.json`, los servicios desde `public/data/productos.json` y el cliente genérico *Público en general*.

Almacenes configurados:
`empleados` · `session` · `turnos_caja` · `movimientos_caja` · `clientes` · `productos` · `ventas` · `anticipos` · `trabajos_planchado`

---

## 📁 Estructura del proyecto

```text
lavanderia-frontend/
├── public/
│   └── data/
│       ├── empleados.json       # Usuarios iniciales precargados
│       └── productos.json       # Catálogo inicial de servicios
├── src/
│   ├── assets/                  # Recursos gráficos y logotipo
│   ├── components/              # Módulos, layout, sidebar y modales
│   ├── config/                  # Configuración de menús por rol
│   ├── db/                      # Configuración y helpers de IndexedDB v3
│   ├── services/                # Lógica de negocio (auth, pos, entregas, caja, etc.)
│   ├── styles/                  # Hojas de estilo por módulo
│   ├── App.jsx
│   └── main.jsx
├── index.html
├── package.json
└── vite.config.js

```
## Cómo ejecutar el proyecto

### Requisitos previos
* **Node.js** (versión LTS)
* **Git**

### Pasos

1. **Clonar el repositorio:**
   ```bash
   git clone [https://github.com/rniebla25-ai/lavanderia-frontend.git](https://github.com/rniebla25-ai/lavanderia-frontend.git)
   ```

2. **Entrar a la carpeta del proyecto:**
   ```bash
   cd lavanderia-frontend
   ```

3. **Instalar dependencias:**
   ```bash
   npm install
   ```

4. **Iniciar el servidor de desarrollo:**
   ```bash
   npm run dev
   ```

5. **Abrir la aplicación:**
   Ingresa en tu navegador a la URL que aparece en consola (por defecto `http://localhost:5173`).

6. **Ingresar al Sistema:**
   Para ingresar es necesario consultar las credenciales de acceso, consulte [Ver credenciales](https://github.com/rniebla25-ai/lavanderia-frontend/blob/main/CREDENCIALES%20DE%20ACCESO.txt).