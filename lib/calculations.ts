// ─────────────────────────────────────────────────────────────────────────────
// Calculadora de Patio — Lógica de Cálculos v3
// MercadoLibre Operations
// ─────────────────────────────────────────────────────────────────────────────

export type SiteType = 'FULL' | 'RC' | 'XD' | 'SVC';

export const SITE_LABELS: Record<SiteType, string> = {
  FULL: 'Full',
  RC: 'Receiving',
  XD: 'Crossdocking',
  SVC: 'Service Center',
};

export const VEHICLE_TYPES = ['Moto', 'Carro', 'Van', 'Trailer', 'Bitrem', 'VUC'] as const;
export type VehicleTypeName = typeof VEHICLE_TYPES[number];

export type RiskLevel = 'sin_riesgo' | 'bajo' | 'moderado' | 'alto';

// ── Tiempos de doca por tipo de vehículo ─────────────────────────────────────

export interface VehicleDocaTimes {
  ibExt: number;   // min/vehículo doca inbound externa
  ibInt: number;   // min/vehículo doca inbound interna
  obExt: number;   // min/vehículo doca outbound externa
}

// ── Tiempos de patio por tipo de operación ────────────────────────────────────

export interface YardTimes {
  entradaEclusa: number;
  salidaEclusa: number;
  esperaExterna: number;
  esperaInterna: number;
  vehicleDocaTimes: Record<VehicleTypeName, VehicleDocaTimes>;
}

// ── Configuración por vehículo ────────────────────────────────────────────────

export interface VehicleConfig {
  name: VehicleTypeName;
  ibPercent: number;
  ibSIs: number;
  obPercent: number;
  obSIs: number;
}

// ── Inputs de nave finalista ──────────────────────────────────────────────────

export interface FacilityInputs {
  mode: 'supuestos' | 'masterplan';
  m2Sitio: number;
  eclusasDisp: number;
  docasExtIBDisp: number;
  docasExtOBDisp: number;
  docasIntIBDisp: number;
  docasIntOBDisp: number;
  vagasExtFretados: number;
  vagasIntCarretas: number;
  vagasExtCarretas: number;
  vagasADM: number;
}

// ── Inputs globales ───────────────────────────────────────────────────────────

export interface Inputs {
  siteTypes: SiteType[];
  splitPercents: Partial<Record<SiteType, number>>;
  capacidadeEstatica: number;
  doh: number;
  percPeakDay: number;
  horasOperativas: number;
  gnp: number;
  vehicles: VehicleConfig[];
  timesFull: YardTimes;
  timesXD: YardTimes;
  timesSVC: YardTimes;
  hourlyCurveIB: number[];   // % distribución IB por hora (24 valores)
  hourlyCurveOB: number[];   // % distribución OB por hora (24 valores)
  facility: FacilityInputs;
}

// ── Resultados ────────────────────────────────────────────────────────────────

export interface VehicleResult {
  name: VehicleTypeName;
  vehiculosIB: number;
  vehiculosOB: number;
}

export interface HourlyEclusaRow {
  hour: number;
  vehicIBHour: number;
  vehicOBHour: number;
  totalVehicHour: number;
  eclusasNeeded: number;
}

export interface HourlyDocaRow {
  hour: number;
  byVehicle: Partial<Record<VehicleTypeName, number>>;
  total: number;
}

export interface HourlyCurveRow {
  hour: number;
  pctIB: number;
  pctOB: number;
  vehicIB: number;
  vehicOB: number;
}

export interface ResourceRow {
  recurso: string;
  disponible: number | string;
  necesario: number;
  risk: RiskLevel;
}

export interface Results {
  volumenPeakDay: number;
  vehicleResults: VehicleResult[];
  totalVehicIB: number;
  totalVehicOB: number;
  hourlyCurveRows: HourlyCurveRow[];
  hourlyEclusa: HourlyEclusaRow[];
  maxEclusas: number;
  hourlyDocasIB: HourlyDocaRow[];
  maxDocasIB: number;
  hourlyDocasOB: HourlyDocaRow[];
  maxDocasOB: number;
  hcTotal: number;
  resourceTable: ResourceRow[];
}

