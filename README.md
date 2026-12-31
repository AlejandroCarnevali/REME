# REME — Ajuste por Inflación · Sección 31 NIIF para las PYMES

> **Términos y condiciones:** [documento legal](TERMINOS-Y-CONDICIONES.md) · [versión pública para imprimir](terminos.html). Versión 1.0, vigente desde el 18/12/2026.

**REME** es el sistema para **reexpresar estados financieros** en la unidad de medida corriente a la fecha
de presentación, siguiendo la **Sección 31 «Hiperinflación»** de la NIIF para las PYMES y la
metodología del bosquejo `Ajuste de estados financieros.xlsx`.

Es **un solo archivo** (`reme.html`) que se abre con doble clic: no necesita instalación ni
librerías. Funciona sin conexión; cuando hay red consulta la tasa BCV y, si está configurado,
el flujo de pago de licencias en Vercel Functions + libSQL/Turso. El pago en línea es
opcional: sin esas variables se conserva la activación por código firmado manual. Guarda el
trabajo en el navegador y exporta a
**XLSX**, **PDF**, **Word (.docx)** y **JSON**. La landing comercial está en `index.html`: es estática, no usa
JavaScript ni recursos externos e incluye el contacto y el plugin flotante de WhatsApp.
Para no perder datos de versiones anteriores se conservan la API `AJUSTE31` y la clave de
almacenamiento `ajuste31.*`; el nombre visible del producto es **REME**.

Incluye **cartera de entidades** (varias empresas en el mismo equipo), **carga masiva** de
estados financieros desde Excel/CSV, la carga del **INPC desde el archivo `.xls/.xlsx` que
publica el BCV**, el
**estado de flujos de efectivo**, un **informe completo** con la estructura de la matriz
(portada, informe NISR 4410, los cuatro estados, notas 1 a 6 y los estados históricos) y un
**flujo de reexpresión en tres fases** (A1/A2/A3, B1/B2/B3, C1 y correlación horizontal) con
sus **formularios de trabajo** y su **manual de uso** integrado. La guía completa, además de
esta página, está en [`MANUAL.md`](MANUAL.md).

---

## 1. Cómo empezar

1. Abra `reme.html` (o el acceso directo `abrir-reme.cmd`).
2. La primera vez cree la **cuenta administradora** con nombre, usuario o correo y una
   contraseña de al menos 8 caracteres con un número. El perfil **master** no se hereda: se
   activa después con una credencial firmada por Alejandro Carnevali en **Licencias**.
3. Entre con su usuario. Cada cuenta nueva arranca con una **cartera limpia** (una entidad en
   blanco) y no hereda empresas, licencias ni pedidos de otras cuentas. Si quiere ver el
   ejemplo, use **Restaurar caso demostración** (Comercializadora Andina, 2017–2020) en
   **Cartera y carga masiva**.
4. Para datos reales:
   - **Cartera y carga masiva → Empezar en blanco** o **Nueva entidad**.
   - Cargue la serie del índice: en **Índices INPC**, use **Cargar archivo .xls/.xlsx** en la
     tarjeta **Cargar el INPC desde archivo** con el `.xls` que descarga del BCV; o pegue la
     serie con **Importar serie manual**.
   - Cargue los estados con el **formato de recolección** o una **matriz por RIF**.
   - Recorra el **Flujo de reexpresión**: A1, A2 y A3 para el Año 1; B1, B2 y B3 para el
     Año 2; C1 y la correlación horizontal para los comparativos.
   - Revise **Alertas** y emita desde **Ajuste y estados** / **Informe y notas**.

### 1.1 Acceso local y usuarios

- La pestaña **Acceso y usuarios** permite cambiar la propia contraseña y, al administrador,
  crear usuarios, asignar roles, activarlos o desactivarlos y restablecer contraseñas.
- Roles: **Administrador** (gestiona usuarios, datos y exportaciones), **Contador** (edita,
  reexpresa, exporta y respalda) y **Consulta** (solo lectura y exportación).
- Las contraseñas se guardan como hash **PBKDF2-HMAC-SHA256** (12.000 iteraciones) con sal
  aleatoria y nunca en texto plano. La sesión normal vence a las 12 horas o al cerrar el
  navegador; la del **master firmado** se conserva abierta en el equipo. Tras 5 intentos
  fallidos la cuenta se bloquea 5 minutos.
- El primer usuario es **administrador**, no master. El perfil **master** no se hereda: se
  activa con una credencial firmada por Alejandro Carnevali en **Licencias**. Solo el master
  firmado está exento de pagar licencias.
- En la pantalla de ingreso, **Crear cuenta** permite que un visitante se registre con nombre,
  apellidos, correo y contraseña. El alta pública crea un perfil **Contador**: puede cargar
  datos, ver resultados y activar una licencia; no administra usuarios ni puede hacerse master.
- Los usuarios, la sesión y los datos viven **solo en este navegador**. El acceso protege la
  interfaz local: no es un servidor de autenticación ni cifra el almacenamiento del equipo.
  Para respaldar el trabajo use **Exportar JSON**; las cuentas no se exportan.
- La **tolerancia de cuadre** parte de **0,09** y no puede configurarse por debajo de ese
  valor. Se aplica a los cuadres del ESF, del flujo de efectivo y de las fases A1–C1.

### 1.2 Licencias y pago

- Cada **entidad/RIF** y **ejercicio de presentación** requiere una licencia de **USD 40**.
  El comparativo del ejercicio anterior va incluido en esa licencia. Ejemplo: ajustar y
  presentar el ejercicio 2024 de una empresa cuesta USD 40.
- También se emite una **suscripción de 3 ejercicios consecutivos por USD 90** para un mismo
  RIF (por ejemplo 2022, 2023 y 2024). La firma incluye el RIF y la lista exacta de años; la
  aplicación solo libera la descarga si el RIF de la entidad y el ejercicio de presentación
  están en esa lista. No se puede cambiar a otro RIF ni presentar un ejercicio fuera del
  bloque. Cada uno de los tres años incluye su comparativo inmediato.
- Sin licencia se pueden descargar la plantilla, cargarla y **ver** el ajuste, los estados y
  las notas. Quedan bloqueadas la **impresión y las descargas del resultado** (Libro XLSX,
  Ajustados XLSX, Word, flujo y exportaciones de cartera). La plantilla, el respaldo JSON y el
  formato de la entidad siguen disponibles.
- El pago es manual (Pago Móvil, Zelle, USDT o transferencia) y se cancela con bolívares a la
  tasa BCV acordada al emitir la licencia. El administrador genera el código firmado con
  `herramientas/licencias-reme.mjs`; el código guarda RIF, ejercicio, monto USD, tasa BCV y
  monto en bolívares.
- La **tasa BCV USD/VES** se consulta al abrir el sistema en
  `https://reme31.vercel.app/api/tasa-bcv`, se cachea y se guarda en el navegador para trabajar
  sin conexión. La herramienta de emisión también la consulta si no se indica `--tasa-bcv`. El
  administrador puede cargar una tasa manual de respaldo.
