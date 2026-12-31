# Manual de uso — REME

**Sección 31 «Hiperinflación» de la NIIF para las PYMES**
Flujo de tres fases · formularios de trabajo · verificación de resultados

| Dato | Valor |
|---|---|
| Producto | REME (`reme.html`) |
| Versión del motor | 1.15.1 |
| Autor | Alejandro Carnevali |
| Marco | VEN-NIF PYME; NIIF para las PYMES (versión 2015); BA VEN-NIF vigentes; Sección 31 «Hiperinflación»; NIC 29 como referencia de reexpresión; NISR 4410 para el informe de preparación |
| Alcance | Reexpresión de estados financieros, REME, comparativos, notas y alertas |
| Dependencias | Un solo archivo. Funciona sin conexión; la tasa BCV se actualiza desde el servicio propio cuando hay red. |

> Este manual describe el sistema tal como está construido. El flujo de la
> aplicación toma los **dos últimos ejercicios** del modelo: el penúltimo es el
> **Año 1** (comparativo) y el último es el **Año 2** (presentación).

---

## Índice

1. [Qué es y qué no hace](#1-qué-es-y-qué-no-hace)
2. [Requisitos y puesta en marcha](#2-requisitos-y-puesta-en-marcha)
3. [La arquitectura de tres fases](#3-la-arquitectura-de-tres-fases)
4. [Preparación: entidad, período e índices](#4-preparación-entidad-período-e-índices)
5. [Fase 1 · Año 1 en su moneda de cierre](#5-fase-1--año-1-en-su-moneda-de-cierre)
6. [Fase 2 · Año 2 y arranque de saldos](#6-fase-2--año-2-y-arranque-de-saldos)
7. [Fase 3 · Comparativos y correlación horizontal](#7-fase-3--comparativos-y-correlación-horizontal)
8. [Formularios de trabajo](#8-formularios-de-trabajo)
9. [Cómo leer los resultados](#9-cómo-leer-los-resultados)
10. [Verificación con el caso demostración](#10-verificación-con-el-caso-demostración)
11. [Exportar, imprimir y respaldar](#11-exportar-imprimir-y-respaldar)
12. [Carga del INPC desde archivo](#12-carga-del-inpc-desde-archivo)
13. [Cartera de entidades](#13-cartera-de-entidades)
14. [Preguntas frecuentes](#14-preguntas-frecuentes)
15. [Glosario](#15-glosario)
16. [Límites y criterio profesional](#16-límites-y-criterio-profesional)
17. [Auditoría y mantenimiento](#17-auditoría-y-mantenimiento)
18. [Referencias públicas](#18-referencias-públicas)

---

## 1. Qué es y qué no hace

**REME** reexpresa estados financieros en la unidad de medida
corriente a la fecha de presentación, de acuerdo con la Sección 31
«Hiperinflación» de la NIIF para las PYMES.

El sistema:

- calcula los factores a partir del índice general de precios (INPC);
- separa partidas monetarias y no monetarias y reexpresa cada una según su
  método (sin ajuste, cierre/origen o cierre/promedio);
- reexpresa los resultados del período con el índice promedio y la depreciación
  con el factor de origen de cada activo;
- determina el **resultado por posición monetaria neta (REME)** y lo reconoce en
  el resultado;
- arma el estado de situación financiera, el estado del resultado integral, el
  estado de movimientos del patrimonio y el estado de flujo de efectivo, con
  cifras comparativas;
- genera las notas, el informe de preparación NISR 4410 y las alertas de
  acumulación y articulación;
- exporta a Excel (XLSX), PDF, Word (.docx), JSON y cartera consolidada.

**No sustituye el juicio del contador público.** Es una herramienta de cálculo y
documentación. Las alertas señalan inconsistencias que deben corregirse en los
registros históricos antes de firmar. No calcula impuesto diferido, no consolida
grupos económicos, no convierte moneda extranjera y no reemplaza los libros
fiscales ni las declaraciones.

El trabajo vive en el navegador. El respaldo es el archivo JSON; el INPC se carga
desde el archivo `.xls/.xlsx` que publica el BCV.

---

## 2. Requisitos y puesta en marcha

### 2.1 Requisitos

- Un navegador actual (Chrome, Edge, Firefox o Safari) con JavaScript.
- El archivo `reme.html` o el acceso directo `abrir-reme.cmd`.
- Opcional: Node 24 para ejecutar la auditoría.
- Opcional: este manual (`MANUAL.md`) para imprimir o compartir.

### 2.2 Abrir el sistema

1. Doble clic en `abrir-reme.cmd` o en `reme.html`.
2. La primera vez cree la **cuenta administradora**. El perfil **master** no se hereda: se
   activa con una credencial firmada por Alejandro Carnevali en **Licencias**.
3. Entre con su usuario. Cada cuenta nueva arranca con una **cartera limpia**: una entidad en
   blanco, sin empresas, licencias ni pedidos de otras cuentas. Si quiere ver el ejemplo,
   use **Restaurar caso demostración** (Comercializadora Andina, 2017–2020).
4. Recorra las pestañas y el **Flujo de reexpresión** con el caso demostración si lo cargó.
5. Para datos reales: **Cartera y carga masiva → Empezar en blanco** o **Nueva entidad**.

### 2.3 Acceso local y usuarios

El acceso se administra en la pestaña **Acceso y usuarios**. El primer usuario es
**administrador**, no master: crea los demás usuarios y les asigna un rol. El perfil
**master** se activa con una credencial firmada por el autor en **Licencias**; no se hereda
del primer usuario. En la pantalla de ingreso, **Crear cuenta** permite que un visitante se
registre con su nombre, apellidos, correo y contraseña; el alta pública crea un perfil
**Contador** y no un administrador ni un master. Cada usuario nuevo —por registro público o
creado por un administrador— arranca con su **propia cartera limpia**, sin empresas,
licencias, credencial maestra ni pedidos de otras cuentas. La cuenta administradora original
conserva su cartera.

| Rol | Puede |
|---|---|
| **Administrador** | Gestionar usuarios y roles, activar o desactivar cuentas, restablecer contraseñas, editar datos, reexpresar y exportar |
| **Contador** | Editar y reexpresar los estados, exportar y respaldar; no administra usuarios |
| **Consulta** | Ver, imprimir y exportar; los campos y las acciones de edición quedan deshabilitados |

Las contraseñas se guardan con **PBKDF2-HMAC-SHA256** (12.000 iteraciones) y sal aleatoria,
nunca en texto plano. La sesión normal vence a las 12 horas o al cerrar el navegador; la del
**master firmado** se conserva abierta en el equipo. Tras 5 intentos fallidos la cuenta se
bloquea 5 minutos. Los usuarios, la sesión y los datos viven **solo en este navegador**; el
acceso protege la interfaz local y no sustituye un servidor de autenticación ni cifra el
almacenamiento del equipo. Las cuentas no viajan en el respaldo JSON.

La **tolerancia de cuadre** parte de **0,09** y no puede configurarse por debajo de ese valor.
Es la diferencia máxima admitida al comparar totales del ESF, del flujo de efectivo y de las
fases A1–C1; se muestra en **Entidad y período**.

### 2.4 Dónde quedan los datos

En el `localStorage` del navegador donde abre el archivo. Si borra los datos del
sitio, cambia de navegador o de equipo, el trabajo no viaja solo: use
**Exportar JSON** y luego **Importar JSON**. El respaldo JSON es la copia de
seguridad recomendada antes de cualquier cambio grande.

### 2.5 Licencias y pago

Cada **entidad/RIF** y **ejercicio de presentación** necesita una licencia de **USD 40**, o se
puede comprar un **pack de USD 90 para 3 ejercicios consecutivos** del mismo RIF. El cliente
elige el año de inicio que necesite; no está limitado al ejercicio de presentación. El pack
cubre tres años consecutivos desde ese año (por ejemplo 2022–2024). También hay una
**prueba gratuita 1 ejercicio económico comparativo** para todos los usuarios: cubre un ejercicio y su comparativo
inmediato, se activa sin pago ni aprobación y es una sola vez por usuario y RIF. La licencia
queda atada al RIF y a los años exactos: no sirve para otro RIF ni para un ejercicio fuera del
bloque. Cada año incluye su comparativo inmediato. Sin licencia se pueden descargar la
plantilla, cargarla y **ver** el ajuste, los estados y las notas; quedan bloqueadas la
**impresión y las descargas del resultado** (Libro XLSX, Ajustados XLSX, Word, flujo y
exportaciones de cartera). La plantilla y el respaldo JSON siguen disponibles.

**Pago en línea y prueba.** En **Licencias** el cliente valida el RIF, elige una de las tres
tarjetas (ejercicio único, pack de 3 años o prueba gratuita), copia los datos de Pago Móvil o
Transferencia (banco, teléfono/cuenta, cédula/RIF y monto exacto en Bs.), y reporta método,
banco emisor, últimos 6 dígitos de la referencia y fecha de pago. La orden queda en
**verificación**; la pantalla consulta el estado cada 10 segundos y el master recibe una
alerta de Telegram con el enlace al panel. Al aprobar, la licencia se activa sin recargar.
Si se rechaza, el motivo se muestra al cliente y puede corregir y reenviar. La tasa BCV y el
monto en Bs. quedan congelados en la orden. La **prueba gratuita** de 1 año se activa de
inmediato y no requiere pago; se controla una vez por usuario y RIF. El panel Master está en
`/master/licencias` y se protege con la credencial maestra firmada; el botón **Probar
Telegram** envía un mensaje de prueba para confirmar que el bot está conectado.

El **pago manual con código firmado** se conserva dentro de **¿Tienes un código manual de
soporte?**: el autor genera con `herramientas/licencias-reme.mjs` un código para el RIF y el
ejercicio, o una suscripción con tres años; el código registra el monto USD, la tasa BCV y el
equivalente en bolívares.

La **tasa BCV USD/VES** se consulta al abrir el sistema en el servicio de REME, se cachea y se
guarda en el navegador para trabajar sin conexión. La herramienta de emisión también consulta
la tasa vigente si no se indica manualmente. El administrador puede cargar una tasa de
respaldo en **Licencias**. Los precios de USD 40 (anual) y USD 90 (pack de 3 períodos) se
muestran convertidos con la tasa guardada.

La firma es **ECDSA P-256**. El producto solo lleva la clave pública; la privada queda fuera
del repositorio. La activación del **master** también es una credencial firmada: la cuenta
master no paga y mantiene su sesión abierta. Esta protección es offline: impide falsificar
licencias sin la clave privada, pero un usuario técnico que edite el HTML podría modificar la
comprobación. La máxima protección exigiría un servicio web con el cálculo en el servidor.

---

## 3. La arquitectura de tres fases

El sistema separa el trabajo en tres fases para que cada ejercicio se prepare en
su propia moneda de cierre y los comparativos se generen después con un único
factor.

```text
FASE 1 · AÑO 1 (moneda de cierre del Año 1)
  Datos de entrada: INPC, saldos históricos y fechas de origen
        │
        ├─ A1  ESF del Año 1        (monetarias / no monetarias, estratos)
        ├─ A2  ERI del Año 1        (costos, gastos, depreciación por origen)
        └─ A3  REME del Año 1       (PMN, estimación monetaria, cuadre)
        │
        ▼
  Reportes del Año 1 en moneda de cierre del Año 1

FASE 2 · AÑO 2 (moneda de cierre del Año 2)
  Entrada: nuevos INPC, nuevas transacciones, saldos iniciales
        │
        ├─ B1  Arranque            ESF del Año 1 × factor interanual
        ├─ B2  Procesamiento       altas, bajas, estratos, depreciación
        └─ B3  REME del Año 2      PMN y cuadre
        │
        ▼
  Reportes del Año 2 en moneda de cierre del Año 2

FASE 3 · COMPARATIVOS
        └─ C1  Reportes del Año 1 × factor interanual
        │
        ▼
  Reportes del Año 1 en moneda de cierre del Año 2

CORRELACIÓN HORIZONTAL
  ESF · ERI · EMP · EFE comparativos y controles de articulación
```

### 3.1 El factor interanual

```text
                INPC cierre Año 2
Factor = ─────────────────────────────
                INPC cierre Año 1
```

La Fase 1 usa los factores propios del Año 1 (cierre/origen y
cierre/promedio del Año 1). La Fase 2 arranca con ese ESF multiplicado por el
factor interanual. La Fase 3 aplica el mismo factor a **todas** las líneas del
Año 1, sin recalcular partidas. El sistema comprueba que los tres caminos
coincidan; la diferencia debe quedar en centavos por redondeo.

---

## 4. Preparación: entidad, período e índices

Antes de entrar al flujo, complete la base:

1. **Entidad y período.** Razón social, RIF, domicilio, moneda, fecha de
   presentación y ejercicios. El último ejercicio es el de presentación
   (Año 2); el anterior es el comparativo (Año 1).
2. **Índices INPC.** Serie mensual. El sistema exige el índice de la fecha de
   presentación y, al menos, un mes de cada ejercicio. Para el flujo se
   necesitan además los dos cierres.
3. **Plan de cuentas.** Clasifique cada partida como monetaria o no monetaria y
   elija el método: sin ajuste, cierre/origen o cierre/promedio. Cargue los
   saldos históricos por año.
4. **Fichas.** Un registro por activo de propiedad, planta y equipo con fecha,
   costo, vida y depreciación de cada año; un registro por movimiento de
   patrimonio con fecha y monto; la **ficha calculada del Resultado Monetario
   del Ejercicio (REME)**, que muestra el resultado antes de REME, el REME, el
   resultado neto, el resultado después de reserva, la PMN y la estimación; y su
   **ficha de cálculo**, con el saldo patrimonial (activo, pasivo, patrimonio
   explicado) y la posición monetaria (activos y pasivos monetarios, PMN,
   factores y estimación).

Las cuentas **derivadas** —PPE, patrimonio, resultados acumulados, inventario
final y depreciación— no llevan saldo propio: se calculan desde las fichas o
desde el ESF. Si declara un saldo distinto, el sistema emite un control y usa el
detalle.

> **Atajo del flujo.** En **A1** y **B2** hay formularios de captura rápida de
> saldos. En **A1** también puede abrir el plan de cuentas y las fichas; en **B2**
> están los formularios de altas, bajas, patrimonio y estratos.

---

## 5. Fase 1 · Año 1 en su moneda de cierre

### 5.1 A1 · Estado de situación financiera

Toma los saldos históricos del Año 1 y los reexpresa a la moneda de cierre del
Año 1.

| Clase | Tratamiento | Factor |
|---|---|---|
| Monetaria (efectivo, cuentas por cobrar y pagar, préstamos, impuestos) | No se ajusta en el ejercicio corriente; en comparativos se lleva con el factor interanual | 1 |
| No monetaria a costo histórico (PPE, inversiones, inventarios, prepagos, capital, reservas) | Se ajusta desde la fecha de origen | INPC cierre ÷ INPC origen |
| Resultados (ingresos, costos, gastos) | Se ajustan como devengados uniformemente | INPC cierre ÷ INPC promedio del ejercicio |

La pantalla muestra tres columnas por cuenta: histórico, factor y reexpresado.
Al pie se ven los totales de activo, pasivo y patrimonio, y la ecuación
patrimonial. Use **Captura rápida de saldos** para cargar o corregir un saldo del
Año 1 sin salir del flujo.

**Estratos.** A1 lista las capas con fecha de origen del Año 1: altas de PPE,
movimientos de patrimonio, cuentas no monetarias con origen en el año y capas a
índice promedio.

**Año 1 no es el primero de la entidad.** Los resultados acumulados se calculan
desde los ejercicios modelados. Si el Año 1 no es el primero de la entidad, cargue
también los ejercicios anteriores (o una cuenta de resultados acumulados de
apertura) para que el ESF del Año 1 explique el patrimonio y la ecuación cierre.
El sistema avisa con `FASE_A1_DESCUADRE` si falta esa historia.

**Deterioro.** Se registra en el plan de cuentas como una cuenta no monetaria de
deterioro acumulado (contra-activo) con su fecha de origen, y su gasto en el
estado del resultado integral. El sistema reexpresa ambas partidas con el factor
que corresponde y la ecuación se mantiene; no es un campo automático de la ficha
de propiedad, planta y equipo.

### 5.2 A2 · Estado del resultado integral

Ingresos, costos y gastos distintos de la depreciación se reexpresan con el
índice promedio del ejercicio. La depreciación usa el factor de origen de cada
activo, de modo que la acumulación reexpresada siga cuadrando activo por activo.

El resultado incluye el REME del Año 1 y se presenta después de la reserva
legal:

```text
Resultado = antes del REME + REME − reserva legal
```

### 5.3 A3 · REME del Año 1

La **posición monetaria neta (PMN)** es activo monetario menos pasivo
monetario. Con activos monetarios netos, la inflación genera una **pérdida** y el
REME se resta; con pasivos monetarios netos, genera una **ganancia** y se suma.

- **REME por saldo:** diferencia entre activo menos pasivo reexpresados y el
  patrimonio explicado por capital, reservas y resultados. Es el que garantiza
  la ecuación y se aplica al resultado.
- **Estimación monetaria:** cálculo independiente con la PMN inicial y el
  movimiento del período. Se muestra como control; su diferencia se revela en
  las notas.

El formulario **Método del REME** permite cambiar entre saldo patrimonial
(recomendado) y posición monetaria (estimación). Si elige el método monetario, el
sistema advertirá el descuadre del ESF: úselo solo para análisis, no para emitir.

---

## 6. Fase 2 · Año 2 y arranque de saldos

### 6.1 B1 · Arranque de saldos iniciales

Toma el ESF del Año 1 ya reexpresado en su moneda de cierre y multiplica cada
línea por el factor interanual. Ese es el saldo con el que abre el Año 2.

El sistema compara el arranque con la columna comparativa del modelo y muestra la
diferencia por línea; debe quedar dentro del redondeo a centavos.

### 6.2 B2 · Procesamiento del Año 2

Es la fase de trabajo del ejercicio de presentación. Aquí se registran:

- **Nuevos estratos:** altas de propiedad, planta y equipo, movimientos de
  patrimonio y cuentas no monetarias con fecha de origen en el Año 2. También se
  listan las capas que usan índice promedio.
- **Bajas:** un activo dado de baja sale del saldo al cierre del año; su
  depreciación del año se reconoce en el resultado. Si la venta o el retiro
  genera un cobro, regístrelo en el ERI y en el flujo de efectivo.
- **Depreciación reexpresada:** se calcula con el factor de origen de cada
  activo, no con el promedio.
- **Saldos del Año 2:** captura rápida por cuenta, incluida la fecha de origen
  cuando corresponda.

La pantalla muestra dos roll-forward:

```text
PPE:        apertura + altas − bajas − depreciación = cierre
Patrimonio: inicial + aportes + otras variaciones + resultado = final
```

Si alguno no cierra, aparece una alerta de fase y el paso queda en rojo.

### 6.3 B3 · REME del Año 2

Mismo cálculo que A3, aplicado al ejercicio de presentación. El REME se reconoce
en el resultado y el ESF del Año 2 debe cuadrar.

---

## 7. Fase 3 · Comparativos y correlación horizontal

### 7.1 C1 · Generación de comparativos

C1 no reexpresa de nuevo: toma el reporte del Año 1 de la Fase 1 y multiplica
**todas** las líneas por el factor interanual. Ese es el Año 1 en moneda de cierre
del Año 2.

Después el sistema compara la columna resultante con la reexpresión directa del
modelo y muestra la diferencia máxima por línea y por total. La tolerancia base es
de 0,09 por línea y por total, y se amplía proporcionalmente cuando el factor
interanual es muy grande; por encima de esa tolerancia se emite
`FASE_C1_DESCUADRE`. El parámetro de cuadre no puede configurarse por debajo de 0,09.

### 7.2 Correlación horizontal

Presenta los cuatro estados con dos columnas (Año 1 comparativo y Año 2) y su
variación absoluta y porcentual. Además verifica la articulación:

- El ESF del Año 2 cuadra y el ESF comparativo del Año 1 también.
- El arranque B1 coincide con los comparativos C1.
- El patrimonio del Año 2 cierra contra el ESF y abre en el saldo comparativo
  del Año 1.
- El flujo de efectivo abre con el efectivo comparativo y cierra con el efectivo
  del ESF.
- El resultado del Año 2 es el movimiento del patrimonio; la reserva coincide
  con su ficha; el REME aplicado es el del modelo.
- El factor interanual es exactamente INPC cierre Año 2 ÷ INPC cierre Año 1.

Si algún control falla, el paso **Correlación horizontal** queda en rojo y se
emite la alerta `FASE_ARTICULACION` con el nombre del control que no cierra.

---

## 8. Formularios de trabajo

Todos los formularios validan antes de guardar y dejan el aviso en pantalla. Los
del flujo están en las pantallas A1, B2 y en el mapa de fases.

| Formulario | Campos | Qué hace | Dónde |
|---|---|---|---|
| **Índices de cierre** | INPC cierre Año 1, INPC cierre Año 2 | Actualiza la serie en los dos meses de cierre y recalcula el factor interanual | Flujo · mapa; A1; B1; C1 |
| **Captura rápida de saldos** | Cuenta, saldo histórico, origen (AAAA-MM) | Guarda el saldo de la cuenta en el año del formulario. El origen solo aplica a cuentas no monetarias con método cierre/origen | A1 (Año 1) y B2 (Año 2) |
| **Alta de PPE** | Nombre, fecha, categoría, costo, vida, depreciación del año (opcional) | Agrega el activo a las fichas. Si la depreciación se deja vacía, sugiere costo ÷ vida por los meses del año | B2 |
| **Baja de PPE** | Activo, fecha de baja | Registra o retira la baja. El activo sale del saldo al cierre del año y su depreciación del año se mantiene en el resultado | B2 |
| **Movimiento de patrimonio** | Tipo, concepto, fecha, monto | Agrega el movimiento a las fichas. Se reexpresa desde su fecha y se acumula por tipo | B2 |
| **Nuevo estrato no monetario** | Cuenta, fecha de origen | Asigna origen y método cierre/origen a una cuenta no monetaria del Año 2 | B2 |
| **Método del REME** | Saldo patrimonial o posición monetaria | Cambia el método de cálculo del REME en todo el modelo | A3 y B3 |
| **Entidad y período** | Datos, cierre, ejercicios, parámetros, contador | Define la base del modelo y la firma del informe | Entidad y período |
| **Plan de cuentas** | Código, nombre, clasificación, naturaleza, método, origen, saldos | Clasifica y carga los saldos de todos los años | Plan de cuentas |
| **Fichas** | Activos, movimientos de patrimonio, **ficha calculada del Resultado Monetario del Ejercicio (REME)** y **ficha de cálculo** | Documenta las fechas de origen y las depreciaciones. La ficha REME muestra resultado antes de REME, REME, resultado neto, resultado después de reserva, PMN y estimación; la ficha de cálculo muestra el saldo patrimonial y la posición monetaria | Fichas |
| **Carga masiva** | Plantilla XLSX o matriz por RIF | Lee, valida y crea entidades; no guarda nada hasta confirmar | Cartera y carga masiva |

### 8.1 Reglas de validación

- Los índices deben ser números mayores que cero.
- La fecha de adquisición, la fecha de baja y la fecha de los movimientos deben
  ser fechas válidas (AAAA-MM-DD).
- El costo de un activo debe ser mayor que cero; la vida útil es informativa y
  se usa para sugerir la depreciación.
- Un movimiento de patrimonio debe tener tipo permitido y monto distinto de cero.
- Un estrato solo se registra en una cuenta no monetaria del estado de
  situación financiera, no derivada y sin rol de resultado.
- La captura de saldos exige que el ejercicio exista en el período.

---

## 9. Cómo leer los resultados

| Resultado | Qué debe cumplir | Dónde se ve |
|---|---|---|
| **ESF del Año 1** | Activo = pasivo + patrimonio en moneda de cierre del Año 1 | Flujo › A1 y Ajuste y estados |
| **ERI del Año 1** | Resultado = antes del REME + REME − reserva; la depreciación usa factor de origen | Flujo › A2 |
| **REME** | El aplicado es el del saldo; la estimación se informa aparte; el signo sigue la PMN | Flujo › A3 y B3 |
| **ESF del Año 2** | Cuadra y su patrimonio es el del EMP | Flujo › B3 y Correlación |
| **EFE** | Efectivo inicial + variación neta = efectivo final, en histórico y reexpresado | Ajuste y estados › Flujo de efectivo |

### 9.1 Redondeo

Cada línea se redondea a dos decimales al reexpresar. Cuando un comparativo se
arma en dos pasos (Año 1 en su moneda y luego por el factor interanual), puede
aparecer una diferencia de **0,01 o 0,02** frente a la reexpresión directa. El
sistema la tolera hasta 0,09 por línea y por total (la tolerancia se amplía si el
factor interanual es muy grande) y la informa; no es un descuadre contable.

### 9.2 Semáforos

- **Verde:** el control se cumple.
- **Ámbar:** advertencia que debe revisarse antes de firmar.
- **Rojo:** error que impide emitir.

La pestaña **Alertas** reúne todos los códigos con su referencia y el paso del
flujo indica dónde corregir.

### 9.3 Códigos de alerta del flujo

| Código | Nivel | Significado |
|---|---|---|
| `FASE_SIN_COMPARATIVO` | Advertencia | Solo hay un ejercicio; faltan A1, B1 y C1 |
| `FASE_INDICE_A1` | Error | Falta el INPC del cierre del Año 1 |
| `FASE_FACTOR_INTERANUAL` | Error | No se puede calcular el factor interanual |
| `FASE_ANIOS_NO_CONSECUTIVOS` | Advertencia | El Año 1 y el Año 2 no son consecutivos |
| `FASE_A1_DESCUADRE` | Error | El ESF del Año 1 no cuadra en su moneda |
| `FASE_B1_DESCUADRE` | Error | El arranque del Año 2 no cuadra |
| `FASE_PPE_ARRANQUE` | Error | La PPE no cierra en el Año 2 |
| `FASE_PAT_ARRANQUE` | Error | El patrimonio no cierra en el Año 2 |
| `FASE_C1_DESCUADRE` | Error | Los comparativos no reproducen el modelo |
| `FASE_ARTICULACION` | Error | Un control de correlación no cierra |

---

## 10. Verificación con el caso demostración

Con la serie de demostración y los datos del bosquejo, el sistema debe mostrar:

| Concepto | Valor | Dónde |
|---|---:|---|
| Año 1 / Año 2 del flujo | 2019 / 2020 | Flujo · mapa |
| Factor interanual | 1,49652 | Flujo · mapa |
| Activo del Año 1 en moneda de cierre 2019 | 142.217,15 | Flujo › A1 |
| REME del Año 1 | −29.880,97 | Flujo › A3 |
| Arranque del Año 2 | 212.831,40 | Flujo › B1 |
| Activo del Año 2 reexpresado | 212.638,19 | Flujo › B2 y Ajuste y estados |
| REME del Año 2 | −34.340,02 | Flujo › B3 |
| Resultado del Año 2 reexpresado | −5.785,19 | Flujo › B3 y Correlación |

**Cómo comprobarlo usted mismo:**

1. Abra el flujo y recorra A1 a B3; compare las cifras.
2. Abra **Correlación horizontal** y revise que todos los controles estén en
   verde.
3. Compare la columna comparativa del Año 1 en C1 con la del ESF de Ajuste y
   estados: la diferencia debe ser de centavos.
4. Abra **Datos y auditoría → Lista de verificación** y confirme que no hay
   errores.
5. Ejecute la auditoría automática (ver sección 17).

---

## 11. Exportar, imprimir y respaldar

| Salida | Contenido | Cómo |
|---|---|---|
| **Libro XLSX del sistema** | 10 hojas: Resumen, Factores, ESF, ER, EFE, Patrimonio, REME, Plan, Alertas, Notas. El EFE y el Patrimonio muestran histórico y reexpresado de los dos ejercicios | Botón **Libro XLSX** de la cabecera |
| **Libro de fases XLSX** | 8 hojas: Resumen de fases, A1 ESF, A1 ERI, A1 REME, B1 Arranque, B2 Procesamiento, C1 Comparativos, Correlación | Botón **Descargar libro de fases** |
| **Libro de estados ajustados** | 8 hojas: Resumen ejecutivo, ESF, ER, **EFE histórico y reexpresado**, **EMP histórico y reexpresado**, cédula de PPE, cédula de patrimonio y parámetros/notas. Incluye el Año 1 en su moneda y en moneda de presentación, y el Año 2 | Botón **Ajustados XLSX** de la cabecera |
| **Informe y notas** | Documento completo con la matriz Global: portada, contenido, NISR 4410, estados resumidos por categorías, Nota 3 de corrección de errores, Nota 4 de respaldo con categorías 4.1 a 4.20, Nota 5 con los históricos y Nota 6 de anexos; VEN-NIF PYME, NIIF para las PYMES (versión 2015) y BA VEN-NIF vigentes. El ER muestra el Resultado Monetario del Ejercicio (REME) y la Nota 4.17 lo detalla; la Nota 4.17 incluye el **Cálculo del REME** por saldo patrimonial y por posición monetaria | **Imprimir / PDF** o **Word** desde Informe y notas |
| **Word (.docx)** | El informe completo en Word: portada, contenido, NISR 4410, estados, notas 1 a 6 y firmas; tablas editables | Botón **Word** de la cabecera o de la tarjeta del informe |
| **PDF** | Pantallas de estados en A4 horizontal; informe, notas y manual en carta vertical | **Imprimir / PDF** |
| **JSON** | Todo el trabajo, para respaldar o continuar en otro equipo | **Exportar JSON** / **Importar JSON** |
| **Cartera XLSX** | Resumen de todas las entidades y un estado por entidad | **Cartera y carga masiva → Exportar cartera** |

Los archivos llevan el aviso de autoría. El libro XLSX se genera en el propio
navegador (ZIP + XML), sin librerías ni internet.

El libro de estados ajustados se calcula con precisión ampliada para que los
subtotales, el REME y las comparaciones no arrastren diferencias de redondeo. La
pantalla conserva el criterio de centavos. El histórico 2022–2024 produce el libro
objetivo 2023–2024: el sistema compara las seis hojas del formato objetivo, los
valores, los textos y las fórmulas contra `pruebas/ajustados-2023-2024.xlsx`, y añade
las hojas de EFE y EMP históricos y reexpresados con sus cuadres; el ejemplo del libro
generado está en `salida/Estados_Financieros_Ajustados_Inflacion_2023_2024.xlsx`.
El EFE y el EMP de esos libros cubren 2023 y 2024. El EFE de 2022 no se presenta porque
la plantilla no trae saldos iniciales de 2021; con el ejercicio 2021 cargado se calcula.

---

## 12. Carga del INPC desde archivo

La aplicación no consulta el INPC en el BCV ni necesita un servicio local para cargarlo; la
única consulta de red es la tasa BCV USD/VES del servicio propio. En
**Índices INPC**, la tarjeta **Cargar el INPC desde archivo** tiene el botón
**Cargar archivo .xls/.xlsx**. Cargue el archivo que publica el BCV (por ejemplo,
`4_5_7.xls`, Base Diciembre 2007) o un `.xlsx` con la hoja del índice.

- **Formatos:** libro **`.xls` (BIFF8)** del BCV y `.xlsx` con la hoja de INPC. El
  lector propio extrae la serie mensual; no ejecuta macros ni envía el archivo.
- **Validación:** serie positiva y no decreciente, y tres anclas oficiales. Si no
  coincide, no la aplica.
- La app muestra fuente, fecha, meses y **cobertura de la entidad**.
- Para pegar la serie a mano se conserva **Importar serie manual** (una línea por
  mes, `AAAA-MM;valor`). La carga manual no valida las anclas; para ese control use
  el archivo.
- **Plantilla histórica sin INPC:** si el archivo de recolección no trae la hoja de
  INPC, la importación conserva la serie oficial ya cargada en la entidad activa.
  La serie simulada de demostración no se hereda. Si no hay serie oficial, cárguela
  con el botón antes de ajustar.
- La **API local del BCV fue retirada**: no hay que iniciar un servicio ni abrir la
  aplicación desde un puerto. El único acceso al INPC es el archivo que el usuario
  carga.

---

## 13. Cartera de entidades

Puede llevar varias empresas en el mismo equipo, una por RIF. La cabecera permite
cambiar de entidad cuando hay más de una. Cada entidad conserva su plan de
cuentas, sus fichas, su serie de índices y sus estados. La cartera se exporta a un
libro con el resumen y un estado por entidad.

La **carga masiva** acepta un archivo por entidad con el **formato de recolección** o
una matriz con una columna `rif` para crear varias entidades de una vez. El formato
de recolección tiene las hojas `Estado_Situacion_Financiera`, `Estado_Resultados`,
`Cedula_Activo_Fijo`, `Relacion_Patrimonio` y, opcionalmente, `INPC Base Diciembre
2007`; la hoja `Entidad` es opcional. Si no trae INPC, la importación conserva la
serie oficial ya cargada en la entidad activa y no hereda la serie de demostración.
Los años se leen de la cabecera del estado de situación
financiera. Cada cuenta del ESF lleva su clasificación monetaria o no monetaria; el
estado de resultados puede traer el rol en la columna `Rol` y, si no la trae, se
infiere por las secciones y los nombres. La plantilla descargable usa los ejercicios
de la entidad activa.

La cédula de activo fijo aporta fecha de origen, costo, depreciación del año y
depreciación acumulada; la relación de patrimonio aporta los movimientos por fecha
de origen y los resultados retenidos anteriores al primer ejercicio modelado. El
libro de ejemplo del formato 2022–2024 está en
`pruebas/formato-recoleccion-2022-2024.xlsx`. El sistema analiza y valida antes de
crear nada; si ya existe una entidad con el mismo RIF, pregunta antes de reemplazarla.
También se siguen leyendo los libros de la plantilla anterior (`Entidad`, `Cuentas`,
`PPE`, `Patrimonio`, `Índices`).

El formato de recolección se lee con estas reglas de reconciliación:

- **Fechas de PPE.** Si un activo aparece en varios bloques con fechas distintas, se usa
  la más frecuente; en empate, la primera aparición. En el histórico 2022–2024 quedan
  Local Mérida 2021-05-01, Parcela 25-25 2021-05-01 y Laptop Dell 2023-02-01.
- **Inventario inicial.** Es la cuenta derivada `INV_INICIAL`. Desde el segundo ejercicio
  modelado toma el inventario final del ejercicio anterior y lo reexpresa con su INPC
  promedio; el primer ejercicio modelado usa su propio promedio. El inventario final es
  `INV_FINAL` y coincide con el saldo del ESF.
- **Reserva legal de apertura.** La reserva legal anterior al primer ejercicio modelado
  se separa de los resultados acumulados de apertura y se incluye en el capital de
  trabajo del primer REME. Así la ecuación ajustada de 2022 queda en cero y los
  ejercicios 2023 y 2024 reproducen el libro objetivo. Si el ESF declarado reparte
  Reserva Legal y Resultados Acumulados distinto de la Relación de Patrimonio pero la
  suma del patrimonio coincide, el sistema usa la composición del detalle y lo informa
  como **reclasificación informativa** (`RECLASIFICACION_PATRIMONIO`). El ejemplo de
  trabajo está en `pruebas/historicos-2022-2024.xlsx` y el libro objetivo en
  `pruebas/ajustados-2023-2024.xlsx`.

---

## 14. Preguntas frecuentes

**El flujo dice que falta el índice de cierre del Año 1.**
Cargue el INPC del mes de diciembre del Año 1 en **Índices INPC** o use el
formulario **Índices de cierre** del mapa de fases.

**Aparece una diferencia de 0,01 o 0,02.**
Es redondeo a centavos en un cálculo en dos pasos. Mientras esté por debajo de
0,09 por línea (la tolerancia se amplía con el factor) y por total, el sistema lo
informa como redondeo, no como error.

**El REME es negativo.**
Significa pérdida por posición monetaria: los activos monetarios superan a los
pasivos monetarios. Revise A3/B3 para ver la PMN y la estimación de control.

**Cambié un saldo y no veo el cambio.**
El sistema recalcula al confirmar el campo (Enter o salir del campo) o al pulsar
el botón del formulario. Si escribió en el plan de cuentas, vuelva al flujo: el
estado se recalcula al entrar.

**La PPE no cierra después de una baja.**
Verifique la fecha de baja y la depreciación del año. Si la baja generó un cobro,
regístrelo en el resultado y en el flujo; el sistema puede señalar el descuadre
del EFE mientras falte ese importe.

**No puedo emitir los estados.**
Hay errores en **Alertas**. Corrija primero los de nivel rojo; las advertencias
ámbar deben revisarse y, si corresponden, documentarse en las notas.

**¿Puedo trabajar con más de dos ejercicios?**
Sí. El flujo usa los dos últimos; los anteriores se arrastran en los acumulados y
las fichas. Si los dos últimos no son consecutivos, el sistema lo advierte.

**El flujo marca descuadre en el Año 1 y solo cargué dos ejercicios.**
Los resultados acumulados se calculan desde los ejercicios modelados. Si el Año 1
no es el primero de la entidad, cargue los ejercicios anteriores o una cuenta de
resultados acumulados de apertura. El sistema emite `FASE_A1_DESCUADRE` mientras
falte esa historia; no es un error del flujo.

**¿Funciona sin internet?**
Sí. Todo el sistema es local; el INPC se carga desde el archivo que descargue del BCV. La
tasa BCV USD/VES se consulta cuando hay red y se conserva la última conocida; el administrador
también puede cargarla manualmente en **Licencias**.

**¿Dónde está la guía completa?**
En este archivo y en la pestaña **Manual de uso** dentro de la aplicación.

---

## 15. Glosario

| Término | Significado |
|---|---|
| **A1, A2, A3** | Pasos de la Fase 1: ESF, ERI y REME del Año 1. |
| **B1, B2, B3** | Pasos de la Fase 2: arranque, procesamiento y REME del Año 2. |
| **C1** | Generación de comparativos del Año 1 en moneda del Año 2. |
| **ESF** | Estado de situación financiera. |
| **ERI** | Estado del resultado integral. |
| **EMP** | Estado de movimientos del patrimonio. |
| **EFE** | Estado de flujo de efectivo. |
| **INPC** | Índice nacional de precios al consumidor; es el índice general de precios que se usa para reexpresar. |
| **Factor interanual** | INPC del cierre de presentación ÷ INPC del cierre comparativo. |
| **Cierre / origen** | Factor que lleva una partida no monetaria desde la fecha en que nació hasta el cierre. |
| **Cierre / promedio** | Factor que lleva los resultados devengados en el período usando el índice promedio del ejercicio. |
| **Estrato** | Capa de valor con una fecha de origen propia: una compra de PPE, un aporte, una cuenta con origen. |
| **PMN** | Posición monetaria neta: activo monetario menos pasivo monetario. |
| **REME** | Resultado por posición monetaria neta: efecto de la inflación sobre la PMN. |
| **Correlación horizontal** | Lectura comparativa de los cuatro estados en la misma unidad de medida. |

---

## 16. Límites y criterio profesional

1. **Serie de demostración.** La serie incluida es simulada para que el caso sea
   legible. Reemplácela por el INPC oficial antes de usar el sistema con estados
   reales.
2. **Promedio anual.** Cuando no hay fecha individual, ingresos, costos y gastos
   se reexpresan con el índice promedio del ejercicio; es una aproximación
   admitida por la Sección 31.
3. **REME por saldo.** El aplicado garantiza la ecuación; la estimación monetaria
   se informa como control y su diferencia se revela.
4. **Impuesto sobre la renta.** El gasto se reexpresa como resultado del período;
   la deuda fiscal es monetaria. No calcula impuesto diferido ni consolidación.
5. **Una entidad por RIF.** La cartera no consolida ni convierte moneda
   extranjera.
6. **Bajas de PPE.** La baja saca el activo del saldo; el cobro y el resultado de
   la venta deben registrarse en el ERI y en el EFE.
7. **Primer ejercicio.** El flujo de efectivo se arma con los cambios entre
   cierres y método indirecto. Si el primer ejercicio modelado no es el de inicio
   de operaciones y hay patrimonio de apertura, pero la plantilla no trae el
   balance inicial completo, el EFE de ese primer ejercicio no se presenta: el
   sistema emite la nota informativa `EFE_SIN_APERTURA` y presenta el flujo desde
   el segundo ejercicio. Con el ejercicio anterior cargado, el primer flujo también
   se calcula. Solo se emite `EFE_DESCUADRE` cuando el flujo de un ejercicio
   presentable no cuadra.
8. **Juicio del contador.** Las alertas señalan inconsistencias; la decisión de
   corregir, revelar o aceptar corresponde al profesional que firma.

---

## 17. Auditoría y mantenimiento

### 17.1 Ejecutar la auditoría

```powershell
cd C:\Users\aleja\Desktop\REA\reme
& 'C:\Users\aleja\.dsh\runtimes\node-24.22.3\node.exe' construir.mjs
& 'C:\Users\aleja\.dsh\runtimes\node-24.22.3\node.exe' auditoria/auditar-reme.mjs
& 'C:\Users\aleja\.dsh\runtimes\node-24.22.3\node.exe' auditoria/auditar-landing.mjs
```

La auditoría comprueba, entre otras cosas:

- la estructura del archivo único y la ausencia de dependencias externas;
- el arranque del script en un contexto aislado;
- las cifras del caso demostración y la ecuación patrimonial;
- las fases A1, A2, A3, B1, B2, B3, C1 y la correlación;
- los formularios de índices, saldos, altas, bajas, patrimonio y estratos;
- el libro XLSX de fases (ZIP, CRC, hojas y cifras);
- el histórico 2022–2024 → libro ajustado 2023–2024 (ocho hojas: seis del objetivo con
  289 valores y 165 fórmulas comparadas, más EFE y EMP históricos y reexpresados; ecuación
  de 2022 y cuadres de efectivo y patrimonio);
- el manual integrado y este archivo;
- las alertas de fase y la vista con datos incompletos.

### 17.2 Regenerar el archivo único

El producto `reme.html` se genera desde `fuente/` con
`construir.mjs`. **No se edita a mano.** Después de cualquier cambio en las
fuentes, ejecute `construir.mjs` y la auditoría.

### 17.3 Archivos

```text
reme/
├─ index.html                     ← landing estática con contacto y WhatsApp
├─ reme.html                      ← producto de un solo archivo
├─ abrir-reme.cmd                 ← abrir la aplicación
├─ construir.mjs                  ← generador del archivo único
├─ MANUAL.md                      ← este manual
├─ herramientas/                  ← capturas, revisión visual, PDF de ejemplo y prueba de importación
├─ fuente/
│  ├─ 01-estilos.css
│  ├─ 02a-motor.js  02b-motor.js  ← cálculo, REME, alertas, notas
│  ├─ 03-datos.js                 ← caso demostración
│  ├─ 04a-vistas.js 04b-vistas.js ← pantallas base
│  ├─ 05-exportar.js              ← XLSX propio
│  ├─ 06-app.js                   ← estado, eventos, acciones
│  ├─ 07-xlsx.js                  ← lector XLSX/CSV
│  ├─ 07b-xls.js                  ← lector BIFF8 (.xls) para el INPC del BCV
│  ├─ 08-carga.js                 ← lectura, importación y validación
│  ├─ 08b-formato-financiero.js   ← formato de recolección: parser y plantilla
│  ├─ 09-cartera.js               ← cartera, resumen y exportación
│  ├─ 10-bcv.js                   ← carga del INPC desde archivo y validación de anclas
│  ├─ 11-informe.js               ← informe completo (NISR 4410 y notas)
│  ├─ 12-fases.js                 ← motor del flujo de tres fases
│  ├─ 12b-vistas-flujo.js         ← mapa, pasos y formularios
│  ├─ 12c-tablas-flujo.js         ← tablas de estados y correlación
│  ├─ 12d-exportar-fases.js       ← libro XLSX de fases
│  ├─ 12e-exportar-ajustado.js    ← libro de estados ajustados (8 hojas: ESF, ER, EFE y EMP)
│  ├─ 13-manual.js                ← manual integrado
│  └─ plantilla.html
├─ auditoria/auditar-reme.mjs     ← pruebas automáticas del sistema
├─ auditoria/auditar-landing.mjs  ← pruebas de la landing
├─ salida/                        ← XLSX y PDF de ejemplo
└─ capturas/                      ← verificación visual
```

---

## 18. Referencias públicas

Estas referencias se consultaron para contrastar la metodología. El sistema es
código propio y no reproduce textos, diseño ni implementación de terceros.

- **IFRS Foundation.** NIIF para las PYMES, Sección 31 «Hiperinflación».
  <https://www.ifrs.org/content/dam/ifrs/publications/html-standards/english/2025/issued/html-ifrs-for-smes.html>
- **FACPCE.** Guía de aplicación de las normas contables sobre ajuste por
  inflación (RT 6 y NIC 29), primera y tercera parte.
  <https://www.cpba.com.ar/images/Noticias/Consejo/2021/Guia_FACPCE_sobre_AxI-Parte_1-con_las_Modificacionas_N1_y_N2_incluidas_Adaptada_a_CPCEPBA.pdf>
  <https://consejo.org.ar/storage/attachments/Tercera%20Parte.pdf-x5myrsO1AH.pdf>
- **NIC 29.** Información financiera en economías hiperinflacionarias: partidas
  monetarias y no monetarias, resultados y REME.
- **NISR 4410.** Encargos de compilación de estados financieros: estructura del
  informe de preparación del contador.
- Artículo académico sobre la posición monetaria neta y el REME (Redalyc).
  <https://www.redalyc.org/pdf/290/29042408005.pdf>

---

© 2026 Alejandro Carnevali. Todos los derechos reservados.