// ── Nivel de riesgo ───────────────────────────────────────────────────────────

export function riskLevel(disponible: number, necesario: number): RiskLevel {
  if (necesario <= 0) return 'sin_riesgo';
  const ratio = disponible / necesario;
  if (ratio >= 1.0) return 'sin_riesgo';
  if (ratio >= 0.9) return 'bajo';
  if (ratio >= 0.75) return 'moderado';
  return 'alto';
}

export const RISK_LABELS: Record<RiskLevel, string> = {
  sin_riesgo: 'Sin riesgo',
  bajo: 'Bajo',
  moderado: 'Moderado',
  alto: 'Alto',
};

export const RISK_COLORS: Record<RiskLevel, string> = {
  sin_riesgo: 'bg-green-100 text-green-700',
  bajo: 'bg-yellow-100 text-yellow-700',
  moderado: 'bg-orange-100 text-orange-700',
  alto: 'bg-red-100 text-red-700',
};

export const RISK_DOTS: Record<RiskLevel, string> = {
  sin_riesgo: 'bg-green-500',
  bajo: 'bg-yellow-400',
  moderado: 'bg-orange-400',
  alto: 'bg-red-500',
};

// ── Función principal de cálculo ──────────────────────────────────────────────

export function calcular(inputs: Inputs): Results {
  const {
    siteTypes, capacidadeEstatica, doh, percPeakDay,
    horasOperativas, gnp, vehicles,
    timesFull, timesXD, timesSVC,
    hourlyCurveIB, hourlyCurveOB, facility,
  } = inputs;

  const horasOp = Math.max(horasOperativas, 1);
  const isFull = siteTypes.includes('FULL');

  // ── Volumen Peak Day ───────────────────────────────────────────────────────
  let volumenPeakDay = 0;
  if (isFull) {
    volumenPeakDay = doh > 0
      ? (capacidadeEstatica / doh) * percPeakDay
      : capacidadeEstatica * percPeakDay;
  } else {
    volumenPeakDay = capacidadeEstatica;
  }

  // ── Tiempos efectivos ─────────────────────────────────────────────────────
  const getActiveTimes = (): YardTimes => {
    if (siteTypes.includes('FULL') || siteTypes.includes('RC')) return timesFull;
    if (siteTypes.includes('XD')) return timesXD;
    return timesSVC;
  };
  const times = getActiveTimes();

  // ── Vehículos totales del día ──────────────────────────────────────────────
  const vehicleResults: VehicleResult[] = vehicles.map((v) => {
    const vehicIB = (v.ibSIs > 0 && v.ibPercent > 0)
      ? (volumenPeakDay * v.ibPercent / 100) / v.ibSIs : 0;
    const vehicOB = (v.obSIs > 0 && v.obPercent > 0)
      ? (volumenPeakDay * v.obPercent / 100) / v.obSIs : 0;
    return {
      name: v.name,
      vehiculosIB: Math.round(vehicIB * 10) / 10,
      vehiculosOB: Math.round(vehicOB * 10) / 10,
    };
  });

  const totalVehicIB = vehicleResults.reduce((s, v) => s + v.vehiculosIB, 0);
  const totalVehicOB = vehicleResults.reduce((s, v) => s + v.vehiculosOB, 0);

  // ── Curva horaria (vehículos por hora) ────────────────────────────────────
  const totalPctIB = hourlyCurveIB.reduce((s, v) => s + v, 0) || 100;
  const totalPctOB = hourlyCurveOB.reduce((s, v) => s + v, 0) || 100;

  const hourlyCurveRows: HourlyCurveRow[] = hourlyCurveIB.map((pctIB, hour) => {
    const pctOB = hourlyCurveOB[hour] ?? 0;
    const vehicIB = totalVehicIB * (pctIB / totalPctIB);
    const vehicOB = totalVehicOB * (pctOB / totalPctOB);
    return {
      hour,
      pctIB,
      pctOB,
      vehicIB: Math.round(vehicIB * 10) / 10,
      vehicOB: Math.round(vehicOB * 10) / 10,
    };
  });

  // ── Éclusas necesarias hora a hora ────────────────────────────────────────
  const hourlyEclusa: HourlyEclusaRow[] = hourlyCurveRows.map((row) => {
    const eclusasIB = times.entradaEclusa > 0
      ? row.vehicIB * times.entradaEclusa / 60 : 0;
    const eclusasOB = times.salidaEclusa > 0
      ? row.vehicOB * times.salidaEclusa / 60 : 0;
    const total = eclusasIB + eclusasOB;
    return {
      hour: row.hour,
      vehicIBHour: row.vehicIB,
      vehicOBHour: row.vehicOB,
      totalVehicHour: Math.round((row.vehicIB + row.vehicOB) * 10) / 10,
      eclusasNeeded: Math.round(total * 10) / 10,
    };
  });

  const maxEclusas = Math.ceil(Math.max(...hourlyEclusa.map((r) => r.eclusasNeeded)));

  // ── Docas IB necesarias hora a hora ───────────────────────────────────────
  const hourlyDocasIB: HourlyDocaRow[] = hourlyCurveRows.map((row) => {
    const byVehicle: Partial<Record<VehicleTypeName, number>> = {};
    let total = 0;
    vehicles.forEach((v) => {
      const vResult = vehicleResults.find(r => r.name === v.name);
      const vehicHour = (vResult && totalVehicIB > 0)
        ? row.vehicIB * (vResult.vehiculosIB / totalVehicIB) : 0;
      const docaTimes = times.vehicleDocaTimes[v.name];
      const docas = docaTimes && docaTimes.ibExt > 0
        ? vehicHour * docaTimes.ibExt / 60 : 0;
      byVehicle[v.name] = Math.round(docas * 10) / 10;
      total += docas;
    });
    return { hour: row.hour, byVehicle, total: Math.round(total * 10) / 10 };
  });

  const maxDocasIB = Math.ceil(Math.max(...hourlyDocasIB.map((r) => r.total)));

  // ── Docas OB necesarias hora a hora ───────────────────────────────────────
  const hourlyDocasOB: HourlyDocaRow[] = hourlyCurveRows.map((row, i) => {
    const byVehicle: Partial<Record<VehicleTypeName, number>> = {};
    let total = 0;
    vehicles.forEach((v) => {
      const vResult = vehicleResults.find(r => r.name === v.name);
      const vehicHour = (vResult && totalVehicOB > 0)
        ? hourlyCurveRows[i].vehicOB * (vResult.vehiculosOB / totalVehicOB) : 0;
      const docaTimes = times.vehicleDocaTimes[v.name];
      const docas = docaTimes && docaTimes.obExt > 0
        ? vehicHour * docaTimes.obExt / 60 : 0;
      byVehicle[v.name] = Math.round(docas * 10) / 10;
      total += docas;
    });
    return { hour: row.hour, byVehicle, total: Math.round(total * 10) / 10 };
  });

  const maxDocasOB = Math.ceil(Math.max(...hourlyDocasOB.map((r) => r.total)));

  // ── HC ────────────────────────────────────────────────────────────────────
  const hcTotal = gnp > 0 ? Math.round(volumenPeakDay / gnp / horasOp) : 0;

  // ── Disponibilidad de nave ─────────────────────────────────────────────────
  let docasExtIBDisp = facility.docasExtIBDisp;
  let docasExtOBDisp = facility.docasExtOBDisp;
  let docasIntIBDisp = facility.docasIntIBDisp;

  if (facility.mode === 'supuestos' && facility.m2Sitio > 0) {
    docasIntIBDisp = Math.floor(facility.m2Sitio / 545);
    docasExtIBDisp = Math.floor(facility.m2Sitio / 500);
    docasExtOBDisp = Math.floor(facility.m2Sitio / 500);
  }

  // ── Tabla de riesgo ───────────────────────────────────────────────────────
  const resourceTable: ResourceRow[] = [
    {
      recurso: 'Éclusas',
      disponible: facility.eclusasDisp,
      necesario: maxEclusas,
      risk: riskLevel(facility.eclusasDisp, maxEclusas),
    },
    {
      recurso: 'Estacionamientos — Vagas Fretados (ext.)',
      disponible: facility.vagasExtFretados > 0 ? facility.vagasExtFretados : 'No definido',
      necesario: Math.round(totalVehicIB / horasOp * times.esperaExterna / 60),
      risk: facility.vagasExtFretados > 0
        ? riskLevel(facility.vagasExtFretados, Math.round(totalVehicIB / horasOp * times.esperaExterna / 60))
        : 'sin_riesgo',
    },
    {
      recurso: 'Estacionamientos — Vagas Internos Carretas',
      disponible: facility.vagasIntCarretas,
      necesario: Math.round(totalVehicIB / horasOp * times.esperaInterna / 60),
      risk: riskLevel(facility.vagasIntCarretas, Math.round(totalVehicIB / horasOp * times.esperaInterna / 60)),
    },
    {
      recurso: 'Estacionamientos — Vagas Externos Carretas',
      disponible: facility.vagasExtCarretas,
      necesario: Math.round(totalVehicOB / horasOp * times.esperaExterna / 60),
      risk: riskLevel(facility.vagasExtCarretas, Math.round(totalVehicOB / horasOp * times.esperaExterna / 60)),
    },
    {
      recurso: 'Estacionamientos — Vagas ADM',
      disponible: facility.vagasADM,
      necesario: Math.round(hcTotal * 0.05),
      risk: riskLevel(facility.vagasADM, Math.round(hcTotal * 0.05)),
    },
    {
      recurso: 'Docas Externas Inbound',
      disponible: docasExtIBDisp,
      necesario: maxDocasIB,
      risk: riskLevel(docasExtIBDisp, maxDocasIB),
    },
    {
      recurso: 'Docas Externas Outbound',
      disponible: docasExtOBDisp,
      necesario: maxDocasOB,
      risk: riskLevel(docasExtOBDisp, maxDocasOB),
    },
    {
      recurso: 'Docas Internas Inbound',
      disponible: docasIntIBDisp,
      necesario: Math.ceil(maxDocasIB * 0.25),
      risk: riskLevel(docasIntIBDisp, Math.ceil(maxDocasIB * 0.25)),
    },
  ];

  return {
    volumenPeakDay: Math.round(volumenPeakDay),
    vehicleResults,
    totalVehicIB: Math.round(totalVehicIB * 10) / 10,
    totalVehicOB: Math.round(totalVehicOB * 10) / 10,
    hourlyCurveRows,
    hourlyEclusa,
    maxEclusas,
    hourlyDocasIB,
    maxDocasIB,
    hourlyDocasOB,
    maxDocasOB,
    hcTotal,
    resourceTable,
  };
}