- Las licencias y la credencial maestra usan **ECDSA P-256**; dentro del producto solo está la
  clave pública. La clave privada se conserva fuera del repositorio y se indica con
  `REME_LICENCIAS_CLAVE`. Sin esa clave no se pueden fabricar códigos válidos.
- La protección es offline: impide falsificar licencias, pero un usuario con conocimientos
  técnicos que modifique el HTML podría alterar la comprobación. Para una protección de
  servidor habría que reescribir REME como servicio web y renunciar al archivo offline. El
  código no está atado a un equipo: puede usarse en otra instalación con el mismo RIF y los
  mismos años; si se quiere limitar por equipo hay que añadir un identificador de instalación.
- Para bloquear que se presente un año distinto al comprado, la aplicación revisa el **último
  ejercicio del estado** (el de presentación). Un año fuera del bloque 2022–2024, como 2025 o
  2021, no habilita la descarga. El año inmediato anterior de cada presentación se admite como
  comparativo, según la política ya existente.

```powershell
# Licencia de una empresa y ejercicio con la tasa BCV vigente
& 'C:\Users\aleja\.dsh\runtimes\node-24.22.3\node.exe' herramientas/licencias-reme.mjs licencia `
  --rif J-12345678-9 --anio 2024 --titular "Cliente"

# Suscripción de 3 ejercicios consecutivos para el mismo RIF
& 'C:\Users\aleja\.dsh\runtimes\node-24.22.3\node.exe' herramientas/licencias-reme.mjs suscripcion `
  --rif J-12345678-9 --anios 2022,2023,2024 --titular "Cliente"

# Credencial maestra de Alejandro
& 'C:\Users\aleja\.dsh\runtimes\node-24.22.3\node.exe' herramientas/licencias-reme.mjs maestro `
  --titular "Alejandro Carnevali"
```

### 1.3 Órdenes de pago, Telegram y panel Master

La pestaña **Licencias** muestra tres tarjetas: **Ejercicio único** (USD 40), **Pack 3
ejercicios consecutivos** (USD 90, ahorro USD 30) y **Prueba gratuita 1 ejercicio económico comparativo** (USD 0).
El cliente elige el año de inicio que necesite; no está limitado al ejercicio de
presentación. El pack cubre tres ejercicios consecutivos desde ese año (por ejemplo
2022–2024). La prueba gratuita cubre un ejercicio y su comparativo inmediato, se activa
de inmediato sin pago ni aprobación y es una sola vez por usuario (correo) y por RIF; si
ya se usó, el sistema rechaza el reintento con `PRUEBA_USADA`. La app valida el RIF y el
ejercicio antes de mostrar el formulario.

- El cliente ve la tasa BCV con fecha DD/MM/AAAA, el monto exacto en Bs. y los datos
  bancarios de **Pago Móvil** y **Transferencia**, cada uno con botón de copiar.
- El formulario pide método (Pago Móvil/Transferencia), banco emisor, últimos 6 dígitos de
  la referencia y fecha de pago (hoy por defecto).
- Al enviar se crea una orden en `license_orders` con estado `pending_verification`, tasa y
  monto en Bs. congelados, y se dispara Telegram. La UI queda en **Verificando tu pago…**
  y consulta el estado cada 10 segundos; al aprobar, los permisos de descarga se habilitan
  sin recargar. Si se rechaza, muestra el motivo y permite corregir/reenviar.
- El enlace del bot abre `/master/licencias?order={id}`. El panel lista las órdenes por
  estado y permite **Aprobar y Activar** o **Rechazar** con motivo. Al aprobar se registran
  `verified_at` y `verified_by` y se crean los `entitlements` activos para el RIF y cada
  ejercicio (incluido el comparativo inmediato).
- La restricción única `(source_bank, reference_last6, payment_date)` impide reportar dos
  veces el mismo comprobante. La base es **libSQL/Turso**; el esquema está en
  `migraciones/001-licencias.sql` y `herramientas/migrar-licencias.mjs`; la prueba gratuita
  vive en `trial_grants` y se expone en `/api/licencias/entitlements` como derecho activo.
- La API es `api/licencias/[...path].mjs`:
  - `GET /api/licencias/config` — planes, bancos y tasa.
  - `GET /api/licencias/entitlements?rif=...&anio=...`
  - `POST /api/licencias/ordenes` — crea la orden y notifica a Telegram.
  - `POST /api/licencias/prueba` — activa la prueba gratuita 1 ejercicio económico comparativo (una por usuario/RIF).
  - `GET /api/licencias/orden?id=...` — estado y, si está aprobada, entitlements.
  - `GET /api/licencias/admin-trials` — lista las pruebas gratuitas (master).
  - `POST /api/licencias/admin-telegram-test` — envía un mensaje de prueba al chat del
    master (requiere credencial maestra) para verificar la conexión del bot.
  - `GET /api/licencias/admin-orders`, `POST /api/licencias/admin-approve?id=...` y
    `POST /api/licencias/admin-reject?id=...` — exigen `Authorization: Bearer` con
    la credencial maestra firmada.
  - Las rutas anidadas `GET /ordenes/{id}`, `GET /admin/orders`, `POST /admin/orders/{id}/approve`,
    `POST /admin/orders/{id}/reject`, `GET /admin/trials` y `POST /admin/telegram-test` se
    conservan para pruebas locales y compatibilidad. La app y el panel usan las rutas de un
    segmento porque Vercel Functions no enrutó las anidadas en la prueba de producción.
- El panel Master es `master.html`, servido en `/master/licencias`. Lee la credencial
  maestra activada en el mismo navegador o pide pegarla en el equipo donde se abra. El
  servidor verifica la firma ECDSA contra la clave pública, no confía en el cliente. Además
  de las órdenes, lista las pruebas gratuitas activadas (RIF, ejercicio, usuario, correo,
  entidad y fecha) y tiene el botón **Probar Telegram** para verificar el envío.
- Telegram usa `POST https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage` con
  `TELEGRAM_ADMIN_CHAT_ID`. El mensaje incluye entidad, RIF, plan, método, banco,
  referencia, fecha, USD, tasa, Bs. y el enlace al panel. Si faltan las variables, la orden
  se guarda y el aviso de Telegram se omite.
- El código firmado `REME1…` sigue disponible dentro de **¿Tienes un código manual de
  soporte?** para soporte o instalaciones sin backend.

**Variables de entorno** (ver `.env.example`):

| Variable | Uso |
|---|---|
| `TURSO_DATABASE_URL` | URL libSQL/Turso de la base de órdenes. Obligatoria en Vercel. |
| `TURSO_AUTH_TOKEN` | Token de Turso. |
| `TELEGRAM_BOT_TOKEN` | Token del bot que recibe los pagos. |
| `TELEGRAM_ADMIN_CHAT_ID` | Chat/grupo del master. |
| `REME_PUBLIC_URL` | Dominio para el enlace `/master/licencias` (por defecto `https://reme31.vercel.app`). |
| `REME_BANK_PAGO_MOVIL_BANCO` | Banco receptor de Pago Móvil. |
| `REME_BANK_PAGO_MOVIL_TELEFONO` | Teléfono de Pago Móvil. |
| `REME_BANK_PAGO_MOVIL_CEDULA` | Cédula/RIF del titular. |
| `REME_BANK_PAGO_MOVIL_TITULAR` | Titular de Pago Móvil. |
| `REME_BANK_TRANSFERENCIA_BANCO` | Banco receptor de transferencia. |
| `REME_BANK_TRANSFERENCIA_CUENTA` | Número de cuenta. |
| `REME_BANK_TRANSFERENCIA_CEDULA` | Cédula/RIF de la cuenta. |
| `REME_BANK_TRANSFERENCIA_TITULAR` | Titular de la cuenta. |

