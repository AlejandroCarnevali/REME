/* ============================================================ DATOS SEMILLA
   Caso demostración construido a partir del bosquejo del libro
   «Ajuste de estados financieros.xlsx» (4 ejercicios, 2017-2020).
   ========================================================================== */

function seriesIndicesDemo(){
  const TASAS = {
    2016: [0, 0.045, 0.032, 0.040, 0.029, 0.036, 0.033, 0.028, 0.031, 0.039, 0.034, 0.030],
    2017: [0.042, 0.040, 0.038, 0.041, 0.039, 0.040, 0.042, 0.038, 0.040, 0.041, 0.039, 0.040],
    2018: [0.060, 0.058, 0.062, 0.059, 0.061, 0.060, 0.058, 0.062, 0.060, 0.059, 0.061, 0.060],
    2019: [0.050, 0.049, 0.051, 0.050, 0.052, 0.048, 0.050, 0.051, 0.049, 0.050, 0.052, 0.048],
    2020: [0.034, 0.035, 0.033, 0.034, 0.036, 0.033, 0.035, 0.034, 0.033, 0.036, 0.034, 0.033]
  };
  const salida = [{p:'2016-01', v:100}];
  let v = 100;
  for (let a = 2016; a <= 2020; a++){
    for (let m = 1; m <= 12; m++){
      if (a === 2016 && m === 1) continue;
      v = red(v * (1 + TASAS[a][m - 1]), 4);
      salida.push({p:a + '-' + String(m).padStart(2, '0'), v:v});
    }
  }
  return salida;
}