// ── Valores por defecto ───────────────────────────────────────────────────────

const DEFAULT_VEHICLE_DOCA_TIMES: Record<VehicleTypeName, VehicleDocaTimes> = {
  Moto:    { ibExt: 10,  ibInt: 20,  obExt: 10  },
  Carro:   { ibExt: 20,  ibInt: 40,  obExt: 20  },
  Van:     { ibExt: 45,  ibInt: 100, obExt: 78  },
  Trailer: { ibExt: 45,  ibInt: 100, obExt: 78  },
  Bitrem:  { ibExt: 60,  ibInt: 120, obExt: 90  },
  VUC:     { ibExt: 30,  ibInt: 60,  obExt: 30  },
};

export const DEFAULT_YARD_TIMES: YardTimes = {
  entradaEclusa: 1,
  salidaEclusa: 1,
  esperaExterna: 5,
  esperaInterna: 15,
  vehicleDocaTimes: DEFAULT_VEHICLE_DOCA_TIMES,
};

export const DEFAULT_XD_TIMES: YardTimes = {
  entradaEclusa: 1,
  salidaEclusa: 1,
  esperaExterna: 5,
  esperaInterna: 10,
  vehicleDocaTimes: {
    Moto:    { ibExt: 10, ibInt: 20, obExt: 10 },
    Carro:   { ibExt: 20, ibInt: 40, obExt: 20 },
    Van:     { ibExt: 30, ibInt: 60, obExt: 30 },
    Trailer: { ibExt: 30, ibInt: 60, obExt: 30 },
    Bitrem:  { ibExt: 45, ibInt: 90, obExt: 45 },
    VUC:     { ibExt: 25, ibInt: 50, obExt: 25 },
  },
};