`REME_LICENSE_PUBLIC_KEY` es opcional: por defecto se usa la clave pública de producción
incrustada. La clave privada sigue fuera del repositorio. Para probar en local:
`node herramientas/servidor-licencias.mjs` levanta estáticos, API y panel en
`http://127.0.0.1:8788`. En Vercel, sin `TURSO_DATABASE_URL`, `/api/licencias/config` sigue
respondiendo (planes, bancos y tasa), pero crear y aprobar órdenes queda bloqueado con un
aviso claro.

La protección de los **entitlements** remotos es la del servidor; la app los guarda en
`localStorage` para seguir funcionando sin conexión, igual que antes. El RIF y los años se
comparan en el cliente y el servidor. Para una garantía total contra edición del HTML o del
RIF hay que validar en línea; el archivo offline siempre puede ser modificado por un usuario
técnico.

---

## 2. Qué calcula y cómo

### 2.1 Las tres clases de partidas

| Clase | Tratamiento | Factor |
|---|---|---|
| **Monetaria** (efectivo, cuentas por cobrar y pagar, préstamos, impuestos, retenciones) | No se reexpresa en el ejercicio corriente. En las cifras comparativas se lleva con el factor interanual. | `INPC presentación ÷ INPC cierre del ejercicio` |
| **No monetaria a costo histórico** (PPE, inversiones, inventarios, prepagos, capital, reservas, superávit) | Se reexpresa desde la fecha de origen | `INPC presentación ÷ INPC origen` |
| **Resultados** (ingresos, costos, gastos distintos de depreciación) | Se reexpresan como devengados uniformemente en el período | `INPC presentación ÷ INPC promedio del ejercicio` |

Casos especiales que el sistema resuelve solo:

- **Inventario**: factor de cierre a promedio (por rotación).
- **Depreciación del ejercicio y acumulada**: factor de **origen del activo**, no promedio.
- **Inventario final**: se toma del ESF, para que la misma cifra aparezca en ambos estados.
- **Apartado de reserva legal**: se reexpresa desde la fecha del apartado y se acumula por fichas.

### 2.2 Los tres factores del bosquejo

| Factor | Fórmula | Uso |
|---|---|---|
| **Interanual** | `INPC cierre presentación ÷ INPC cierre comparación` | Saldos monetarios comparativos |
| **Cierre / origen** | `INPC presentación ÷ INPC origen` | No monetarias a costo histórico |
| **Cierre / promedio** | `INPC presentación ÷ INPC promedio del ejercicio` | Ingresos, costos y gastos |

El factor acumulado de resultados es `interanual × cierre/promedio propio del año`, y el
sistema muestra la descomposición para poder verificarla.

### 2.3 REME (resultado por posición monetaria neta)

- **REME aplicado (saldo patrimonial).** Diferencia entre activo menos pasivo reexpresados y
  el patrimonio explicado por capital, reservas y resultados. Garantiza
  `activo = pasivo + patrimonio`, condición para emitir.
- **Estimación por posición monetaria.** Cálculo independiente con la posición monetaria neta
  de cada ejercicio. Se muestra como control y su diferencia se revela en las notas.

Con activos monetarios netos el REME es **pérdida** y se resta; con pasivos netos es
**ganancia** y se suma.

### 2.4 Controles y articulación

En cada ejercicio se comprueba: ecuación patrimonial histórica y reexpresada; utilidades
acumuladas por arrastre; depreciación acumulada y que no supere el costo; inventario del ER
igual al del ESF; capital y reserva contra sus fichas. **15 tipos de alerta** con su referencia.

### 2.5 Estado de flujos de efectivo

Método indirecto, con la estructura de la matriz:

- **Operación**: utilidad neta del ejercicio, depreciación, apartado a la reserva legal y los
  cambios en cada activo y pasivo operativo.
- **Inversión**: adquisiciones de propiedad, planta y equipo por su **costo reexpresado** (no la
  variación neta, para no duplicar la depreciación) y los demás activos no corrientes.
- **Financiación**: deudas de largo plazo, aportes de capital, dividendos y otras variaciones
  del patrimonio.
- **Cierre**: variación neta, efectivo al inicio y al final del año.

Se calcula en **histórico y en reexpresado**, y se **cuadra** contra la variación real del
efectivo entre los dos cierres (diferencia 0,00 en el caso). Cada cuenta se clasifica como
efectivo, operación, inversión o financiación, y esa clasificación se puede ajustar en la
propia tarjeta del flujo; si algo queda mal clasificado, el sistema avisa.

### 2.6 Informe

La pantalla **Informe y notas** genera el documento completo con la estructura de la matriz Global Palencia:

| Parte | Contenido |
|---|---|
| Portada | Entidad, «Estados Financieros», período, «Informe de Preparación del Contador Público Independiente» |
| Contenido | Índice de estados y notas |
| Informe | NISR 4410: párrafos de compilación, marco VEN-NIF PYME con la NIIF para las PYMES (versión 2015) y los BA VEN-NIF vigentes, usuarios previstos y firmas |
| Estados | ESF, ER Integrales, EFE por método indirecto y ECP, resumidos por categorías, con columna de notas de la Nota 4 y comparativo; el ECP presenta bloques por ejercicio |
| Notas 1 a 6 | Constitución (registro y duración), políticas contables a–m y lista de BA VEN-NIF, **Nota 3** con corrección de errores sobre resultados y patrimonio, **Nota 4** con las categorías 4.1 a 4.20, **Nota 5** con los estados históricos y **Nota 6** con los anexos de PPE |
| Firmas | Contador público y representante legal |
| Word | Descarga .docx editable con todo el informe, el Cálculo del REME, desde el botón **Word** |

El Estado de Resultados Integral muestra siempre la línea **Resultado Monetario del Ejercicio (REME)** con referencia a la Nota 4.17, aunque el valor sea cero. La **ficha calculada del REME** y su **ficha de cálculo** están en **Fichas: PPE, patrimonio y REME**; la Nota 4.17 presenta el resultado antes de REME, el REME, el resultado neto, el resultado después de reserva, la posición monetaria, la estimación y la diferencia, y añade el **Cálculo del REME**: saldo patrimonial (activo, pasivo, patrimonio explicado, resultado antes de REME) y posición monetaria (activos y pasivos monetarios, PMN, factores y estimación). La numeración de las notas es continua: la Nota 3 va de 3.1 a 3.3 y la Nota 4 de 4.1 a 4.20.

Se imprime en **carta vertical** (el resto de las pantallas se imprime en A4 horizontal) y se
exporta también en el libro XLSX.

### 2.7 Flujo de reexpresión en tres fases