function estadoDemo(){
  const Y = [2017, 2018, 2019, 2020];

  function cta(codigo, nombre, grupo, seccion, naturaleza, metodo, vals, extra){
    const o = {
      id: 'c' + codigo, codigo: codigo, nombre: nombre, grupo: grupo, seccion: seccion,
      naturaleza: naturaleza, metodo: metodo, signo: 1, saldos: {}, rol: '', derivada: null
    };
    if (vals && Y.length){
      // vals es [2017, 2018, 2019, 2020] en el orden de Y
      for (let i = 0; i < Y.length; i++){
        if (vals[i] !== undefined && vals[i] !== null) o.saldos[Y[i]] = vals[i];
      }
    }
    return Object.assign(o, extra || {});
  }

  const cuentas = [];

  /* ---- Activo corriente ---- */
  cuentas.push(cta('1101', 'Efectivo en Caja y Bancos', 'ACTIVO', 'AC', 'MONETARIA', 'SIN_AJUSTE',
    [1000, 2535, 3664.6, 5409.6], {justificacion:'Ya está expresada en moneda corriente; su tenencia genera pérdida por inflación (REME).'}));
  cuentas.push(cta('1102', 'Inversiones Temporales', 'ACTIVO', 'AC', 'MONETARIA', 'SIN_AJUSTE',
    [3500, 4582, 13665, 17633], {justificacion:'Instrumentos de corto plazo redimibles en efectivo por un monto fijo.'}));
  cuentas.push(cta('1103', 'Cuentas por Cobrar Comerciales', 'ACTIVO', 'AC', 'MONETARIA', 'SIN_AJUSTE',
    [4500, 6966, 9868, 3269], {justificacion:'Derecho a recibir una suma fija de dinero; no se reexpresa.'}));
  cuentas.push(cta('1104', 'Retenciones por Cobrar', 'ACTIVO', 'AC', 'MONETARIA', 'SIN_AJUSTE',
    [2000, 2563, 3265, 3268], {justificacion:'Créditos fiscales recuperables en efectivo por monto fijo.'}));
  cuentas.push(cta('1105', 'Otras Cuentas por Cobrar', 'ACTIVO', 'AC', 'MONETARIA', 'SIN_AJUSTE',
    [850, 1553, 1669, 3258], {justificacion:'Partidas por cobrar en efectivo, sin cláusula de indexación.'}));
  cuentas.push(cta('1106', 'Efectos por Cobrar', 'ACTIVO', 'AC', 'MONETARIA', 'SIN_AJUSTE',
    [325, 1785, 2658, 4489], {justificacion:'Títulos con valor nominal fijo en moneda corrente.'}));
  cuentas.push(cta('1107', 'Inventarios', 'ACTIVO', 'AC', 'NO_MONETARIA', 'PROMEDIO',
    [2325, 3366, 4589, 5988], {derivada:'INVENTARIO', justificacion:'Bienes físicos a costo; se reexpresan con el factor de cierre a promedio por rotación.'}));
  cuentas.push(cta('1108', 'Anticipos Otorgados', 'ACTIVO', 'AC', 'NO_MONETARIA', 'PROMEDIO',
    [450, 265, 5636, 3659], {justificacion:'Derecho a recibir bienes o servicios: partida no monetaria.'}));
  cuentas.push(cta('1109', 'Prepagados', 'ACTIVO', 'AC', 'NO_MONETARIA', 'PROMEDIO',
    [200, 326, 458, 3262], {justificacion:'Servicios pagados por anticipado: no representan un derecho a efectivo.'}));
  cuentas.push(cta('1110', 'Otros Activos Corrientes', 'ACTIVO', 'AC', 'MONETARIA', 'SIN_AJUSTE',
    [150, 165, 211, 50], {justificacion:'Saldos menores recuperables en efectivo. Revise si algún componente es no monetario.'}));

  /* ---- Activo no corriente ---- */
  cuentas.push(cta('1201', 'Edificaciones', 'ACTIVO', 'ANC', 'NO_MONETARIA', 'ORIGEN', null,
    {derivada:'PPE', categoriaPPE:'EDIFICACIONES', justificacion:'Inmuebles a costo histórico; se reexpresan desde la fecha de adquisición de cada local.'}));
  cuentas.push(cta('1202', 'Maquinarias y Equipos', 'ACTIVO', 'ANC', 'NO_MONETARIA', 'ORIGEN', null,
    {derivada:'PPE', categoriaPPE:'MAQUINARIAS', justificacion:'Equipos a costo; factor de origen por cada ficha de PPE.'}));
  cuentas.push(cta('1203', 'Mobiliario y Vehículo', 'ACTIVO', 'ANC', 'NO_MONETARIA', 'ORIGEN', null,
    {derivada:'PPE', categoriaPPE:'MOBILIARIO', justificacion:'Mobiliario y vehículos a costo; factor de origen por ficha.'}));
  cuentas.push(cta('1204', 'Terrenos', 'ACTIVO', 'ANC', 'NO_MONETARIA', 'ORIGEN', null,
    {derivada:'PPE', categoriaPPE:'TERRENOS', justificacion:'Terrenos no depreciables; se reexpresan desde su fecha de adquisición.'}));
  cuentas.push(cta('1205', 'Construcciones en Proceso', 'ACTIVO', 'ANC', 'NO_MONETARIA', 'ORIGEN',
    [0, 0, 0, 0], {origen:'2017-01', justificacion:'Obras en curso a costo acumulado; origen al inicio del primer ejercicio modelado.'}));
  cuentas.push(cta('1206', 'Otras Propiedades, Planta y Equipos', 'ACTIVO', 'ANC', 'NO_MONETARIA', 'ORIGEN',
    [0, 0, 0, 0], {origen:'2017-01', justificacion:'Sin saldo; se conserva la cuenta para completar el grupo.'}));
  cuentas.push(cta('1301', 'Inversiones Acciones', 'ACTIVO', 'ANC', 'NO_MONETARIA', 'ORIGEN',
    [500, 500, 500, 500], {origen:'2017-01', justificacion:'Participaciones a costo; si se midieran a valor razonable el origen sería la fecha de revaluación.'}));
  cuentas.push(cta('1302', 'Inversiones Bonos', 'ACTIVO', 'ANC', 'NO_MONETARIA', 'ORIGEN',
    [500, 500, 500, 500], {origen:'2017-01', justificacion:'Títulos mantenidos a costo amortizado; origen al inicio del período modelado.'}));
  cuentas.push(cta('1303', 'Otras Inversiones a Largo Plazo', 'ACTIVO', 'ANC', 'NO_MONETARIA', 'ORIGEN',
    [1500, 1500, 1500, 1500], {origen:'2017-01', justificacion:'Inversiones permanentes a costo histórico.'}));
  cuentas.push(cta('1304', 'Cuentas por Cobrar a Largo Plazo', 'ACTIVO', 'ANC', 'MONETARIA', 'SIN_AJUSTE',
    [3652, 6500, 7500, 8565], {justificacion:'Créditos a plazo con monto nominal fijo: partida monetaria.'}));
  cuentas.push(cta('1305', 'Depósitos en Garantía', 'ACTIVO', 'ANC', 'MONETARIA', 'SIN_AJUSTE',
    [1000, 1000, 1000, 1000], {justificacion:'Depósitos reembolsables en efectivo por monto fijo.'}));
  cuentas.push(cta('1306', 'Otros Activos No Corrientes', 'ACTIVO', 'ANC', 'NO_MONETARIA', 'PROMEDIO',
    [1500, 3650, 4415, 5658], {justificacion:'Activos intangibles y cargos diferidos a costo; se usa el índice promedio por falta de fecha de origen individual.'}));

  /* ---- Pasivo corriente ---- */
  const pasivos = [
    ['2101', 'Deudas y Sobregiros Bancarios', [325, 223, 825, 369], 'Obligación en moneda extranjera o local por monto fijo; no se reexpresa.'],
    ['2102', 'Efectos por Pagar', [658, 785, 986, 366], 'Títulos con valor nominal fijo.'],
    ['2103', 'Cuentas por Pagar', [324, 455, 325, 474], 'Obligaciones comerciales en efectivo por monto fijo.'],
    ['2104', 'Impuestos por Pagar', [250, 369, 326, 412], 'Deuda fiscal liquidada en moneda corrente.'],
    ['2105', 'Retenciones y Contribuciones por Pagar', [154, 124, 236, 589], 'Retenciones que se enteran en efectivo.'],
    ['2106', 'Dividendos por Pagar', [0, 0, 0, 0], 'Dividendo decretado y aún no pagado: obligación monetaria.'],
    ['2107', 'Gastos Acumulados por Pagar', [369, 320, 326, 968], 'Gastos devengados pendientes de pago en efectivo.'],
    ['2108', 'Anticipos Recibidos', [100, 166, 189, 169], 'Anticipo comercial que se aplica a precios pactados; si se liquida con bienes podría reclasificarse como no monetario.'],
    ['2109', 'Otras Cuentas por Pagar', [333, 425, 485, 365], 'Obligaciones diversas por monto fijo.'],
    ['2110', 'Otros Pasivos Corrientes', [365, 623, 587, 599], 'Pasivos operativos de corto plazo en efectivo.']
  ];
  pasivos.forEach(function(p){
    cuentas.push(cta(p[0], p[1], 'PASIVO', 'PC', 'MONETARIA', 'SIN_AJUSTE', p[2], {justificacion:p[3]}));
  });

  /* ---- Pasivo no corriente ---- */
  cuentas.push(cta('2201', 'Deuda a Largo Plazo', 'PASIVO', 'PNC', 'MONETARIA', 'SIN_AJUSTE',
    [250, 350, 450, 460], {justificacion:'Préstamo por monto nominal fijo; su tenencia genera ganancia por inflación.'}));
  cuentas.push(cta('2202', 'Prestaciones Sociales', 'PASIVO', 'PNC', 'MONETARIA', 'SIN_AJUSTE',
    [326, 428, 526, 626], {justificacion:'Pasivo laboral liquidado en efectivo; si el contrato prevé indexación, reclasifique.'}));
  cuentas.push(cta('2203', 'Otros Pasivos a Largo Plazo', 'PASIVO', 'PNC', 'MONETARIA', 'SIN_AJUSTE',
    [425, 480, 568, 566], {justificacion:'Obligaciones de largo plazo sin cláusula de reajuste.'}));

  /* ---- Otros pasivos ---- */
  cuentas.push(cta('2301', 'Cuentas por Pagar Accionistas/Empleados', 'PASIVO', 'OP', 'MONETARIA', 'SIN_AJUSTE',
    [569, 650, 725, 799], {justificacion:'Saldos con relacionados pagaderos en efectivo.'}));
  cuentas.push(cta('2302', 'Cuentas por Pagar Compañías Relacionadas', 'PASIVO', 'OP', 'MONETARIA', 'SIN_AJUSTE',
    [236, 236, 325, 150], {justificacion:'Obligaciones con partes relacionadas por monto fijo.'}));
  cuentas.push(cta('2303', 'Otros Pasivos', 'PASIVO', 'OP', 'MONETARIA', 'SIN_AJUSTE',
    [250, 250, 332, 232], {justificacion:'Pasivos residuales por monto fijo.'}));

  /* ---- Patrimonio (derivado de fichas) ---- */
  cuentas.push(cta('3101', 'Capital Social', 'PATRIMONIO', 'PAT', 'NO_MONETARIA', 'ORIGEN', null,
    {derivada:'PAT', tipoPatrimonio:'CAPITAL', justificacion:'Aportes de capital: se reexpresan desde la fecha de cada aporte (ficha por aumento).'}));
  cuentas.push(cta('3102', 'Utilidades o Pérdidas Acumuladas', 'PATRIMONIO', 'PAT', 'NO_MONETARIA', 'ORIGEN', null,
    {derivada:'RE', justificacion:'Resultado acumulado de los ejercicios; se determina por acumulación de resultados reexpresados.'}));
  cuentas.push(cta('3103', 'Reserva Legal', 'PATRIMONIO', 'PAT', 'NO_MONETARIA', 'ORIGEN', null,
    {derivada:'PAT', tipoPatrimonio:'RESERVA', justificacion:'Apropiación de resultados; se reexpresa desde la fecha de cada apartado.'}));
  cuentas.push(cta('3104', 'Otras Reservas de Capital', 'PATRIMONIO', 'PAT', 'NO_MONETARIA', 'ORIGEN', null,
    {derivada:'PAT', tipoPatrimonio:'SUPERAVIT', justificacion:'Superávit y reservas voluntarias por fecha de cada movimiento.'}));
  cuentas.push(cta('3105', 'Otros Patrimonios', 'PATRIMONIO', 'PAT', 'NO_MONETARIA', 'ORIGEN', null,
    {derivada:'PAT', tipoPatrimonio:'OTRO', justificacion:'Otras partidas patrimoniales por fecha de origen.'}));

  /* ---- Estado de resultados ---- */
  cuentas.push(cta('4101', 'Ingresos por Obras, Servicios o Ventas (Bruto)', 'INGRESO', '', 'NO_MONETARIA', 'PROMEDIO',
    [58165.35, 71695.5, 85238.6, 109566.23], {rol:'INGRESO', justificacion:'Ingresos devengados en el período: se reexpresan con el factor de cierre a promedio.'}));

  cuentas.push(cta('5101', 'Inventario inicial', 'COSTO', '', 'NO_MONETARIA', 'PROMEDIO',
    [0, 2325, 3366, 4589], {rol:'COSTO', justificacion:'Inventario inicial a costo; factor de cierre a promedio del ejercicio.'}));
  cuentas.push(cta('5102', 'Compras', 'COSTO', '', 'NO_MONETARIA', 'PROMEDIO',
    [36253, 48563.3, 56999, 69875.33], {rol:'COSTO', justificacion:'Compras del período; factor promedio.'}));
  cuentas.push(cta('5103', 'Fletes sobre compras', 'COSTO', '', 'NO_MONETARIA', 'PROMEDIO',
    [232, 325, 365, 468], {rol:'COSTO', justificacion:'Costo de transporte de compras; factor promedio.'}));
  cuentas.push(cta('5104', 'Impuestos de nacionalización', 'COSTO', '', 'NO_MONETARIA', 'PROMEDIO',
    [1236, 1856, 1999, 3268], {rol:'COSTO', justificacion:'Tributos incorporados al costo; factor promedio.'}));
  cuentas.push(cta('5105', 'Otros costos', 'COSTO', '', 'NO_MONETARIA', 'PROMEDIO',
    [2363, 3251.2, 4210, 3268], {rol:'COSTO', justificacion:'Otros costos directos del período; factor promedio.'}));
  cuentas.push(cta('5106', 'Rebajas en compras', 'COSTO', '', 'NO_MONETARIA', 'PROMEDIO',
    [550, 620, 695, 789.3], {rol:'COSTO', signo:-1, justificacion:'Menor costo: se resta con su propio factor promedio.'}));
  cuentas.push(cta('5107', 'Devoluciones en compras', 'COSTO', '', 'NO_MONETARIA', 'PROMEDIO',
    [365, 488, 682, 699], {rol:'COSTO', signo:-1, justificacion:'Menor costo: se resta con su propio factor promedio.'}));
  cuentas.push(cta('5108', 'Inventario final', 'COSTO', '', 'NO_MONETARIA', 'PROMEDIO',
    [2325, 3366, 4589, 5988], {rol:'COSTO', signo:-1, derivada:'INV_FINAL', justificacion:'Se toma del ESF para garantizar que el inventario final coincida en ambos estados.'}));

  cuentas.push(cta('6101', 'Gastos de Distribución', 'GASTO', '', 'NO_MONETARIA', 'PROMEDIO',
    [895, 1658, 3258, 4698], {rol:'GASTO', justificacion:'Gastos devengados uniformemente; factor promedio.'}));
  cuentas.push(cta('6102', 'Gastos Generales y Administrativos', 'GASTO', '', 'NO_MONETARIA', 'PROMEDIO',
    [1288.35, 4525, 2288, 3699], {rol:'GASTO', justificacion:'Gastos operativos devengados; factor promedio.'}));
  cuentas.push(cta('6103', 'Gastos de Depreciación', 'GASTO', '', 'NO_MONETARIA', 'ORIGEN',
    [248.88, 394.93, 414.93, 900.23], {rol:'GASTO', derivada:'DEPRECIACION', justificacion:'Se reexpresa con el factor de origen de cada activo, no con el promedio.'}));

  cuentas.push(cta('7101', 'Intereses Ganados y Causados Netos', 'INGRESO', '', 'NO_MONETARIA', 'PROMEDIO',
    [15, 45, 65, 80], {rol:'FINANCIERO', justificacion:'Resultado financiero del período; factor promedio.'}));
  cuentas.push(cta('7102', 'Ganancia o Pérdida Cambiaria', 'INGRESO', '', 'NO_MONETARIA', 'PROMEDIO',
    [0, 0, 0, 0], {rol:'FINANCIERO', justificacion:'Diferencia cambiaria; si es monetaria se reconoce en el período.'}));
  cuentas.push(cta('7201', 'Otros Ingresos', 'INGRESO', '', 'NO_MONETARIA', 'PROMEDIO',
    [25, 38, 47, 55], {rol:'OTRO_INGRESO', justificacion:'Ingresos no operativos; factor promedio.'}));
  cuentas.push(cta('7202', 'Otros Egresos', 'GASTO', '', 'NO_MONETARIA', 'PROMEDIO',
    [35, 25, 45, 48], {rol:'OTRO_EGRESO', justificacion:'Egresos no operativos; factor promedio.'}));
  cuentas.push(cta('8101', 'Impuesto sobre la Renta', 'GASTO', '', 'NO_MONETARIA', 'PROMEDIO',
    [125, 220, 321, 452.2], {rol:'ISLR', justificacion:'Gasto por ISLR devengado en el ejercicio; la deuda fiscal es monetaria.'}));
  cuentas.push(cta('9101', 'Apartado Reserva Legal', 'GASTO', '', 'NO_MONETARIA', 'ORIGEN',
    [50, 50, 350, 150], {rol:'RESERVA', justificacion:'Apropiación de resultados: se reexpresa desde la fecha del apartado (cierre del ejercicio).'}));

  /* ---- PPE ---- */
  const ppe = [
    {id:'a1', nombre:'Local comercial ubicado en Mérida', categoria:'EDIFICACIONES', fecha:'2017-05-01', costo:10000, vida:30,
      deps:{2017:222.22, 2018:333.33, 2019:333.33, 2020:333.33}},
    {id:'a2', nombre:'Computadora Sirago 1253', categoria:'MAQUINARIAS', fecha:'2017-05-01', costo:500, vida:30,
      deps:{2017:11.11, 2018:15.6, 2019:15.6, 2020:15.6}},
    {id:'a3', nombre:'Escritorio en L', categoria:'MOBILIARIO', fecha:'2017-05-01', costo:700, vida:30,
      deps:{2017:15.55, 2018:25, 2019:25, 2020:25}},
    {id:'a4', nombre:'Parcela 25-25 Zona Industrial', categoria:'TERRENOS', fecha:'2017-05-01', costo:3000, vida:0,
      deps:{2017:0, 2018:0, 2019:0, 2020:0}},
    {id:'a5', nombre:'Aire acondicionado 12.000 BTU', categoria:'MAQUINARIAS', fecha:'2018-06-01', costo:200, vida:10,
      deps:{2018:9, 2019:12, 2020:12}},
    {id:'a6', nombre:'Silla Ejecutiva', categoria:'MOBILIARIO', fecha:'2018-08-01', costo:450, vida:10,
      deps:{2018:12, 2019:15, 2020:15}},
    {id:'a7', nombre:'Laptop Dell 20-36', categoria:'MAQUINARIAS', fecha:'2019-02-01', costo:450, vida:10,
      deps:{2019:8, 2020:12}},
    {id:'a8', nombre:'Silla de visitantes', categoria:'MOBILIARIO', fecha:'2019-03-01', costo:300, vida:10,
      deps:{2019:6, 2020:9}},
    {id:'a9', nombre:'Local comercial ubicado en Ejido', categoria:'EDIFICACIONES', fecha:'2020-10-01', costo:25000, vida:30,
      deps:{2020:423.3}},
    {id:'a10', nombre:'Máquina fiscal', categoria:'MAQUINARIAS', fecha:'2020-09-01', costo:650, vida:10,
      deps:{2020:45}},
    {id:'a11', nombre:'Mostrador', categoria:'MOBILIARIO', fecha:'2020-07-01', costo:685, vida:10,
      deps:{2020:10}}
  ];

  /* ---- Patrimonio ---- */
  const patrimonio = [
    {id:'m1', tipo:'CAPITAL', concepto:'Aporte inicial de capital', fecha:'2017-05-25', monto:14200},
    {id:'m2', tipo:'CAPITAL', concepto:'Aumento de capital', fecha:'2019-07-01', monto:4300},
    {id:'m3', tipo:'CAPITAL', concepto:'Aumento de capital', fecha:'2020-02-01', monto:6500},
    {id:'m4', tipo:'RESERVA', concepto:'Reserva legal 2017', fecha:'2017-12-01', monto:50},
    {id:'m5', tipo:'RESERVA', concepto:'Reserva legal 2018', fecha:'2018-12-01', monto:50},
    {id:'m6', tipo:'RESERVA', concepto:'Reserva legal 2019', fecha:'2019-12-01', monto:350},
    {id:'m7', tipo:'RESERVA', concepto:'Reserva legal 2020', fecha:'2020-12-01', monto:150}
  ];

  return normalizarEstado({
    v: 1,
    empresa: {
      nombre: 'Comercializadora Andina, C.A. (caso demostración)',
      rif: 'J-12345678-9',
      objeto: 'Compra y venta de mercancía; obras y servicios conexos.',
      domicilio: 'Mérida, estado Mérida, Venezuela',
      cierre: '2020-12-31',
      moneda: 'Bs.',
      pais: 'Venezuela',
      ciudad: 'Mérida',
      marco: 'los Principios de Contabilidad Generalmente Aceptados en Venezuela (VEN-NIF PYME), que incorporan la NIIF para las PYMES emitida por el IASB y adoptada por la Federación de Colegios de Contadores Públicos de Venezuela',
      finalidad: 'tramitar ante el Registro Mercantil el acta de asamblea relacionada con la aprobación de los estados financieros correspondientes al ejercicio económico del 01 de enero de 2020 al 31 de diciembre de 2020.',
      indiceNombre: 'Índice Nacional de Precios al Consumidor (INPC)',
      indiceFuente: 'Banco Central de Venezuela (BCV) — serie de demostración',
      indiceBase: 'Enero 2016 = 100'
    },
    contador: {apellidos:'', nombres:'', cedula:'', cpc:'', fechaInforme:''},
    parametros: {tolerancia:TOLERANCIA_CUADRE, metodoREME:'SALDO', redondeo:2},
    anios: Y,
    indices: seriesIndicesDemo(),
    cuentas: cuentas,
    ppe: ppe,
    patrimonio: patrimonio
  });
}

function estadoNuevo(){
  const e = estadoDemo();
  e.empresa.nombre = '';
  e.empresa.rif = '';
  e.empresa.objeto = '';
  e.indices = [];
  e.ppe = [];
  e.patrimonio = [];
  e.cuentas.forEach(function(c){
    c.saldos = {};
    if (c.derivada === 'PPE' || c.derivada === 'PAT' || c.derivada === 'RE') c.saldos = {};
  });
  return e;
}