export const DEFAULT_SVC_TIMES: YardTimes = {
  entradaEclusa: 1,
  salidaEclusa: 1,
  esperaExterna: 6,
  esperaInterna: 20,
  vehicleDocaTimes: {
    Moto:    { ibExt: 15,  ibInt: 30,  obExt: 15  },
    Carro:   { ibExt: 25,  ibInt: 50,  obExt: 25  },
    Van:     { ibExt: 60,  ibInt: 120, obExt: 60  },
    Trailer: { ibExt: 60,  ibInt: 120, obExt: 60  },
    Bitrem:  { ibExt: 75,  ibInt: 150, obExt: 75  },
    VUC:     { ibExt: 40,  ibInt: 80,  obExt: 40  },
  },
};

export const DEFAULT_VEHICLES: VehicleConfig[] = [
  { name: 'Moto',    ibPercent: 0,  ibSIs: 5,    obPercent: 0,   obSIs: 5    },
  { name: 'Carro',   ibPercent: 0,  ibSIs: 15,   obPercent: 0,   obSIs: 15   },
  { name: 'Van',     ibPercent: 90, ibSIs: 1200, obPercent: 0,   obSIs: 800  },
  { name: 'Trailer', ibPercent: 10, ibSIs: 3042, obPercent: 100, obSIs: 2908 },
  { name: 'Bitrem',  ibPercent: 0,  ibSIs: 4000, obPercent: 0,   obSIs: 4000 },
  { name: 'VUC',     ibPercent: 0,  ibSIs: 500,  obPercent: 0,   obSIs: 500  },
];