La pantalla **Flujo de reexpresión** ordena el trabajo como una arquitectura de tres fases.
Cada paso tiene su tabla, su verificación y, cuando corresponde, su formulario. Usa los
**dos últimos ejercicios** del modelo: el penúltimo es el **Año 1** (comparativo) y el último
es el **Año 2** (presentación).

| Fase | Paso | Qué resuelve |
|---|---|---|
| **Fase 1** · Año 1 | **A1** | ESF del Año 1 en su moneda de cierre: monetarias y no monetarias, estratos, deterioro y ecuación |
| | **A2** | ERI del Año 1: costos, gastos, depreciación por origen y resultado con REME |
| | **A3** | REME del Año 1: PMN inicial y final, movimiento, estimación monetaria y cuadre |
| **Fase 2** · Año 2 | **B1** | Arranque de saldos: ESF del Año 1 × factor interanual, línea por línea |
| | **B2** | Procesamiento: nuevos estratos, altas, bajas, depreciación reexpresada y saldos del Año 2 |
| | **B3** | REME del Año 2 y cuadre del ESF de presentación |
| **Fase 3** | **C1** | Comparativos: reporte del Año 1 × factor interanual, todas las líneas |
| | **C** | Correlación horizontal: ESF, ERI, EMP y EFE comparativos y controles de articulación |

El factor interanual es `INPC cierre Año 2 ÷ INPC cierre Año 1`. La Fase 1 usa los factores
propios del Año 1; la Fase 2 arranca con el ESF del Año 1 multiplicado por el factor; la Fase 3
aplica el mismo factor a todas las líneas del Año 1. El sistema comprueba que los tres caminos
coincidan.

**Formularios del flujo.** El mapa de fases y A1/B2 incluyen: índices de cierre, captura rápida
de saldos (con origen), alta de PPE con depreciación sugerida, baja y retiro de baja, movimiento
de patrimonio, nuevo estrato no monetario y método del REME. Todos validan antes de guardar.

**Controles que emite el flujo:** `FASE_SIN_COMPARATIVO`, `FASE_INDICE_A1`,
`FASE_FACTOR_INTERANUAL`, `FASE_ANIOS_NO_CONSECUTIVOS`, `FASE_A1_DESCUADRE`,
`FASE_B1_DESCUADRE`, `FASE_PPE_ARRANQUE`, `FASE_PAT_ARRANQUE`, `FASE_C1_DESCUADRE` y
`FASE_ARTICULACION`. La tolerancia base de cuadre es **0,09** por línea y por total; se amplía
con el factor interanual para no confundir el redondeo de una cifra en dos pasos con un
descuadre contable. El parámetro no puede quedar por debajo de 0,09.

**Bajas y deterioro.** Una baja saca el activo del saldo al cierre del año y conserva la
depreciación del año en el resultado; el importe cobrado y el resultado de la venta se registran
en el ERI y en el EFE. El deterioro se registra como cuenta no monetaria de deterioro acumulado
con su fecha de origen y su gasto en el resultado, de modo que la ecuación se mantenga.

El flujo exporta su propio **libro de fases XLSX de 8 hojas** (Resumen, A1 ESF, A1 ERI, A1 REME,
B1 Arranque, B2 Procesamiento, C1 Comparativos y Correlación) y se imprime con el resto de las
pantallas.

La guía de uso paso a paso, con el detalle de cada formulario, la lectura de resultados y las
preguntas frecuentes, está en [`MANUAL.md`](MANUAL.md) y en la pestaña **Manual de uso**.

---

## 3. Las doce pantallas

| Pantalla | Para qué sirve |
|---|---|
| **Panel** | Indicadores, estado del sistema, **resumen de fases**, ruta de trabajo y serie del índice |
| **Flujo de reexpresión** | Mapa de las tres fases, pasos A1/A2/A3, B1/B2/B3, C1 y correlación horizontal, con sus formularios y verificaciones |
| **Cartera y carga masiva** | Varias entidades, importación de estados, plantilla y exportación consolidada |
| **Entidad y período** | Datos, cierre, ejercicios, método del REME y datos del contador |
| **Índices INPC** | Serie mensual editable, importable desde texto o `.xls` y **sincronizada con el BCV** |
| **Plan de cuentas** | Clasificación monetaria / no monetaria, método, origen y saldos |
| **Fichas** | PPE por activo, patrimonio por movimiento, **ficha calculada del Resultado Monetario del Ejercicio (REME)** y su **ficha de cálculo** (saldo patrimonial y posición monetaria) |
| **Ajuste y estados** | Factores, ESF y ER reexpresados con comparativo, REME, EMP y hoja de trabajo |
| **Alertas** | Errores, advertencias e informativas |
| **Informe y notas** | Informe de preparación NISR 4410, los cuatro estados resumidos por categorías, notas 1 a 6 (Nota 3 de corrección, Nota 4 de respaldo y Nota 5 histórica) y firmas; VEN-NIF PYME, NIIF para las PYMES (versión 2015) y BA VEN-NIF |
| **Manual de uso** | Guía integrada: arquitectura de fases, formularios, lectura de resultados, glosario y límites |
| **Datos y auditoría** | Exportar (incluido el libro de fases), importar, imprimir, restaurar y lista de verificación |

El **menú lateral** de todas las pantallas tiene acabado **4D**: fondo en degradado con bisel,
borde redondeado, sombra apilada en cuatro planos y placas elevadas para la marca, cada opción
y el pie. El texto de las opciones permanece plano; el hover y la opción activa ganan relieve.
En pantallas de 1000 px o menos se convierte en una barra superior con las mismas placas.

---

## 4. Cartera y carga masiva

### 4.1 Varias entidades

La cartera guarda **una entidad por RIF**, cada una con su plan de cuentas, fichas, serie de
índices y estados. La cabecera permite cambiar de entidad cuando hay más de una. La cartera
se guarda en el navegador y se exporta a un libro con el resumen y un estado por entidad.

### 4.2 Un archivo por entidad (formato de recolección)

**Descargar plantilla** genera un libro con la estructura del formato de recolección de
estados financieros comparativos, cédula de activo fijo, relación de patrimonio e INPC.
La plantilla usa los ejercicios y el plan de cuentas de la entidad activa.

| Hoja | Contenido |
|---|---|
| `Estado_Situacion_Financiera` | Cuentas por sección (activo corriente, PPE, otros activos, pasivo corriente, pasivo no corriente/otros y patrimonio), una columna por ejercicio y la clasificación |
| `Estado_Resultados` | Ingresos, costos, gastos operativos, resultado financiero, otros resultados, ISLR y reserva, con una columna por ejercicio y el rol |
| `Cedula_Activo_Fijo` | Un bloque por ejercicio: grupo, descripción, fecha de origen, costo, depreciación del año, depreciación acumulada y valor neto |
| `Relacion_Patrimonio` | Composición histórica por estrato y fecha de origen: capital, reserva, superávit y utilidades acumuladas |
| `INPC Base Diciembre 2007` | Serie mensual por año: meses en A, índice en B (y variación opcional en C) |
| `Entidad` | Opcional: razón social, RIF, objeto, domicilio, país, moneda, cierre, años e índice |

