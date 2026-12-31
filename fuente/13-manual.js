/* ================================================================ MANUAL
   Manual de uso integrado. Explica el flujo de tres fases, los formularios,
   la lectura de los resultados y los controles antes de firmar.
   ========================================================================== */

function vistaManual(estado, m){
  const f = m.fases || calcularFases(m);
  const e = (estado && estado.empresa) ? estado.empresa : {};
  const nombre = e.nombre || 'su entidad';
  const moneda = e.moneda || 'Bs.';
  const a1 = f.a1 || '—';
  const a2 = f.a2 || '—';
  const factor = factorTxt(f.factorInteranual);
  let h = '<div class="manual"><div class="documento">';
  h += '<h2 class="doc-titulo">MANUAL DE USO</h2>';
  h += '<div class="manual-sub">REME · Ajuste por Inflación · Sección 31 NIIF para las PYMES<br>Flujo de tres fases, formularios y verificación de resultados</div>';
  h += '<div class="doc-linea"></div>';
  h += '<p class="doc-fecha">Versión ' + VERSION + ' · ' + escapar(nombre) + ' · ' + (f.cierre2 ? 'Cierre ' + fechaLarga(f.cierre2) : 'Sin período definido') + '</p>';

  h += '<div class="manual-toc">';
  const toc = [
    ['1','Qué es y qué no hace'],
    ['2','Requisitos y puesta en marcha'],
    ['3','La arquitectura de tres fases'],
    ['4','Preparación: entidad, período e índices'],
    ['5','Fase 1 · Año 1 en su moneda de cierre'],
    ['6','Fase 2 · Año 2 y arranque de saldos'],
    ['7','Fase 3 · Comparativos y correlación horizontal'],
    ['8','Formularios de trabajo'],
    ['9','Cómo leer los resultados'],
    ['10','Verificación de cifras del caso demostración'],
    ['11','Exportar, imprimir y respaldar'],
    ['12','Carga del INPC desde archivo'],
    ['13','Cartera de entidades'],
    ['14','Preguntas frecuentes'],
    ['15','Glosario'],
    ['16','Límites y criterio profesional']
  ];
  toc.forEach(function(t){
    h += '<div><b>' + t[0] + '.</b> ' + escapar(t[1]) + '</div>';
  });
  h += '</div>';

  h += '<div class="nota oro"><b>Antes de empezar.</b> Este manual describe el sistema tal como está construido. ' +
    'El flujo toma los <b>dos últimos ejercicios</b> del modelo: el penúltimo es el <b>Año 1</b> (comparativo) y el último es el <b>Año 2</b> (presentación). ' +
    'Los ejercicios anteriores al Año 1 se arrastran en los saldos acumulados y en las fichas, pero no se muestran como columnas del flujo. ' +
    'Si el Año 1 no es el primero de la entidad, cargue también los ejercicios anteriores o una cuenta de resultados acumulados de apertura: ' +
    'los resultados acumulados se explican desde los ejercicios modelados.</div>';

  /* 1 */
  h += '<h3>1. Qué es y qué no hace</h3>';
  h += '<p><b>REME</b> reexpresa estados financieros en la unidad de medida corriente a la fecha de presentación, ' +
    'de acuerdo con la <b>Sección 31 «Hiperinflación»</b> de la NIIF para las PYMES. Calcula los factores a partir del índice general ' +
    'de precios (INPC), separa partidas monetarias y no monetarias, reexpresa resultados y patrimonio desde sus fechas de origen, ' +
    'determina el <b>resultado por posición monetaria neta (REME)</b> y emite los cuatro estados con sus comparativos, notas y alertas.</p>';
  h += '<p><b>No sustituye el juicio del contador público.</b> Es una herramienta de cálculo y documentación: las alertas señalan ' +
    'inconsistencias que deben corregirse en los registros históricos antes de firmar. No calcula impuesto diferido, no consolida ' +
    'grupos económicos, no convierte moneda extranjera y no reemplaza los libros fiscales ni las declaraciones.</p>';
  h += '<p>El producto es <b>un solo archivo</b> que se abre con doble clic. No necesita instalación ni servidor y funciona sin conexión. ' +
    'Cuando hay red consulta la tasa BCV en el servicio propio y conserva la última conocida. ' +
    'El trabajo se guarda en el navegador y se respalda con un archivo JSON. El INPC se carga desde el archivo .xls/.xlsx que descargue del BCV.</p>';

  /* 2 */
  h += '<h3>2. Requisitos y puesta en marcha</h3>';
  h += '<ul>' +
    '<li>Un navegador actual (Chrome, Edge, Firefox o Safari). JavaScript habilitado.</li>' +
    '<li>El archivo <span class="mono">reme.html</span> o el acceso directo <span class="mono">abrir-reme.cmd</span>.</li>' +
    '<li>Opcional: Node 24 para ejecutar la auditoría del proyecto.</li>' +
    '<li>Opcional: una copia del archivo <span class="mono">MANUAL.md</span> para imprimir o compartir la guía completa.</li>' +
    '</ul>';
  h += '<p>La primera vez que abre el archivo, cree la <b>cuenta administradora</b>. El perfil <b>master</b> no se hereda: se activa con ' +
    'una credencial firmada por el autor. Cada cuenta nueva arranca con una <b>cartera limpia</b>: una entidad en blanco, sin empresas, ' +
    'licencias, credencial maestra ni pedidos de otras cuentas. La cuenta administradora original conserva su cartera. ' +
    'Para ver el ejemplo use <b>Restaurar caso demostración</b> (Comercializadora Andina, 2017–2020); para trabajar con datos reales use ' +
    '<b>Cartera y carga masiva → Empezar en blanco</b> o <b>Nueva entidad</b>.</p>';
  h += '<div class="nota"><b>Dónde quedan los datos.</b> En el <span class="mono">localStorage</span> del navegador donde abre el archivo. ' +
    'Si borra los datos del sitio, cambia de navegador o de equipo, el trabajo no viaja solo: use <b>Exportar JSON</b> y luego <b>Importar JSON</b>. ' +
    'El respaldo JSON es la copia de seguridad recomendada antes de cualquier cambio grande.</div>';
  h += '<h4>Acceso local y usuarios</h4>' +
    '<p>El acceso se administra en <b>Acceso y usuarios</b>. El primer usuario es <b>administrador</b> y crea los demás usuarios con un rol: ' +
    '<b>Administrador</b> (gestiona usuarios, datos y exportaciones), <b>Contador</b> (edita, reexpresa y exporta) o ' +
    '<b>Consulta</b> (solo lectura y exportación). El <b>master</b> se activa con una credencial firmada por Alejandro Carnevali; no se hereda ' +
    'del primer usuario. La cuenta master no paga licencias y su sesión se conserva abierta en el equipo.</p>' +
    '<p>En la pantalla de ingreso, <b>Crear cuenta</b> permite que un visitante se registre con nombre, apellidos, correo y contraseña. ' +
    'El alta pública crea un perfil <b>Contador</b>; no administra usuarios ni puede convertirse en master.</p>' +
    '<p>Las contraseñas se guardan con PBKDF2-HMAC-SHA256 y sal aleatoria, nunca en texto plano. La sesión normal vence a las 12 horas o al ' +
    'cerrar el navegador. Tras 5 intentos fallidos la cuenta se bloquea 5 minutos. Los usuarios, la sesión y los datos viven solo en este ' +
    'navegador: el acceso protege la interfaz local, no sustituye un servidor de autenticación ni cifra el almacenamiento del equipo.</p>' +
    '<h4>Licencias y pago</h4>' +
    '<p>Cada <b>entidad/RIF</b> y <b>ejercicio de presentación</b> requiere una licencia de <b>USD 40</b>, o una ' +
    '<b>pack de USD 90 por 3 ejercicios consecutivos</b> del mismo RIF. El cliente elige el año de inicio que necesite: el pack cubre ' +
    'tres ejercicios consecutivos desde ese año (por ejemplo 2022–2024), no está limitado al ejercicio de presentación. También hay una ' +
    '<b>prueba gratuita 1 ejercicio económico comparativo</b> para todos los usuarios, una sola vez por usuario y RIF, que cubre un ejercicio y su comparativo. ' +
    'La licencia incluye el RIF y los años exactos; no sirve para otro RIF ni para presentar un ejercicio fuera del bloque. Cada año incluye su comparativo inmediato. ' +
    'Sin licencia se pueden descargar la plantilla, cargarla y <b>ver</b> el ajuste, los estados y las notas; quedan ' +
    'bloqueadas la impresión y las descargas del resultado. El pago en línea pide RIF, plan, método, banco emisor, últimos 6 dígitos de la ' +
    'referencia y fecha; la orden queda en verificación y se consulta cada 10 segundos. El master recibe la alerta de Telegram y aprueba o ' +
    'rechaza desde <b>/master/licencias</b>; al aprobar, la licencia se activa sin recargar. La <b>prueba gratuita</b> de 1 año se activa ' +
    'de inmediato, sin pago ni aprobación. La tasa BCV USD/VES y el monto en Bs. quedan ' +
    'congelados en la orden. El código manual firmado (ECDSA P-256) sigue disponible en el acordeón de soporte. La tasa BCV se consulta al ' +
    'abrir el sistema en el servicio de REME, se guarda para usar sin conexión y el administrador puede cargar una tasa manual de respaldo. ' +
    'Es una protección offline: impide falsificar licencias sin la clave privada, pero un usuario técnico que modifique el HTML podría alterar ' +
    'la comprobación.</p>';

  /* 3 */
  h += '<h3>3. La arquitectura de tres fases</h3>';
  h += '<p>El flujo separa el trabajo en tres fases para que cada ejercicio se prepare en su propia moneda de cierre y los comparativos ' +
    'se generen después, con un único factor. La pantalla <b>Flujo de reexpresión</b> muestra el mapa completo y el estado de cada paso.</p>';
  h += '<table class="tbl"><thead><tr><th>Fase</th><th>Paso</th><th>Qué hace</th><th>Dónde se trabaja</th></tr></thead><tbody>' +
    '<tr><td><b>Fase 1</b><br>Año ' + a1 + '</td><td><b>A1</b></td><td>Reexpresa el estado de situación financiera del Año 1: partidas monetarias y no monetarias, estratos, deterioro y ecuación patrimonial.</td><td>Flujo › A1</td></tr>' +
    '<tr><td></td><td><b>A2</b></td><td>Reexpresa el estado del resultado integral del Año 1. Ingresos, costos y gastos por el índice promedio; depreciación por el origen de cada activo.</td><td>Flujo › A2</td></tr>' +
    '<tr><td></td><td><b>A3</b></td><td>Calcula la posición monetaria neta, la estimación monetaria y el REME que garantiza la ecuación.</td><td>Flujo › A3</td></tr>' +
    '<tr><td><b>Fase 2</b><br>Año ' + a2 + '</td><td><b>B1</b></td><td>Arranca los saldos del Año 2 multiplicando el ESF del Año 1 por el factor interanual.</td><td>Flujo › B1</td></tr>' +
    '<tr><td></td><td><b>B2</b></td><td>Procesa el Año 2: nuevos estratos, altas, bajas, depreciación reexpresada, movimientos de patrimonio y saldos.</td><td>Flujo › B2</td></tr>' +
    '<tr><td></td><td><b>B3</b></td><td>Calcula y cuadra el REME del Año 2.</td><td>Flujo › B3</td></tr>' +
    '<tr><td><b>Fase 3</b><br>Comparativos</td><td><b>C1</b></td><td>Toma los reportes del Año 1 de la Fase 1 y multiplica <b>todas</b> las líneas por el factor interanual.</td><td>Flujo › C1</td></tr>' +
    '<tr><td></td><td><b>C</b></td><td>Correlación horizontal: ESF, ERI, EMP y EFE comparativos, con los controles de articulación.</td><td>Flujo › Correlación</td></tr>' +
    '</tbody></table>';
  h += '<p><b>Factor interanual.</b> Es la relación entre los dos cierres:</p>' +
    '<div class="formula-flujo">Factor Interanual = <span class="frac"><span>INPC cierre Año ' + a2 + '</span><span>INPC cierre Año ' + a1 + '</span></span>' +
    ' = ' + fmt(f.indice2, 4) + ' ÷ ' + fmt(f.indice1, 4) + ' = <b>' + factor + '</b></div>';
  h += '<p>La Fase 1 usa los factores propios del Año 1 (cierre/origen y cierre/promedio del Año 1). La Fase 2 arranca con ese ESF multiplicado ' +
    'por el factor interanual. La Fase 3 aplica el mismo factor a <b>todas</b> las líneas del Año 1, sin recalcular partidas. ' +
    'El sistema comprueba que los tres caminos coincidan: la diferencia debe quedar en centavos por redondeo.</p>';

  /* 4 */
  h += '<h3>4. Preparación: entidad, período e índices</h3>';
  h += '<p>Antes de entrar al flujo, complete la base:</p>';
  h += '<ol>' +
    '<li><b>Entidad y período:</b> razón social, RIF, domicilio, moneda, fecha de presentación y ejercicios. El último ejercicio es el de presentación (Año 2); el anterior es el comparativo (Año 1).</li>' +
    '<li><b>Índices INPC:</b> serie mensual. El sistema exige el índice de la fecha de presentación y, al menos, un mes de cada ejercicio. Para el flujo se necesitan además los dos cierres.</li>' +
    '<li><b>Plan de cuentas:</b> clasifique cada partida como monetaria o no monetaria y elija el método (sin ajuste, cierre/origen o cierre/promedio). Los saldos históricos se cargan por año.</li>' +
    '<li><b>Fichas:</b> un registro por activo de propiedad, planta y equipo con fecha, costo, vida y depreciación de cada año; un registro por movimiento de patrimonio con fecha y monto; la <b>ficha calculada del Resultado Monetario del Ejercicio (REME)</b> con el resultado antes de REME, el REME, el resultado neto, la posición monetaria y la estimación; y su <b>ficha de cálculo</b> con el saldo patrimonial (activo, pasivo, patrimonio explicado) y la posición monetaria (activos y pasivos monetarios, PMN, factores y estimación).</li>' +
    '</ol>';
  h += '<p>Las cuentas <b>derivadas</b> (PPE, patrimonio, resultados acumulados, inventario final y depreciación) no llevan saldo propio: ' +
    'se calculan desde las fichas o desde el ESF. Si declara un saldo distinto, el sistema emite un control y usa el detalle.</p>';
  h += '<div class="nota"><b>Atajo del flujo.</b> En <b>A1</b> y <b>B2</b> hay formularios de captura rápida de saldos. ' +
    'En <b>A1</b> también puede abrir el plan de cuentas y las fichas; en <b>B2</b> están los formularios de altas, bajas, patrimonio y estratos.</div>';

  /* 5 */
  h += '<h3>5. Fase 1 · Año 1 en su moneda de cierre</h3>';
  h += '<h4>A1 · Estado de situación financiera</h4>';
  h += '<p>Toma los saldos históricos del Año 1 y los reexpresa a la moneda de cierre del Año 1. Las partidas monetarias quedan a su valor ' +
    'histórico porque ya están en moneda corriente; las no monetarias se ajustan por origen o por promedio. Las cuentas derivadas se toman ' +
    'de las fichas. El resultado es un ESF que cuadra en esa moneda.</p>';
  h += '<p>En la pantalla verá tres columnas por cuenta: histórico, factor y reexpresado. Los totales de activo, pasivo y patrimonio, ' +
    'y la ecuación patrimonial, se muestran al pie. Use <b>Captura rápida de saldos</b> para cargar o corregir un saldo del Año 1 sin salir del flujo.</p>';
  h += '<h4>A2 · Estado del resultado integral</h4>';
  h += '<p>Ingresos, costos y gastos distintos de la depreciación se reexpresan con el índice promedio del ejercicio. ' +
    'La depreciación usa el factor de origen de cada activo, de modo que la acumulación reexpresada siga cuadrando activo por activo. ' +
    'El resultado incluye el REME del Año 1 y se presenta después de la reserva legal.</p>';
  h += '<h4>A3 · REME del Año 1</h4>';
  h += '<p>La <b>posición monetaria neta (PMN)</b> es activo monetario menos pasivo monetario. Con activos monetarios netos, la inflación ' +
    'genera una <b>pérdida</b> y el REME se resta; con pasivos monetarios netos, genera una <b>ganancia</b> y se suma.</p>';
  h += '<ul>' +
    '<li><b>REME por saldo:</b> diferencia entre activo menos pasivo reexpresados y el patrimonio explicado por capital, reservas y resultados. Es el que garantiza la ecuación y se aplica al resultado.</li>' +
    '<li><b>Estimación monetaria:</b> cálculo independiente con la PMN inicial y el movimiento del período. Se muestra como control; su diferencia se revela en las notas.</li>' +
    '</ul>';
  h += '<p>El formulario <b>Método del REME</b> permite cambiar entre saldo patrimonial (recomendado) y posición monetaria (estimación). ' +
    'Si elige el método monetario, el sistema advertirá el descuadre del ESF: úselo solo para análisis, no para emitir.</p>';

  /* 6 */
  h += '<h3>6. Fase 2 · Año 2 y arranque de saldos</h3>';
  h += '<h4>B1 · Arranque de saldos iniciales</h4>';
  h += '<p>Toma el ESF del Año 1 ya reexpresado en su moneda de cierre y multiplica cada línea por el factor interanual. ' +
    'Ese es el saldo con el que abre el Año 2. El sistema compara el arranque con la columna comparativa del modelo y muestra la diferencia ' +
    'por línea; debe quedar dentro del redondeo a centavos.</p>';
  h += '<h4>B2 · Procesamiento del Año 2</h4>';
  h += '<p>Es la fase de trabajo del ejercicio de presentación. Aquí se registran:</p>';
  h += '<ul>' +
    '<li><b>Nuevos estratos:</b> altas de propiedad, planta y equipo, movimientos de patrimonio y cuentas no monetarias con fecha de origen en el Año 2. También se listan las capas que usan índice promedio.</li>' +
    '<li><b>Bajas:</b> un activo dado de baja sale del saldo al cierre del año; su depreciación del año se reconoce en el resultado. Si la venta o el retiro genera un cobro, regístrelo en el ERI y en el flujo de efectivo.</li>' +
    '<li><b>Depreciación reexpresada:</b> se calcula con el factor de origen de cada activo, no con el promedio.</li>' +
    '<li><b>Saldos del Año 2:</b> captura rápida por cuenta, incluida la fecha de origen cuando corresponda.</li>' +
    '</ul>';
  h += '<p>La pantalla muestra dos roll-forward: <b>PPE</b> (apertura + altas − bajas − depreciación = cierre) y <b>patrimonio</b> ' +
    '(saldo inicial + aportes + otras variaciones + resultado = saldo final). Si alguno no cierra, aparece una alerta de fase y el paso queda en rojo.</p>';
  h += '<h4>B3 · REME del Año 2</h4>';
  h += '<p>Mismo cálculo que A3, aplicado al ejercicio de presentación. El REME se reconoce en el resultado y el ESF del Año 2 debe cuadrar.</p>';

  /* 7 */
  h += '<h3>7. Fase 3 · Comparativos y correlación horizontal</h3>';
  h += '<p><b>C1</b> no reexpresa de nuevo: toma el reporte del Año 1 de la Fase 1 y multiplica todas las líneas por el factor interanual. ' +
    'Ese es el Año 1 en moneda de cierre del Año 2. Después el sistema compara la columna resultante con la reexpresión directa del modelo ' +
    'y muestra la diferencia máxima por línea y por total.</p>';
  h += '<p>La <b>correlación horizontal</b> presenta los cuatro estados con dos columnas (Año 1 comparativo y Año 2) y su variación absoluta y porcentual. ' +
    'Además verifica la articulación:</p>';
  h += '<ul>' +
    '<li>El ESF del Año 2 cuadra y el ESF comparativo del Año 1 también.</li>' +
    '<li>El arranque B1 coincide con los comparativos C1.</li>' +
    '<li>El patrimonio del Año 2 cierra contra el ESF y abre en el saldo comparativo del Año 1.</li>' +
    '<li>El flujo de efectivo abre con el efectivo comparativo y cierra con el efectivo del ESF.</li>' +
    '<li>El resultado del Año 2 es el movimiento del patrimonio; la reserva coincide con su ficha; el REME aplicado es el del modelo.</li>' +
    '<li>El factor interanual es exactamente INPC cierre Año 2 ÷ INPC cierre Año 1.</li>' +
    '</ul>';
  h += '<p>Si algún control falla, el paso <b>Correlación horizontal</b> queda en rojo y se emite la alerta <span class="mono">FASE_ARTICULACION</span> ' +
    'con el nombre del control que no cierra.</p>';

  /* 8 */
  h += '<h3>8. Formularios de trabajo</h3>';
  h += '<p>Todos los formularios validan antes de guardar y dejan el aviso en pantalla. Los del flujo están en las pantallas A1, B2 y en el mapa de fases.</p>';
  h += '<table class="tbl"><thead><tr><th>Formulario</th><th>Campos</th><th>Qué hace</th><th>Dónde</th></tr></thead><tbody>' +
    '<tr><td><b>Índices de cierre</b></td><td>INPC cierre Año 1, INPC cierre Año 2</td><td>Actualiza la serie en los dos meses de cierre y recalcula el factor interanual.</td><td>Flujo · mapa; A1; B1; C1</td></tr>' +
    '<tr><td><b>Captura rápida de saldos</b></td><td>Cuenta, saldo histórico, origen (AAAA-MM)</td><td>Guarda el saldo de la cuenta en el año del formulario. El origen solo aplica a cuentas no monetarias con método cierre/origen.</td><td>A1 (Año 1) y B2 (Año 2)</td></tr>' +
    '<tr><td><b>Alta de PPE</b></td><td>Nombre, fecha, categoría, costo, vida, depreciación del año (opcional)</td><td>Agrega el activo a las fichas. Si la depreciación se deja vacía, sugiere costo ÷ vida por los meses del año.</td><td>B2</td></tr>' +
    '<tr><td><b>Baja de PPE</b></td><td>Activo, fecha de baja</td><td>Registra o retira la baja. El activo sale del saldo al cierre del año y su depreciación del año se mantiene en el resultado.</td><td>B2</td></tr>' +
    '<tr><td><b>Movimiento de patrimonio</b></td><td>Tipo, concepto, fecha, monto</td><td>Agrega el movimiento a las fichas. Se reexpresa desde su fecha y se acumula por tipo.</td><td>B2</td></tr>' +
    '<tr><td><b>Nuevo estrato no monetario</b></td><td>Cuenta, fecha de origen</td><td>Asigna origen y método cierre/origen a una cuenta no monetaria del Año 2.</td><td>B2</td></tr>' +
    '<tr><td><b>Método del REME</b></td><td>Saldo patrimonial o posición monetaria</td><td>Cambia el método de cálculo del REME en todo el modelo.</td><td>A3 y B3</td></tr>' +
    '<tr><td><b>Entidad y período</b></td><td>Datos, cierre, ejercicios, parámetros, contador</td><td>Define la base del modelo y la firma del informe.</td><td>Entidad y período</td></tr>' +
    '<tr><td><b>Plan de cuentas</b></td><td>Código, nombre, clasificación, naturaleza, método, origen, saldos</td><td>Clasifica y carga los saldos de todos los años.</td><td>Plan de cuentas</td></tr>' +
    '<tr><td><b>Fichas</b></td><td>Activos, movimientos de patrimonio, ficha calculada del REME y ficha de cálculo</td><td>Documenta las fechas de origen y las depreciaciones; la ficha REME muestra el resultado antes de REME, el REME, el resultado neto, la PMN y la estimación; la ficha de cálculo detalla el saldo patrimonial y la posición monetaria.</td><td>Fichas</td></tr>' +
    '<tr><td><b>Carga masiva</b></td><td>Formato de recolección XLSX o matriz por RIF</td><td>Lee, valida y crea entidades; no guarda nada hasta confirmar.</td><td>Cartera y carga masiva</td></tr>' +
    '</tbody></table>';

  /* 9 */
  h += '<h3>9. Cómo leer los resultados</h3>';
  h += '<p>Los cinco estados y controles que debe revisar antes de emitir:</p>';
  h += '<table class="tbl"><thead><tr><th>Resultado</th><th>Qué debe cumplir</th><th>Dónde se ve</th></tr></thead><tbody>' +
    '<tr><td><b>ESF del Año 1</b></td><td>Activo = pasivo + patrimonio en moneda de cierre del Año 1.</td><td>Flujo › A1 y Ajuste y estados</td></tr>' +
    '<tr><td><b>ERI del Año 1</b></td><td>Resultado = antes del REME + REME − reserva. La depreciación usa factor de origen.</td><td>Flujo › A2</td></tr>' +
    '<tr><td><b>REME</b></td><td>El aplicado es el del saldo; la estimación se informa aparte. El signo sigue la PMN.</td><td>Flujo › A3 y B3</td></tr>' +
    '<tr><td><b>ESF del Año 2</b></td><td>Cuadra y su patrimonio es el del EMP.</td><td>Flujo › B3 y Correlación</td></tr>' +
    '<tr><td><b>EFE</b></td><td>Efectivo inicial + variación neta = efectivo final, en histórico y reexpresado.</td><td>Ajuste y estados › Flujo de efectivo</td></tr>' +
    '</tbody></table>';
  h += '<p><b>Sobre el redondeo.</b> Cada línea se redondea a dos decimales al reexpresar. Cuando un comparativo se arma en dos pasos ' +
    '(Año 1 en su moneda y luego por el factor interanual), puede aparecer una diferencia de <b>0,01 o 0,02</b> frente a la reexpresión directa. ' +
    'El sistema la tolera hasta 0,09 por línea y por total (la tolerancia se amplía si el factor interanual es muy grande) y la informa; ' +
    'no es un descuadre contable. La tolerancia de cuadre se configura en «Entidad y período» y no puede bajar de 0,09.</p>';
  h += '<p><b>Semáforos.</b> Verde: el control se cumple. Ámbar: advertencia que debe revisarse antes de firmar. Rojo: error que impide emitir. ' +
    'La pestaña <b>Alertas</b> reúne todos los códigos con su referencia y el paso del flujo indica dónde corregir.</p>';

  /* 10 */
  h += '<h3>10. Verificación de cifras del caso demostración</h3>';
  h += '<p>El caso incluido permite comprobar que el motor y el flujo están conectados. Con la serie de demostración y los datos del bosquejo, ' +
    'el sistema debe mostrar:</p>';
  h += '<table class="tbl"><thead><tr><th>Concepto</th><th class="num">Valor</th><th>Dónde</th></tr></thead><tbody>' +
    '<tr><td>Año 1 / Año 2 del flujo</td><td class="num">2019 / 2020</td><td>Flujo · mapa</td></tr>' +
    '<tr><td>Factor interanual</td><td class="num">1,49652</td><td>Flujo · mapa</td></tr>' +
    '<tr><td>Activo del Año 1 en moneda de cierre 2019</td><td class="num">142.217,15</td><td>Flujo › A1</td></tr>' +
    '<tr><td>REME del Año 1</td><td class="num">−29.880,97</td><td>Flujo › A3</td></tr>' +
    '<tr><td>Arranque del Año 2</td><td class="num">212.831,40</td><td>Flujo › B1</td></tr>' +
    '<tr><td>Activo del Año 2 reexpresado</td><td class="num">212.638,19</td><td>Flujo › B2 y Ajuste y estados</td></tr>' +
    '<tr><td>REME del Año 2</td><td class="num">−34.340,02</td><td>Flujo › B3</td></tr>' +
    '<tr><td>Resultado del Año 2 reexpresado</td><td class="num">−5.785,19</td><td>Flujo › B3 y Correlación</td></tr>' +
    '</tbody></table>';
  h += '<p><b>Cómo comprobarlo usted mismo.</b> Abra el flujo, recorra A1 a B3 y compare las cifras; luego abra <b>Correlación horizontal</b> ' +
    'y revise que los ocho controles estén en verde. La auditoría del proyecto repite estas comprobaciones de forma automática.</p>';
  h += '<p><b>Su entidad.</b> En este momento el flujo tiene Año 1 = <b>' + escapar(String(a1)) + '</b>, Año 2 = <b>' + escapar(String(a2)) +
    '</b>, factor <b>' + factor + '</b> y estado <b>' + escapar(f.resumen && f.resumen.estado ? f.resumen.estado : 'pendiente') + '</b>. ' +
    'Si aparece una alerta, el paso correspondiente indica qué formulario abrir.</p>';

  /* 11 */
  h += '<h3>11. Exportar, imprimir y respaldar</h3>';
  h += '<ul>' +
    '<li><b>Libro XLSX del sistema</b> (10 hojas): Resumen, Factores, ESF, ER, EFE, Patrimonio, REME, Plan, Alertas y Notas. El EFE y el Patrimonio muestran histórico y reexpresado de los dos ejercicios. Botón <b>Libro XLSX</b> de la cabecera.</li>' +
    '<li><b>Libro de fases XLSX</b> (8 hojas): Resumen de fases, A1 ESF, A1 ERI, A1 REME, B1 Arranque, B2 Procesamiento, C1 Comparativos y Correlación. Botón <b>Descargar libro de fases</b>.</li>' +
    '<li><b>Libro de estados ajustados</b> (8 hojas): Resumen ejecutivo, ESF, ER, <b>EFE y EMP históricos y reexpresados</b>, cédula de PPE, cédula de patrimonio y parámetros/notas. Incluye el Año 1 en su moneda y en moneda de presentación, y el Año 2. Botón <b>Ajustados XLSX</b> de la cabecera.</li>' +
    '<li><b>Informe y notas</b> (matriz Global): portada, contenido, NISR 4410, estados resumidos por categorías, Nota 3 de corrección de errores sobre resultados y patrimonio, Nota 4 con las categorías 4.1 a 4.20, Nota 5 con los estados históricos y Nota 6 de anexos. El ER muestra el Resultado Monetario del Ejercicio (REME); la Nota 4.17 lo detalla e incluye el <b>Cálculo del REME</b> por saldo patrimonial y por posición monetaria. Aplica VEN-NIF PYME, NIIF para las PYMES (versión 2015) y los BA VEN-NIF vigentes.</li>' +
    '<li><b>Word (.docx):</b> botón <b>Word</b> de la cabecera o de la tarjeta del informe. Descarga el informe completo con portada, contenido, NISR 4410, estados, notas y firmas, con tablas editables.</li>' +
    '<li><b>PDF:</b> use <b>Imprimir / PDF</b>. Las pantallas de estados salen en A4 horizontal; el informe, el manual y las notas en carta vertical.</li>' +
    '<li><b>JSON:</b> respaldo completo del trabajo, para continuar en otro equipo. <b>Exportar JSON</b> e <b>Importar JSON</b> están en Datos y auditoría.</li>' +
    '<li><b>Cartera XLSX:</b> resumen de todas las entidades y un estado por entidad.</li>' +
    '</ul>';
  h += '<p>Los archivos llevan el aviso de autoría. El libro XLSX se genera en el propio navegador (ZIP + XML), sin librerías ni internet.</p>';
  h += '<p>El libro de estados ajustados se calcula con precisión ampliada para que los subtotales, el REME y las comparaciones no arrastren ' +
    'diferencias de redondeo. La pantalla conserva el criterio de centavos. El histórico 2022–2024 produce el libro objetivo 2023–2024; ' +
    'el ejemplo generado está en <span class="mono">salida/Estados_Financieros_Ajustados_Inflacion_2023_2024.xlsx</span>. ' +
    'El EFE y el EMP cubren 2023 y 2024; el EFE de 2022 no se presenta porque la plantilla no trae saldos iniciales de 2021.</p>';

  /* 12 */
  h += '<h3>12. Carga del INPC desde archivo</h3>';
  h += '<p>La aplicación no consulta el INPC en el BCV ni necesita un servicio local para cargarlo; la única consulta de red es la tasa ' +
    'BCV USD/VES del servicio propio. En <b>Índices INPC</b>, la tarjeta ' +
    '<b>Cargar el INPC desde archivo</b> tiene el botón <b>Cargar archivo .xls/.xlsx</b>. Cargue el archivo que publica el BCV ' +
    '(por ejemplo, <span class="mono">4_5_7.xls</span>, Base Diciembre 2007) o un <span class="mono">.xlsx</span> con la hoja del índice.</p>';
  h += '<p>El lector extrae la serie mensual, valida que sea positiva y no decreciente y que coincida con las tres anclas oficiales ' +
    '(dic-2016, dic-2019 y dic-2020). Si no coincide, no la aplica. El archivo no se ejecuta ni se envían sus macros. También puede pegar ' +
    'la serie manualmente con <b>Importar serie manual</b> en formato <span class="mono">AAAA-MM;valor</span>.</p>';
  h += '<p><b>Plantilla histórica sin INPC:</b> si el archivo de recolección no trae la hoja de INPC, la importación conserva la serie ' +
    'oficial ya cargada en la entidad activa. La serie de demostración no se hereda. Si no hay serie oficial, cárguela con el botón antes de ajustar.</p>';

  /* 13 */
  h += '<h3>13. Cartera de entidades</h3>';
  h += '<p>Puede llevar varias empresas en el mismo equipo, una por RIF. La cabecera permite cambiar de entidad cuando hay más de una. ' +
    'Cada entidad conserva su plan de cuentas, sus fichas, su serie de índices y sus estados. La cartera se exporta a un libro con el resumen ' +
    'y un estado por entidad.</p>';
  h += '<p>La <b>carga masiva</b> acepta un archivo por entidad con el <b>formato de recolección</b> o una matriz con una columna <span class="mono">rif</span> ' +
    'para crear varias entidades de una vez. El formato de recolección tiene las hojas ' +
    '<span class="mono">Estado_Situacion_Financiera</span>, <span class="mono">Estado_Resultados</span>, ' +
    '<span class="mono">Cedula_Activo_Fijo</span>, <span class="mono">Relacion_Patrimonio</span> y, opcionalmente, ' +
    '<span class="mono">INPC Base Diciembre 2007</span>; la hoja <span class="mono">Entidad</span> es opcional. ' +
    'Si no trae INPC, la importación conserva la serie oficial ya cargada en la entidad activa y no hereda la serie de demostración. ' +
    'Los años se leen de la cabecera del estado de situación financiera. Cada cuenta del ESF lleva su clasificación ' +
    'monetaria o no monetaria; el estado de resultados puede traer el rol en la columna <span class="mono">Rol</span> ' +
    'y, si no la trae, se infiere por las secciones y los nombres. La plantilla descargable usa los ejercicios de la entidad activa.</p>';
  h += '<p>La cédula de activo fijo aporta fecha de origen, costo, depreciación del año y depreciación acumulada; ' +
    'la relación de patrimonio aporta los movimientos por fecha de origen y los resultados retenidos anteriores al primer ' +
    'ejercicio modelado. El libro de ejemplo del formato 2022–2024 está en <span class="mono">pruebas/formato-recoleccion-2022-2024.xlsx</span>. ' +
    'El sistema analiza y valida antes de crear nada; si ya existe una entidad con el mismo RIF, pregunta antes de reemplazarla. ' +
    'También se siguen leyendo los libros de la plantilla anterior (<span class="mono">Entidad</span>, <span class="mono">Cuentas</span>, ' +
    '<span class="mono">PPE</span>, <span class="mono">Patrimonio</span> e <span class="mono">Índices</span>).</p>';
  h += '<p><b>Reglas de reconciliación del formato.</b> Si un activo de PPE aparece en varios bloques con fechas distintas, ' +
    'se usa la más frecuente; en empate, la primera aparición. El inventario inicial es una cuenta derivada ' +
    '<span class="mono">INV_INICIAL</span>: desde el segundo ejercicio modelado toma el inventario final del ejercicio anterior y lo reexpresa ' +
    'con el INPC promedio de ese ejercicio anterior; el primer ejercicio modelado usa su propio promedio. La reserva legal anterior al ' +
    'primer ejercicio modelado se separa de los resultados acumulados de apertura y se incluye en el capital de trabajo del primer REME, ' +
    'de modo que no se duplica. Si el ESF declarado reparte Reserva Legal y Resultados Acumulados distinto de la Relación de Patrimonio ' +
    'pero la suma del patrimonio coincide, el sistema usa la composición del detalle y lo informa como reclasificación informativa. ' +
    'El EFE del primer ejercicio no se presenta si falta el balance inicial completo; se informa con <span class="mono">EFE_SIN_APERTURA</span> ' +
    'y se presenta desde el segundo ejercicio. Con el histórico 2022–2024, la ecuación ajustada de 2022 queda en cero y los ejercicios 2023 y 2024 ' +
    'reproducen el libro objetivo. El ejemplo de trabajo está en <span class="mono">pruebas/historicos-2022-2024.xlsx</span> y el libro ' +
    'objetivo en <span class="mono">pruebas/ajustados-2023-2024.xlsx</span>.</p>';

  /* 14 */
  h += '<h3>14. Preguntas frecuentes</h3>';
  h += '<p><b>El flujo dice que falta el índice de cierre del Año 1.</b> Cargue el INPC del mes de diciembre del Año 1 en <b>Índices INPC</b> ' +
    'o use el formulario <b>Índices de cierre</b> del mapa de fases.</p>';
  h += '<p><b>Aparece una diferencia de 0,01 o 0,02.</b> Es redondeo a centavos en un cálculo en dos pasos. Mientras esté por debajo de 0,09 por línea ' +
    '(la tolerancia se amplía con el factor) y por total, el sistema lo informa como redondeo, no como error.</p>';
  h += '<p><b>El REME es negativo.</b> Significa pérdida por posición monetaria: los activos monetarios superan a los pasivos monetarios. ' +
    'Revise A3/B3 para ver la PMN y la estimación de control.</p>';
  h += '<p><b>Cambié un saldo y no veo el cambio.</b> El sistema recalcula al confirmar el campo (Enter o salir del campo) o al pulsar el botón del formulario. ' +
    'Si escribió en el plan de cuentas, vuelva al flujo: el estado se recalcula al entrar.</p>';
  h += '<p><b>La PPE no cierra después de una baja.</b> Verifique la fecha de baja y la depreciación del año. Si la baja generó un cobro, ' +
    'regístrelo en el resultado y en el flujo; el sistema puede señalar el descuadre del EFE mientras falte ese importe.</p>';
  h += '<p><b>No puedo emitir los estados.</b> Hay errores en <b>Alertas</b>. Corrija primero los de nivel rojo; las advertencias ámbar ' +
    'deben revisarse y, si corresponden, documentarse en las notas.</p>';
  h += '<p><b>¿Puedo trabajar con más de dos ejercicios?</b> Sí. El flujo usa los dos últimos; los anteriores se arrastran en los acumulados y las fichas. ' +
    'Si los dos últimos no son consecutivos, el sistema lo advierte.</p>';
  h += '<p><b>¿Funciona sin internet?</b> Sí. Todo el sistema es local; el INPC se carga desde el archivo que descargue del BCV. ' +
    'La tasa BCV se actualiza cuando hay red y se conserva la última conocida; el administrador también puede cargarla manualmente.</p>';
  h += '<p><b>¿Dónde está la guía completa?</b> En el archivo <span class="mono">MANUAL.md</span> de la carpeta del sistema, y en esta misma pantalla ' +
    'para consulta rápida.</p>';

  /* 15 */
  h += '<h3>15. Glosario</h3>';
  h += '<table class="tbl"><thead><tr><th>Término</th><th>Significado</th></tr></thead><tbody>' +
    '<tr><td><b>A1, A2, A3</b></td><td>Pasos de la Fase 1: ESF, ERI y REME del Año 1.</td></tr>' +
    '<tr><td><b>B1, B2, B3</b></td><td>Pasos de la Fase 2: arranque, procesamiento y REME del Año 2.</td></tr>' +
    '<tr><td><b>C1</b></td><td>Generación de comparativos del Año 1 en moneda del Año 2.</td></tr>' +
    '<tr><td><b>ESF</b></td><td>Estado de situación financiera.</td></tr>' +
    '<tr><td><b>ERI</b></td><td>Estado del resultado integral.</td></tr>' +
    '<tr><td><b>EMP</b></td><td>Estado de movimientos del patrimonio.</td></tr>' +
    '<tr><td><b>EFE</b></td><td>Estado de flujo de efectivo.</td></tr>' +
    '<tr><td><b>INPC</b></td><td>Índice nacional de precios al consumidor; es el índice general de precios que se usa para reexpresar.</td></tr>' +
    '<tr><td><b>Factor interanual</b></td><td>INPC del cierre de presentación ÷ INPC del cierre comparativo.</td></tr>' +
    '<tr><td><b>Cierre / origen</b></td><td>Factor que lleva una partida no monetaria desde la fecha en que nació hasta el cierre.</td></tr>' +
    '<tr><td><b>Cierre / promedio</b></td><td>Factor que lleva los resultados devengados en el período usando el índice promedio del ejercicio.</td></tr>' +
    '<tr><td><b>Estrato</b></td><td>Capa de valor con una fecha de origen propia (una compra de PPE, un aporte, una cuenta con origen).</td></tr>' +
    '<tr><td><b>PMN</b></td><td>Posición monetaria neta: activo monetario menos pasivo monetario.</td></tr>' +
    '<tr><td><b>REME</b></td><td>Resultado por posición monetaria neta: efecto de la inflación sobre la PMN.</td></tr>' +
    '<tr><td><b>Correlación horizontal</b></td><td>Lectura comparativa de los cuatro estados en la misma unidad de medida.</td></tr>' +
    '</tbody></table>';

  /* 16 */
  h += '<h3>16. Límites y criterio profesional</h3>';
  h += '<ol>' +
    '<li><b>Serie de demostración.</b> La serie incluida es simulada para que el caso sea legible. Reemplácela por el INPC oficial antes de usar el sistema con estados reales.</li>' +
    '<li><b>Promedio anual.</b> Cuando no hay fecha individual, ingresos, costos y gastos se reexpresan con el índice promedio del ejercicio; es una aproximación admitida por la Sección 31.</li>' +
    '<li><b>REME por saldo.</b> El aplicado garantiza la ecuación; la estimación monetaria se informa como control y su diferencia se revela.</li>' +
    '<li><b>Impuesto sobre la renta.</b> El gasto se reexpresa como resultado del período; la deuda fiscal es monetaria. No calcula impuesto diferido ni consolidación.</li>' +
    '<li><b>Una entidad por RIF.</b> La cartera no consolida ni convierte moneda extranjera.</li>' +
    '<li><b>Bajas de PPE.</b> La baja saca el activo del saldo; el cobro y el resultado de la venta deben registrarse en el ERI y en el EFE.</li>' +
    '<li><b>Juicio del contador.</b> Las alertas señalan inconsistencias; la decisión de corregir, revelar o aceptar corresponde al profesional que firma.</li>' +
    '</ol>';
  h += '<p class="doc-pie">Marco aplicado: VEN-NIF PYME; NIIF para las PYMES (versión 2015); BA VEN-NIF vigentes; Sección 31 «Hiperinflación»; NIC 29 para las referencias de reexpresión; ' +
    'NISR 4410 para el informe de preparación. El sistema documenta la metodología y deja la evidencia en las notas.</p>';
  h += '<div class="doc-linea"></div>';
  h += '<p class="doc-pie">© 2026 Alejandro Carnevali. Todos los derechos reservados.<br>' +
    'REME · Ajuste por Inflación · Sección 31 NIIF para las PYMES · versión ' + VERSION + '</p>';
  h += '</div></div>';
  return h;
}