export const DEFAULT_HOURLY_CURVE: number[] = [
  1, 1, 1, 1, 1, 2, 3, 5, 7, 8, 8, 7, 6, 7, 8, 8, 7, 6, 4, 3, 3, 2, 1, 0,
];

export const DEFAULT_INPUTS: Inputs = {
  siteTypes: ['FULL'],
  splitPercents: { FULL: 100 },
  capacidadeEstatica: 1200000,
  doh: 1,
  percPeakDay: 1.45,
  horasOperativas: 7.7,
  gnp: 79,
  vehicles: DEFAULT_VEHICLES,
  timesFull: DEFAULT_YARD_TIMES,
  timesXD: DEFAULT_XD_TIMES,
  timesSVC: DEFAULT_SVC_TIMES,
  hourlyCurveIB: [...DEFAULT_HOURLY_CURVE],
  hourlyCurveOB: [...DEFAULT_HOURLY_CURVE],
  facility: {
    mode: 'supuestos',
    m2Sitio: 45000,
    eclusasDisp: 2,
    docasExtIBDisp: 56,
    docasExtOBDisp: 56,
    docasIntIBDisp: 15,
    docasIntOBDisp: 0,
    vagasExtFretados: 324,
    vagasIntCarretas: 19,
    vagasExtCarretas: 41,
    vagasADM: 300,
  },
};