La **clasificación** de cada cuenta del ESF puede ser `MONETARIO` o `NO MONETARIO`. El libro
admite además marcas opcionales que el sistema entiende: `ORIGEN 2022-06`, `PROMEDIO`,
`SIN AJUSTE`, `PPE EDIFICACIONES`, `INVENTARIO`, `PATRIMONIO CAPITAL`, `PATRIMONIO RESERVA`,
`RESULTADOS ACUMULADOS` y `OP`. Los roles del estado de resultados pueden venir en la columna
`Rol`; si no está, se infieren por las secciones y los nombres del libro. Las cuentas derivadas
(`PPE`, `PAT`, `RE`, `INVENTARIO`, `DEPRECIACION`, `INV_FINAL`, `INV_INICIAL`) se calculan desde
las fichas, la cédula y el flujo de resultados; el libro de ejemplo del formato está en
`pruebas/formato-recoleccion-2022-2024.xlsx` y la copia de trabajo que produce el libro ajustado
está en `pruebas/historicos-2022-2024.xlsx`.

Reglas de lectura incorporadas para que el histórico devuelva el ajustado:

- **Fechas de PPE.** Cuando un activo aparece en varios bloques de la cédula con fechas
  distintas, se usa la fecha más frecuente; en empate, la primera aparición. En el libro
  2022–2024: Local Mérida 2021-05-01, Parcela 25-25 2021-05-01 y Laptop Dell 2023-02-01.
- **Inventario inicial.** Es una cuenta derivada `INV_INICIAL`. Desde el segundo ejercicio
  modelado toma el inventario final del ejercicio anterior y lo reexpresa con el INPC promedio
  de ese ejercicio anterior; el primer ejercicio modelado usa su propio promedio. El inventario
  final sigue siendo `INV_FINAL` y coincide con el saldo del ESF.
- **Reserva legal de apertura.** La reserva legal de los ejercicios anteriores al primero
  modelado se separa de los resultados acumulados de apertura y se incluye en el capital de
  trabajo del primer REME. Así se evita contarla dos veces: la ecuación ajustada de 2022 queda
  en cero y los ejercicios 2023 y 2024 reproducen el libro objetivo. Si el ESF declarado reparte
  Reserva Legal y Resultados Acumulados distinto de la Relación de Patrimonio, pero la suma del
  patrimonio coincide, el sistema usa la composición del detalle y emite una **reclasificación
  informativa** (`RECLASIFICACION_PATRIMONIO`), no una advertencia.
- **Precisión.** La pantalla conserva el criterio de centavos. El libro ajustado se calcula con
  precisión ampliada (diez decimales) para que los subtotales, el REME y el libro no arrastren
  diferencias de redondeo; la auditoría compara 289 valores, las cadenas y las 165 fórmulas
  contra `pruebas/ajustados-2023-2024.xlsx`.

Se conserva la lectura de los libros con la **plantilla anterior** (`Entidad`, `Cuentas`, `PPE`,
`Patrimonio`, `Índices`) para no perder archivos ya preparados. La matriz por RIF se mantiene.

El libro de ejemplo 2022–2024 contiene fórmulas y valores cacheados que no siempre concuerdan
entre sí (por ejemplo, el reparto de reserva y resultados acumulados). Al importarlo, el motor
muestra las alertas de control correspondientes; no se ocultan ni se convierten en un cuadre
artificial.

### 4.3 Matriz por RIF (CSV/XLSX)

Un archivo con una fila por cuenta y una columna **`rif`** (o `entidad`) crea **una entidad
por cada RIF**:

```
rif;entidad;codigo;nombre;grupo;naturaleza;2019;2020
J-12345678-9;Alfa, C.A.;1101;Caja;ACTIVO;MONETARIA;100;200
J-12345678-9;Alfa, C.A.;3101;Capital;PATRIMONIO;NO_MONETARIA;100;200
J-98765432-1;Beta, C.A.;1101;Caja;ACTIVO;MONETARIA;50;90
```

Acepta `;`, `,`, tabulación o `|`, con o sin BOM y con comillas.

### 4.4 Qué valida antes de crear nada

Ejercicios y cierre tomados de la cabecera y de la hoja `Entidad`, grupos y roles permitidos,
fechas de adquisición y de movimientos, números en formato local o internacional, clasificación
monetaria/no monetaria, y coherencia de la cédula de PPE y de la relación de patrimonio. Si no
hay razón social o RIF, se avisa y se usa el nombre del archivo; se pueden completar después en
**Entidad y período**. Las diferencias entre saldos declarados y detalle no se ocultan: quedan
como alertas del motor. Muestra un **resumen por archivo** con cuentas, ejercicios, entidades y
errores; solo importa lo que está en verde. Si ya existe una entidad con el mismo RIF, pregunta
antes de reemplazarla.

El libro generado con **Exportar esta entidad al formato** se puede volver a importar
(ida y vuelta verificada en la auditoría).

---

## 5. Carga del INPC desde archivo

La aplicación **no consulta el INPC en el BCV ni necesita un servicio local** para cargarlo. La
única consulta de red es la tasa BCV USD/VES del servicio propio. En **Índices INPC**, la
tarjeta **Cargar el INPC desde archivo** tiene el botón **Cargar archivo .xls/.xlsx**. Cargue
el archivo que publica el BCV (por ejemplo, `4_5_7.xls`, Base Diciembre 2007) o un `.xlsx`
con la hoja del índice.

- **Formatos**: el libro **`.xls` (BIFF8)** del BCV y `.xlsx` con la hoja de INPC. El lector
  propio extrae la serie mensual; no ejecuta macros ni envía el archivo a ningún sitio.
- **Validación**: serie positiva y no decreciente + **tres anclas oficiales** (dic-2016,
  dic-2019, dic-2020). Si no coincide, no la aplica.
- La app muestra fuente, fecha, meses y **cobertura de la entidad**. El ejemplo de la carpeta
  `pruebas/4_5_7.xls` tiene 227 meses (dic-2007 a oct-2026).
- Para pegar la serie a mano se conserva **Importar serie manual** (una línea por mes,
  `AAAA-MM;valor`). La carga manual no valida las anclas; para ese control use el archivo.
- **Plantilla histórica sin INPC**: si el archivo de recolección no trae la hoja de INPC, la
  importación conserva la serie oficial ya cargada en la entidad activa. La serie simulada de
  demostración no se hereda. Si no hay serie oficial, cárguela con el botón antes de ajustar.
- **La API local del BCV fue retirada**: ya no hay que iniciar ningún servicio ni abrir la
  aplicación desde un puerto. El único acceso al INPC es el archivo que el usuario carga.

---

## 6. Salidas

- **Libro XLSX** de 10 hojas: Resumen, Factores, ESF, ER, EFE, Patrimonio, REME, Plan, Alertas
  y Notas. El EFE y el Patrimonio muestran las cifras históricas y las reexpresadas, con los
  dos ejercicios comparativos. Escritor propio (ZIP + XML), sin librerías.
- **Libro de fases XLSX** de 8 hojas: Resumen de fases, A1 ESF, A1 ERI, A1 REME, B1 Arranque,
  B2 Procesamiento, C1 Comparativos y Correlación. Botón **Descargar libro de fases**.
- **Cartera XLSX**: resumen de todas las entidades y un estado por entidad.
- **Libro de estados ajustados** de 8 hojas: Resumen ejecutivo, ESF ajustado, ER ajustado,
  **EFE histórico y reexpresado**, **EMP histórico y reexpresado**, cédula de PPE reexpresada,
  cédula de patrimonio por estrato y parámetros/notas. Botón **Ajustados XLSX** de la cabecera.
  Usa el Año 1 en su moneda de cierre y en moneda de presentación, y el Año 2 en moneda de
  presentación. Las seis primeras hojas del formato objetivo se comparan celda por celda; el
  EFE y el EMP se verifican contra la ecuación, el efectivo y el patrimonio. Se construye con
  las cifras y fechas del formato de recolección y reproduce la estructura del libro objetivo.
  El EFE y el EMP cubren 2023 y 2024; el EFE de 2022 no se presenta porque la plantilla no
  incluye los saldos iniciales de 2021. Con el ejercicio 2021 cargado, el sistema lo calcula.
- **PDF** desde cualquier pantalla con *Imprimir / PDF*. El informe, el manual y las notas salen
  en carta vertical; las pantallas de estados y trabajo, en A4 horizontal, sin menú ni botones.
- **Word (.docx)** del informe con el botón **Word** de la cabecera o de la tarjeta del informe:
  portada, contenido, NISR 4410, estados, notas 1 a 6, **Cálculo del REME** y firmas, con tablas editables en Word.
- **JSON** con todo el trabajo, para respaldar o continuar en otro equipo.

Ejemplos en `salida/`: `caso-demostracion.xlsx` (validado con openpyxl),
`fases-demostracion.xlsx` (libro de fases de 8 hojas), `plantilla-recoleccion-REME.xlsx`
(formato de recolección en blanco), `entidad-demo-formato-carga.xlsx` (el caso listo para
reimportar), `Estados_Financieros_Ajustados_Inflacion_2023_2024.xlsx` (libro ajustado de
8 hojas del histórico 2022–2024), `estados-reexpresados-2020.pdf` (11 páginas),
`informe-2020.pdf` (30 páginas: portada, informe, cuatro estados, notas e históricos),
`informe-2020.docx` (el mismo informe editable en Word) y
`manual-uso.pdf` (manual imprimible). El libro de ejemplo 2022–2024 que sirvió de referencia
está en `pruebas/formato-recoleccion-2022-2024.xlsx`; la plantilla actual de cuatro hojas está
en `pruebas/historicos-4hojas-2022-2024.xlsx`, la copia con INPC y el libro objetivo están en
`pruebas/historicos-2022-2024.xlsx` y `pruebas/ajustados-2023-2024.xlsx`.

### 6.1 Marca financiera

La identidad visual propia de REME está en [`marca/`](marca/README.md): logo horizontal
principal (claro y oscuro), icono para app/favicon y una imagen de perfil de Instagram de
1080 × 1080. El símbolo combina la **R** de resultado, una **moneda** y una **flecha
ascendente**; usa la paleta verde petróleo, teal y oro del producto. Los archivos están en
SVG editable y PNG; la lámina de presentación es `marca/marca-reme.png`. En
[`marca/carrusel/`](marca/carrusel/README.md) está el carrusel **«¿Qué hace REME?»**:
ocho diapositivas 1080 × 1350, texto para Instagram y ZIP de descarga.

---

## 7. Supuestos y límites (léalos antes de firmar)

1. **Serie de índices de demostración.** La serie incluida es simulada para que el caso sea
   legible (50–101 % anual). **Reemplácese por el INPC oficial** cargando el archivo `.xls`
   del BCV o con *Importar serie manual*.
2. **Promedio anual.** Sin fecha individual, ingresos, costos y gastos se reexpresan con el
   índice promedio del ejercicio (aproximación admitida por la Sección 31).
3. **REME por saldo.** El aplicado garantiza la ecuación; la estimación monetaria se informa
   como control y su diferencia se revela.
4. **Impuesto sobre la renta.** El gasto se reexpresa como resultado del período; la deuda
   fiscal es monetaria. No calcula impuesto diferido ni consolidación.
5. **Una entidad por RIF.** La cartera no consolida ni convierte moneda extranjera.
6. **El sistema no sustituye el juicio del contador.** Las alertas señalan inconsistencias que
   deben corregirse en los registros históricos.
7. **Flujo de efectivo y primer ejercicio.** El estado se arma con los cambios entre cierres y
   método indirecto. Si el primer ejercicio modelado no es el de inicio de operaciones y hay
   patrimonio de apertura, pero la plantilla no trae el balance inicial completo, el EFE de ese
   primer ejercicio **no se presenta**: el sistema emite la nota informativa `EFE_SIN_APERTURA` y
   presenta el flujo desde el segundo ejercicio. Con el ejercicio anterior cargado, el primer
   flujo también se calcula. El sistema solo emite `EFE_DESCUADRE` cuando el flujo de un
   ejercicio presentable no cuadra.
8. **Bajas de PPE.** La baja saca el activo del saldo al cierre del año y conserva la depreciación
   del año en el resultado. El importe cobrado y el resultado de la venta se registran en el ERI
   y en el EFE; mientras falten, el flujo de efectivo lo señalará.
9. **Redondeo en dos pasos.** C1 multiplica el reporte del Año 1 (redondeado a centavos) por el
   factor interanual. La tolerancia base de cuadre es 0,09 (piso configurable) por línea y por
   total, y se amplía con el factor para no confundir el redondeo con un descuadre; el manual
   lo explica.
10. **Deterioro.** Se registra como cuenta no monetaria de deterioro acumulado con su fecha de
    origen y su gasto en el resultado; no es un campo automático de la ficha de PPE.
11. **Año 1 y resultados acumulados.** El sistema calcula las utilidades acumuladas desde los
    ejercicios modelados. Si el Año 1 no es el primero de la entidad, cargue los ejercicios
    anteriores o una cuenta de resultados acumulados de apertura; de lo contrario el ESF del
    Año 1 no cuadra y el flujo emite `FASE_A1_DESCUADRE`.

---

## 8. Auditoría

```powershell
cd C:\Users\aleja\Desktop\REA\reme
& 'C:\Users\aleja\.dsh\runtimes\node-24.22.3\node.exe' auditoria/auditar-reme.mjs        # 154 pruebas
& 'C:\Users\aleja\.dsh\runtimes\node-24.22.3\node.exe' auditoria/auditar-licencias.mjs  # 19 pruebas
& 'C:\Users\aleja\.dsh\runtimes\node-24.22.3\node.exe' auditoria/auditar-landing.mjs    # 12 pruebas
```

**154 pruebas** que cubren:

- Estructura del archivo (un script, sin dependencias externas, metadatos, impresión).
- **Acceso local**: creación de una cuenta administradora (sin master automático), ingreso,
  rechazo de claves, bloqueo, usuarios con roles, **registro público con nombre, apellidos,
  correo y contraseña**, credencial maestra firmada, permisos de consulta, contraseñas con
  PBKDF2-HMAC-SHA256 verificadas contra `node:crypto` y una tolerancia de cuadre de 0,09.
- **Aislamiento por cuenta**: cada registro o alta de usuario arranca con su propia cartera
  limpia, sin licencias, master ni pedidos del administrador. La cartera, las licencias, la
  credencial maestra y los pedidos se guardan por espacio de trabajo; el administrador
  original conserva los suyos.
- **Licencias**: firma ECDSA P-256 verificada con un par de claves efímero, activación por
  RIF/ejercicio, rechazo de códigos alterados, vista del resultado sin licencia, bloqueo de
  impresión y descargas sin licencia, desbloqueo con licencia válida y exención del master
  firmado. Prueba también la **suscripción de 3 períodos**: se activa, se reconoce como tipo
  `SUSCRIPCION`, no libera un ejercicio posterior, no libera otro RIF y rechaza tres años no
  consecutivos. La suite no contiene la clave privada real ni un código de licencia de
  producción.
- **Tasa BCV**: el servicio `/api/tasa-bcv` consulta la fuente oficial con timeout, responde
  con CORS y cachea; la app guarda la última tasa, muestra el precio de USD 40 en bolívares y
  permite una tasa manual solo al administrador o master.
- **Backend de órdenes (19 pruebas aparte, `auditar-licencias.mjs`)**: esquema
  `license_orders`, `entitlements` y `trial_grants`, orden anual y pack de 3 años desde
  cualquier año, tasa y monto congelados, Telegram con enlace al panel, comprobante
  duplicado, aprobación con credencial maestra, activación de 1 o 3 ejercicios, consulta de
  entitlements, prueba gratuita única por usuario/RIF, listado de pruebas, rechazo con motivo,
  maestro falso rechazado, mensaje de prueba de Telegram y existencia del panel
  `/master/licencias`.
- **ESF comparativo**: totalización de activos (TOTAL ACTIVOS) en el ajustado y en el
  histórico, después de los activos no corrientes.
- Arranque real del script en un contexto aislado con DOM mínimo.
- Menú lateral en **4D**: fondo apilado, bisel, placas elevadas, estado activo, movimiento
  reducido y texto sin sombra.
- Redondeo, lectura de números, fechas y períodos.
- Factores de índice, promedios, inflación y cobertura.
- **El caso del bosquejo completo**: activo, pasivo, patrimonio, resultados, PPE y utilidades
  acumuladas de los cuatro ejercicios contra las cifras del libro.
- Ecuación patrimonial histórica y reexpresada en todos los años.
- Casos sintéticos con factores conocidos y REME de signo positivo y negativo.
- 13 tipos de alerta, una por una.
- **Estado de flujos de efectivo**: cuadre contra el efectivo en los cuatro años, en histórico y
  reexpresado; saldo final igual al efectivo del ESF; las tres actividades; aviso si no queda
  efectivo clasificado y si hay inversiones anteriores al período.
- **Informe**: portada, contenido, NISR 4410, los cuatro estados resumidos por categorías, notas 1 a 6, la Nota 3 con corrección de errores, la Nota 4 con las categorías de la matriz, la Nota 5 con los estados históricos y las firmas; marco VEN-NIF PYME, NIIF para las PYMES (versión 2015) y BA VEN-NIF vigentes; descarga Word, ficha calculada y **ficha de cálculo del REME** (saldo patrimonial y posición monetaria) en Fichas y en la Nota 4.17.
- Acciones de la interfaz (índices, saldos, fichas, cuentas, años, serie, persistencia, cartera).
- Renderizado de las **doce pantallas** sin `undefined` ni `NaN`, también con datos incompletos.
- **Flujo de tres fases**: Año 1 y Año 2, factor interanual, A1/A2/A3, B1/B2/B3, C1 y
  correlación; el arranque B1 = C1, las cifras de la Fase 1 por el factor y los comparativos
  contra el modelo; el cierre de PPE y patrimonio; los nuevos estratos; los ocho pasos del flujo
  y la vista con datos incompletos.
- **Formularios del flujo**: índices de cierre, captura rápida de saldos, alta de PPE con
  depreciación sugerida, baja y retiro de baja, movimiento de patrimonio, nuevo estrato
  no monetario y método del REME.
- **Manual integrado y `MANUAL.md`**: secciones, arquitectura, formularios, resultados, glosario
  y límites.
- **Libro de fases XLSX**: ZIP válido, ocho hojas, CRC, nombres y cifras del flujo.
- **Carga masiva**: formato de recolección → lectura → entidad (ida y vuelta), libro
  comprimido con deflate, plantilla en blanco, matriz CSV con BOM y comillas, matrices por RIF,
  archivo inválido, previsualización e importación desde la interfaz, cartera (alta, cambio,
  duplicado, borrado) y exportación consolidada.
- **Formato de recolección 2022–2024**: libro de ejemplo con 55 cuentas, 11 activos de PPE,
  7 movimientos de patrimonio, 1 resultado acumulado previo y 227 índices; se verifican la
  ecuación histórica de 2022 a 2024, la depreciación acumulada de apertura y la lectura de
  los encabezados con fórmulas del libro original.
- **Carga del INPC desde archivo**: la tarjeta de carga reemplaza al servicio de INPC, sin
  `127.0.0.1`; botón **Cargar archivo .xls/.xlsx** y campo de archivo disponibles. La única
  consulta permitida es la tasa BCV del servicio propio.
- **XLS del BCV en la aplicación**: libro `4_5_7.xls` con 276 filas y 227 meses (dic-2007 a
  oct-2026); carga desde la tarjeta de archivo y verificación del INPC de octubre de 2026 y del
  ancla de diciembre de 2016.
- **Libro XLSX del sistema**: ZIP válido, diez hojas, CRC, XML completo, nombres y cifras.
- **Histórico 2022–2024 → ajustado 2023–2024**: importa la plantilla histórica actual de
  cuatro hojas (sin INPC) y conserva la serie oficial ya cargada en la entidad activa; la serie
  de demostración no se hereda. Verifica que las fechas de PPE se estandaricen por mayoría,
  que el inventario inicial sea `INV_INICIAL` y que el modelo de 2022 cierre en cero. Genera el
  libro ajustado de 8 hojas y compara las seis hojas del formato objetivo contra
  `pruebas/ajustados-2023-2024.xlsx`: 289 celdas de valores, textos y las 165 fórmulas, sin
  diferencias. Incluye la ecuación de 2022, los totales de 2023/2024, los resultados antes y
  después del REME, y el EFE/EMP históricos y reexpresados con sus cuadres.

La verificación en Chrome real se hace con `herramientas/verificar-inpc-xls.mjs`: abre la
aplicación, entra a **Índices INPC**, elige `4_5_7.xls` en la tarjeta **Cargar el INPC desde
archivo** y comprueba que la serie pasa de 60 a 227 meses. Deja la captura en
`pruebas/inpc-xls-cargado.png`.

La descarga del libro ajustado se verifica en Chrome real con
`herramientas/verificar-ajustados.mjs`: carga `4_5_7.xls` con el botón de INPC, importa la
plantilla histórica de cuatro hojas por la carga masiva, entra al panel, pulsa **Ajustados
XLSX** y comprueba que se descarga el archivo de 8 hojas. También verifica que el histórico
queda con **0 errores y 0 advertencias** (4 informativas: EFE 2022 no presentado y tres
reclasificaciones de 50 en patrimonio). Las capturas quedan en
`pruebas/ajustados-exportados.png` y `pruebas/alertas-historicas.png`. Las seis hojas del
objetivo se compararon con el libro: 289 valores y 165 fórmulas, sin diferencias; el EFE y el
EMP cuadran.

La descarga en Word se verifica en Chrome real con `herramientas/verificar-word.mjs`: entra a
**Informe y notas**, pulsa **Word**, descarga el `.docx` y guarda una copia en
`salida/informe-2020.docx`. El archivo se abre con `python-docx` (221 párrafos y 42 tablas) y
contiene la portada, el NISR 4410, los estados, las notas 1 a 6, el Resultado Monetario del
Ejercicio (REME), el cálculo del REME por saldo patrimonial y por posición monetaria y la
secuencia 3.1–3.3 / 4.1–4.20. La captura queda en
`pruebas/informe-word.png`. Las capturas de la **ficha de cálculo** en el sistema y en el
informe quedan en `capturas/calculo-reme.png` y `capturas/informe-calculo-reme.png`.

La landing (`index.html`) se audita con `node auditoria/auditar-landing.mjs` (12/12): HTML
completo, estático y sin recursos remotos, marca y secciones, **precios** (prueba gratuita,
USD 40 y pack de USD 90), capturas locales con texto alternativo, contacto telefónico y de
WhatsApp, y plugin flotante con mensaje precargado,
posición fija, accesibilidad, adaptación móvil y ocultamiento al imprimir.

Para regenerar el archivo único después de editar las fuentes:

```powershell
& 'C:\Users\aleja\.dsh\runtimes\node-24.22.3\node.exe' construir.mjs
```

---

## 9. Archivos

```
reme/
├─ index.html                     ← landing estática, sin JavaScript externo
├─ reme.html                      ← producto: sistema completo de un solo archivo
├─ abrir-reme.cmd                 ← abrir la aplicación
├─ construir.mjs                  ← generador del archivo único
├─ MANUAL.md                      ← manual de uso completo (imprimible)
├─ master.html                    ← panel Master de licencias (/master/licencias)
├─ package.json                   ← dependencia @libsql/client y scripts del backend
├─ .env.example                   ← variables de Turso, Telegram y bancos
├─ migraciones/001-licencias.sql  ← tablas license_orders, entitlements y trial_grants
├─ api/tasa-bcv.mjs               ← servicio de tasa BCV (Vercel, con caché y CORS)
├─ api/licencias/[...path].mjs    ← API de configuración, órdenes y panel admin
├─ api/_lib/                      ← libSQL, reglas de órdenes, auth maestra, Telegram y tasa
├─ herramientas/                  ← emisión de licencias, servidor local, migración y verificaciones
├─ fuente/                        ← fuentes por partes
│  ├─ 01-estilos.css
│  ├─ 02a-motor.js  02b-motor.js  ← cálculo, REME, alertas, notas
│  ├─ 03-datos.js                 ← caso demostración
│  ├─ 04a-vistas.js 04b-vistas.js ← pantallas base
│  ├─ 05-exportar.js              ← XLSX propio
│  ├─ 06-app.js                   ← estado, eventos, acciones
│  ├─ 07-xlsx.js                  ← lector XLSX/CSV
│  ├─ 07b-xls.js                  ← lector BIFF8 (.xls) para el INPC del BCV
│  ├─ 08-carga.js                 ← lectura, importación, validación
│  ├─ 08b-formato-financiero.js   ← formato de recolección: parser y plantilla
│  ├─ 09-cartera.js               ← cartera, resumen, exportación
│  ├─ 10-bcv.js                   ← carga del INPC desde archivo y validación de anclas
│  ├─ 11-informe.js               ← informe completo (matriz, NISR 4410, históricos)
│  ├─ 12-fases.js                 ← motor del flujo de tres fases
│  ├─ 12b-vistas-flujo.js         ← mapa, pasos y formularios del flujo
│  ├─ 12c-tablas-flujo.js         ← tablas de estados y correlación
│  ├─ 12d-exportar-fases.js       ← libro XLSX de fases
│  ├─ 12e-exportar-ajustado.js    ← libro de estados ajustados (8 hojas: ESF, ER, EFE y EMP)
│  ├─ 12f-exportar-word.js        ← informe .docx (WordprocessingML + ZIP)
│  ├─ 12g-calculo-reme.js         ← ficha de cálculo del REME
│  ├─ 13-manual.js                ← manual de uso integrado
│  ├─ 14-acceso.js                ← acceso local: usuarios, sesión y roles
│  ├─ 15-licencias.js             ← licencias firmadas, master y bloqueo por ejercicio
│  ├─ 16-tasa-bcv.js              ← tasa BCV, caché local y precio en bolívares
│  ├─ 17-licencias-ordenes.js     ← órdenes de pago, polling y entitlements remotos
│  └─ plantilla.html
├─ marca/                         ← logo financiero, icono y perfil de Instagram
├─ auditoria/auditar-reme.mjs     ← 154 pruebas del sistema
├─ auditoria/auditar-licencias.mjs ← 19 pruebas del backend de órdenes
├─ auditoria/auditar-landing.mjs  ← 12 pruebas de la landing
├─ pruebas/                       ← formato de recolección, histórico y ajustado objetivo, XLS del BCV y capturas
├─ salida/                        ← XLSX, PDF y Word de ejemplo
└─ capturas/                      ← verificación en Chrome real
```

Capturas recientes: `flujo-mapa.png`, `flujo-a1.png`, `flujo-a2.png`, `flujo-a3.png`,
`flujo-b1.png`, `flujo-b2.png`, `flujo-b3.png`, `flujo-c1.png`, `flujo-corr.png`,
`panel.png`, `manual.png`, `ajustados-exportados.png` y `alertas-historicas.png` (pruebas).

---

## 10. Marco normativo aplicado

- **NIIF para las PYMES, Sección 31 «Hiperinflación»**: reexpresión a la unidad de medida
  corriente, partidas monetarias y no monetarias, resultados, comparativos, REME y revelaciones.
- **NIC 29**: criterios de reexpresión y presentación del resultado por posición monetaria neta
  como partida separada del resultado.
- **Criterios de hiperinflación**: inflación acumulada superior al 100 % en tres años, entre otros.
- **NISR 4410**: estructura del informe de preparación del contador público.
- **Arquitectura de tres fases**: separa el Año 1 en su moneda de cierre, el Año 2 con el
  arranque por factor interanual y los comparativos del Año 1 en moneda del Año 2; cierra con la
  correlación horizontal de ESF, ERI, EMP y EFE.
- **Metodología del bosquejo**: plan de cuentas, clasificación, fichas de PPE y patrimonio,
  factores, REME y alertas de acumulación.

---

© 2026 Alejandro Carnevali. Todos los derechos reservados.



