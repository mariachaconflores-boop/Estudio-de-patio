"use client";

import { useState, useMemo } from "react";
import {
  calcular, DEFAULT_INPUTS, SITE_LABELS, RISK_LABELS, RISK_COLORS, RISK_DOTS,
  VEHICLE_TYPES, type Inputs, type SiteType, type YardTimes, type VehicleTypeName,
} from "@/lib/calculations";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend,
} from "recharts";

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
function clamp(v: number, min = 0, max = 99_999_999) {
  return Math.min(Math.max(isNaN(v) ? min : v, min), max);
}
function pf(s: string) { return parseFloat(s); }

// ─────────────────────────────────────────────────────────────────────────────
// UI primitives
// ─────────────────────────────────────────────────────────────────────────────
function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-white rounded-2xl shadow-sm border border-gray-100 p-5 ${className}`}>{children}</div>;
}

function STitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-sm font-bold text-gray-800 mb-4">{children}</h2>;
}

function NumInput({ label, value, unit, min = 0, max = 9999999, step = 1, onChange }: {
  label: string; value: number; unit?: string; min?: number; max?: number; step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{label}</label>
      <div className="flex items-center gap-2">
        <input type="number" min={min} max={max} step={step} value={value}
          onChange={(e) => onChange(clamp(pf(e.target.value), min, max))}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-200"
          aria-label={label}
        />
        {unit && <span className="text-xs text-gray-400 whitespace-nowrap">{unit}</span>}
      </div>
    </div>
  );
}

function KpiCard({ label, value, sub, color = "blue" }: {
  label: string; value: string | number; sub?: string;
  color?: "blue" | "green" | "yellow" | "red" | "gray";
}) {
  const c = {
    blue: "bg-blue-50 border-blue-100 text-blue-700",
    green: "bg-green-50 border-green-100 text-green-700",
    yellow: "bg-yellow-50 border-yellow-100 text-yellow-700",
    red: "bg-red-50 border-red-100 text-red-700",
    gray: "bg-gray-50 border-gray-100 text-gray-600",
  }[color];
  return (
    <div className={`rounded-xl border p-4 ${c}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-70">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {sub && <p className="mt-0.5 text-xs opacity-60">{sub}</p>}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: Configuración
// ─────────────────────────────────────────────────────────────────────────────
const ALL_SITE_TYPES: SiteType[] = ['FULL', 'RC', 'XD', 'SVC'];

function TabConfig({ inputs, setInputs, results }: {
  inputs: Inputs;
  setInputs: (fn: (p: Inputs) => Inputs) => void;
  results: ReturnType<typeof calcular>;
}) {
  const isFull = inputs.siteTypes.includes('FULL');

  const toggleSite = (st: SiteType) => {
    setInputs((p) => {
      const next = p.siteTypes.includes(st)
        ? p.siteTypes.filter((s) => s !== st)
        : [...p.siteTypes, st];
      return next.length === 0 ? p : { ...p, siteTypes: next };
    });
  };

  const upd = (key: keyof Inputs, val: number) =>
    setInputs((p) => ({ ...p, [key]: val }));

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card>
        <STitle>🏭 Tipo de Operación</STitle>
        <div className="grid grid-cols-2 gap-3 mb-4">
          {ALL_SITE_TYPES.map((st) => (
            <button key={st} onClick={() => toggleSite(st)}
              className={`rounded-xl border-2 px-4 py-3 text-sm font-semibold text-left transition-all ${
                inputs.siteTypes.includes(st)
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-gray-200 text-gray-500 hover:border-gray-300"
              }`}>
              {inputs.siteTypes.includes(st) ? "✅ " : ""}{SITE_LABELS[st]}
            </button>
          ))}
        </div>
        {inputs.siteTypes.length > 1 && (
          <p className="text-xs text-blue-600 bg-blue-50 rounded-lg px-3 py-2">
            🔀 Operación híbrida activa.
          </p>
        )}
      </Card>

      <Card>
        <STitle>📦 Capacidad Operacional</STitle>
        <div className="space-y-3">
          <NumInput label="Capacidad estática" value={inputs.capacidadeEstatica}
            unit="shipments/año" step={10000} onChange={(v) => upd('capacidadeEstatica', v)} />
          {isFull ? (
            <>
              <NumInput label="Days of Hands (DOH)" value={inputs.doh}
                unit="días" min={1} max={365} onChange={(v) => upd('doh', v)} />
              <NumInput label="% Peak Day (factor)" value={inputs.percPeakDay}
                unit="ej: 1.45" min={1} max={5} step={0.01} onChange={(v) => upd('percPeakDay', v)} />
            </>
          ) : (
            <div className="rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-xs text-gray-500">
              DOH y % Peak Day no aplican para {inputs.siteTypes.map(s => SITE_LABELS[s]).join(' / ')}.
            </div>
          )}
          <NumInput label="Horas operativas" value={inputs.horasOperativas}
            unit="h/turno" min={1} max={24} step={0.1} onChange={(v) => upd('horasOperativas', v)} />
          <NumInput label="GNP" value={inputs.gnp} unit="ship/H.h" min={1}
            onChange={(v) => upd('gnp', v)} />

          {/* Resultado Volumen Peak Day */}
          <div className="rounded-xl bg-[#FFE600]/20 border border-[#FFE600] px-4 py-3 mt-2">
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
              {isFull ? `Volumen Peak Day = Cap. Estática ÷ DOH × % Peak Day` : `Volumen Peak Day = Capacidad Estática`}
            </p>
            <p className="text-2xl font-bold text-gray-900 mt-1">
              {results.volumenPeakDay.toLocaleString('es-MX')} <span className="text-sm font-normal text-gray-500">shipments</span>
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: Vehículos
// ─────────────────────────────────────────────────────────────────────────────
function TabVehiculos({ inputs, setInputs, results }: {
  inputs: Inputs;
  setInputs: (fn: (p: Inputs) => Inputs) => void;
  results: ReturnType<typeof calcular>;
}) {
  const ibTotal = inputs.vehicles.reduce((s, v) => s + v.ibPercent, 0);
  const obTotal = inputs.vehicles.reduce((s, v) => s + v.obPercent, 0);

  const updV = (idx: number, key: string, val: number) =>
    setInputs((p) => {
      const v = [...p.vehicles];
      v[idx] = { ...v[idx], [key]: val };
      return { ...p, vehicles: v };
    });

  return (
    <Card>
      <STitle>🚛 Tabla de Vehículos — Participación y Resultados</STitle>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-2 border-gray-200">
              <th className="text-left py-2 px-2 text-xs font-bold text-gray-600">Vehículo</th>
              <th className="text-center py-2 px-1 text-xs font-bold text-blue-600" colSpan={3}>INBOUND</th>
              <th className="w-3"></th>
              <th className="text-center py-2 px-1 text-xs font-bold text-yellow-600" colSpan={3}>OUTBOUND</th>
            </tr>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th></th>
              <th className="text-center py-1 px-1 text-xs text-gray-500">% Part.</th>
              <th className="text-center py-1 px-1 text-xs text-gray-500">SIs/veh</th>
              <th className="text-center py-1 px-1 text-xs text-blue-500 font-bold">Vehículos</th>
              <th></th>
              <th className="text-center py-1 px-1 text-xs text-gray-500">% Part.</th>
              <th className="text-center py-1 px-1 text-xs text-gray-500">SIs/veh</th>
              <th className="text-center py-1 px-1 text-xs text-yellow-600 font-bold">Vehículos</th>
            </tr>
          </thead>
          <tbody>
            {inputs.vehicles.map((v, idx) => {
              const res = results.vehicleResults.find(r => r.name === v.name);
              return (
                <tr key={v.name} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="py-2 px-2 font-semibold text-gray-700 whitespace-nowrap">{v.name}</td>
                  <td className="py-1 px-1">
                    <input type="number" min={0} max={100} step={1} value={v.ibPercent}
                      onChange={(e) => updV(idx, 'ibPercent', clamp(pf(e.target.value), 0, 100))}
                      className="w-16 rounded border border-gray-300 px-1 py-1 text-center text-sm focus:border-blue-400 focus:outline-none"
                      aria-label={`${v.name} IB %`} />
                  </td>
                  <td className="py-1 px-1">
                    <input type="number" min={0} step={1} value={v.ibSIs}
                      onChange={(e) => updV(idx, 'ibSIs', clamp(pf(e.target.value), 0, 999999))}
                      className="w-20 rounded border border-gray-300 px-1 py-1 text-center text-sm focus:border-blue-400 focus:outline-none"
                      aria-label={`${v.name} IB SIs`} />
                  </td>
                  <td className="py-1 px-2 text-center">
                    <span className="font-bold text-blue-700 bg-blue-50 rounded-full px-2 py-0.5 text-sm">
                      {res?.vehiculosIB.toLocaleString('es-MX') ?? 0}
                    </span>
                  </td>
                  <td className="text-gray-200 text-center">|</td>
                  <td className="py-1 px-1">
                    <input type="number" min={0} max={100} step={1} value={v.obPercent}
                      onChange={(e) => updV(idx, 'obPercent', clamp(pf(e.target.value), 0, 100))}
                      className="w-16 rounded border border-gray-300 px-1 py-1 text-center text-sm focus:border-yellow-400 focus:outline-none"
                      aria-label={`${v.name} OB %`} />
                  </td>
                  <td className="py-1 px-1">
                    <input type="number" min={0} step={1} value={v.obSIs}
                      onChange={(e) => updV(idx, 'obSIs', clamp(pf(e.target.value), 0, 999999))}
                      className="w-20 rounded border border-gray-300 px-1 py-1 text-center text-sm focus:border-yellow-400 focus:outline-none"
                      aria-label={`${v.name} OB SIs`} />
                  </td>
                  <td className="py-1 px-2 text-center">
                    <span className="font-bold text-yellow-700 bg-yellow-50 rounded-full px-2 py-0.5 text-sm">
                      {res?.vehiculosOB.toLocaleString('es-MX') ?? 0}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-gray-200 font-bold bg-gray-50">
              <td className="py-2 px-2 text-gray-600">Total</td>
              <td className={`py-2 px-2 text-center text-sm ${ibTotal !== 100 ? 'text-red-600' : 'text-green-600'}`}>{ibTotal}%</td>
              <td></td>
              <td className="py-2 px-2 text-center text-blue-700">{results.totalVehicIB.toLocaleString('es-MX')}</td>
              <td></td>
              <td className={`py-2 px-2 text-center text-sm ${obTotal !== 0 && obTotal !== 100 ? 'text-red-600' : 'text-green-600'}`}>{obTotal}%</td>
              <td></td>
              <td className="py-2 px-2 text-center text-yellow-700">{results.totalVehicOB.toLocaleString('es-MX')}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      {(ibTotal !== 100 || (obTotal !== 0 && obTotal !== 100)) && (
        <p className="mt-3 text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          ⚠️ IB = {ibTotal}% | OB = {obTotal}% — deben sumar 100% cada uno.
        </p>
      )}
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: Tiempos de Patio
// ─────────────────────────────────────────────────────────────────────────────
function TimesCard({ label, color, times, onChange }: {
  label: string; color: string; times: YardTimes;
  onChange: (path: string, v: number) => void;
}) {
  return (
    <Card>
      <STitle>
        <span className={`inline-block w-5 h-5 ${color} rounded mr-2`}></span>
        {label}
      </STitle>
      <div className="space-y-3 mb-4">
        <NumInput label="Tiempo entrada eclusa" value={times.entradaEclusa} unit="min/veh"
          min={0} max={60} step={0.5} onChange={(v) => onChange('entradaEclusa', v)} />
        <NumInput label="Tiempo salida eclusa" value={times.salidaEclusa} unit="min/veh"
          min={0} max={60} step={0.5} onChange={(v) => onChange('salidaEclusa', v)} />
        <NumInput label="Espera externa (pre checkin)" value={times.esperaExterna} unit="min"
          min={0} max={120} step={1} onChange={(v) => onChange('esperaExterna', v)} />
        <NumInput label="Espera interna (Gate → Asig.)" value={times.esperaInterna} unit="min"
          min={0} max={120} step={1} onChange={(v) => onChange('esperaInterna', v)} />
      </div>

      <p className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-2">Tiempos en doca por tipo de vehículo</p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="text-left py-1 px-1 text-gray-500">Vehículo</th>
              <th className="text-center py-1 px-1 text-blue-500">IB Ext (min)</th>
              <th className="text-center py-1 px-1 text-blue-300">IB Int (min)</th>
              <th className="text-center py-1 px-1 text-yellow-500">OB Ext (min)</th>
            </tr>
          </thead>
          <tbody>
            {VEHICLE_TYPES.map((vName) => {
              const dt = times.vehicleDocaTimes[vName];
              return (
                <tr key={vName} className="border-b border-gray-50">
                  <td className="py-1 px-1 font-semibold text-gray-700">{vName}</td>
                  <td className="py-1 px-1">
                    <input type="number" min={0} max={600} step={1} value={dt.ibExt}
                      onChange={(e) => onChange(`vehicleDocaTimes.${vName}.ibExt`, clamp(pf(e.target.value), 0, 600))}
                      className="w-16 rounded border border-gray-300 px-1 py-0.5 text-center text-xs focus:outline-none focus:border-blue-400"
                      aria-label={`${vName} IB Ext`} />
                  </td>
                  <td className="py-1 px-1">
                    <input type="number" min={0} max={600} step={1} value={dt.ibInt}
                      onChange={(e) => onChange(`vehicleDocaTimes.${vName}.ibInt`, clamp(pf(e.target.value), 0, 600))}
                      className="w-16 rounded border border-gray-300 px-1 py-0.5 text-center text-xs focus:outline-none focus:border-blue-300"
                      aria-label={`${vName} IB Int`} />
                  </td>
                  <td className="py-1 px-1">
                    <input type="number" min={0} max={600} step={1} value={dt.obExt}
                      onChange={(e) => onChange(`vehicleDocaTimes.${vName}.obExt`, clamp(pf(e.target.value), 0, 600))}
                      className="w-16 rounded border border-gray-300 px-1 py-0.5 text-center text-xs focus:outline-none focus:border-yellow-400"
                      aria-label={`${vName} OB Ext`} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function TabTiempos({ inputs, setInputs }: {
  inputs: Inputs; setInputs: (fn: (p: Inputs) => Inputs) => void;
}) {
  const updTimes = (op: 'timesFull' | 'timesXD' | 'timesSVC', path: string, v: number) => {
    setInputs((p) => {
      const parts = path.split('.');
      if (parts.length === 1) {
        return { ...p, [op]: { ...p[op], [path]: v } };
      }
      // vehicleDocaTimes.VehicleName.field
      const [, vName, field] = parts;
      return {
        ...p,
        [op]: {
          ...p[op],
          vehicleDocaTimes: {
            ...p[op].vehicleDocaTimes,
            [vName]: { ...p[op].vehicleDocaTimes[vName as VehicleTypeName], [field]: v },
          },
        },
      };
    });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {(inputs.siteTypes.includes('FULL') || inputs.siteTypes.includes('RC')) && (
        <TimesCard label="Full / Receiving" color="bg-blue-500"
          times={inputs.timesFull} onChange={(path, v) => updTimes('timesFull', path, v)} />
      )}
      {inputs.siteTypes.includes('XD') && (
        <TimesCard label="Crossdocking" color="bg-purple-500"
          times={inputs.timesXD} onChange={(path, v) => updTimes('timesXD', path, v)} />
      )}
      {inputs.siteTypes.includes('SVC') && (
        <TimesCard label="Service Center" color="bg-teal-500"
          times={inputs.timesSVC} onChange={(path, v) => updTimes('timesSVC', path, v)} />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: Curva Horaria
// ─────────────────────────────────────────────────────────────────────────────
function CurveInput({ label, color, curve, results, totalVehic, onChange }: {
  label: string; color: string; curve: number[];
  results: ReturnType<typeof calcular>; totalVehic: number;
  onChange: (idx: number, v: number) => void;
}) {
  const total = curve.reduce((s, v) => s + v, 0);
  const chartData = curve.map((pct, h) => ({
    hora: `${String(h).padStart(2, '0')}h`,
    vehiculos: Math.round(totalVehic * pct / (total || 100) * 10) / 10,
  }));

  return (
    <Card>
      <STitle>{label}</STitle>
      <p className="text-xs text-gray-500 mb-3">
        Suma actual: <span className={total === 100 ? 'text-green-600 font-bold' : 'text-red-500 font-bold'}>{total}%</span>
        {total !== 100 && " — debe sumar 100%"}
      </p>
      <div className="grid grid-cols-6 gap-1 mb-4">
        {curve.map((pct, h) => (
          <div key={h} className="text-center">
            <p className="text-xs text-gray-400 mb-0.5">{String(h).padStart(2, '0')}h</p>
            <input type="number" min={0} max={100} step={0.1} value={pct}
              onChange={(e) => onChange(h, clamp(pf(e.target.value), 0, 100))}
              className="w-full rounded border border-gray-300 px-1 py-1 text-center text-xs focus:border-blue-400 focus:outline-none"
              aria-label={`Hora ${h}`} />
          </div>
        ))}
      </div>
      <p className="text-xs font-semibold text-gray-600 mb-2">Vehículos por hora</p>
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={chartData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="hora" tick={{ fontSize: 8 }} interval={2} />
          <YAxis tick={{ fontSize: 9 }} />
          <Tooltip formatter={(v: number) => [`${v} veh`, 'Vehículos']} />
          <Bar dataKey="vehiculos" fill={color} radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </Card>
  );
}

function TabCurva({ inputs, setInputs, results }: {
  inputs: Inputs; setInputs: (fn: (p: Inputs) => Inputs) => void;
  results: ReturnType<typeof calcular>;
}) {
  const updIB = (idx: number, v: number) =>
    setInputs((p) => { const c = [...p.hourlyCurveIB]; c[idx] = v; return { ...p, hourlyCurveIB: c }; });
  const updOB = (idx: number, v: number) =>
    setInputs((p) => { const c = [...p.hourlyCurveOB]; c[idx] = v; return { ...p, hourlyCurveOB: c }; });

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <CurveInput label="📥 Curva Horaria — Llegada de Vehículos (IB)" color="#3483FA"
        curve={inputs.hourlyCurveIB} results={results}
        totalVehic={results.totalVehicIB} onChange={updIB} />
      <CurveInput label="📤 Curva Horaria — Salida de Vehículos (OB)" color="#FFB800"
        curve={inputs.hourlyCurveOB} results={results}
        totalVehic={results.totalVehicOB} onChange={updOB} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: Capacidades
// ─────────────────────────────────────────────────────────────────────────────
function TabCapacidades({ results }: { results: ReturnType<typeof calcular> }) {
  const eclusaChartData = results.hourlyEclusa.map((r) => ({
    hora: `${String(r.hour).padStart(2, '0')}h`,
    eclusas: r.eclusasNeeded,
  }));

  const docasIBChartData = results.hourlyDocasIB.map((r, i) => ({
    hora: `${String(i).padStart(2, '0')}h`,
    total: r.total,
  }));

  const docasOBChartData = results.hourlyDocasOB.map((r, i) => ({
    hora: `${String(i).padStart(2, '0')}h`,
    total: r.total,
  }));

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-3 gap-4">
        <KpiCard label="Éclusas recomendadas" value={results.maxEclusas} sub="máximo hora a hora" color="green" />
        <KpiCard label="Docas IB recomendadas" value={results.maxDocasIB} sub="máximo hora a hora" color="blue" />
        <KpiCard label="Docas OB recomendadas" value={results.maxDocasOB} sub="máximo hora a hora" color="yellow" />
      </div>

      {/* Éclusas */}
      <Card>
        <STitle>🚪 Éclusas necesarias por hora (IB + OB)</STitle>
        <p className="text-xs text-gray-500 mb-3">
          Cálculo: (Vehículos IB hora × Tiempo entrada eclusa + Vehículos OB hora × Tiempo salida eclusa) ÷ 60
        </p>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={eclusaChartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="hora" tick={{ fontSize: 9 }} interval={1} />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip formatter={(v: number) => [`${v}`, 'Éclusas']} />
            <ReferenceLine y={results.maxEclusas} stroke="#22c55e" strokeDasharray="4 4"
              label={{ value: `Máx: ${results.maxEclusas}`, fill: '#16a34a', fontSize: 11 }} />
            <Bar dataKey="eclusas" fill="#3483FA" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-1 px-2 text-gray-500">Hora</th>
                <th className="text-right py-1 px-2 text-blue-500">Veh. IB</th>
                <th className="text-right py-1 px-2 text-yellow-500">Veh. OB</th>
                <th className="text-right py-1 px-2 text-gray-500">Total veh.</th>
                <th className="text-right py-1 px-2 text-gray-700 font-bold">Éclusas</th>
              </tr>
            </thead>
            <tbody>
              {results.hourlyEclusa.map((r) => (
                <tr key={r.hour} className={`border-b border-gray-50 ${r.eclusasNeeded === results.maxEclusas ? 'bg-green-50 font-bold' : 'hover:bg-gray-50'}`}>
                  <td className="py-1 px-2">{String(r.hour).padStart(2, '0')}:00</td>
                  <td className="py-1 px-2 text-right text-blue-600">{r.vehicIBHour}</td>
                  <td className="py-1 px-2 text-right text-yellow-600">{r.vehicOBHour}</td>
                  <td className="py-1 px-2 text-right">{r.totalVehicHour}</td>
                  <td className="py-1 px-2 text-right font-semibold">
                    {r.eclusasNeeded}
                    {r.eclusasNeeded === results.maxEclusas && " ✅"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Docas IB */}
      <Card>
        <STitle>📥 Docas Inbound necesarias por hora (por tipo de vehículo)</STitle>
        <p className="text-xs text-gray-500 mb-3">
          Cálculo: Vehículos tipo × Tiempo doca IB ext ÷ 60 — sumado por todos los tipos
        </p>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={docasIBChartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="hora" tick={{ fontSize: 9 }} interval={1} />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip formatter={(v: number) => [`${v}`, 'Docas IB']} />
            <ReferenceLine y={results.maxDocasIB} stroke="#3483FA" strokeDasharray="4 4"
              label={{ value: `Máx: ${results.maxDocasIB}`, fill: '#1d6fe8', fontSize: 11 }} />
            <Bar dataKey="total" fill="#3483FA" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-1 px-2 text-gray-500">Hora</th>
                {VEHICLE_TYPES.map(vt => (
                  <th key={vt} className="text-right py-1 px-2 text-gray-500">{vt}</th>
                ))}
                <th className="text-right py-1 px-2 font-bold text-gray-700">Total</th>
              </tr>
            </thead>
            <tbody>
              {results.hourlyDocasIB.map((r, i) => (
                <tr key={i} className={`border-b border-gray-50 ${r.total === results.maxDocasIB ? 'bg-blue-50 font-bold' : 'hover:bg-gray-50'}`}>
                  <td className="py-1 px-2">{String(i).padStart(2, '0')}:00</td>
                  {VEHICLE_TYPES.map(vt => (
                    <td key={vt} className="py-1 px-2 text-right text-gray-600">{r.byVehicle[vt] ?? 0}</td>
                  ))}
                  <td className="py-1 px-2 text-right font-semibold text-blue-700">
                    {r.total}{r.total === results.maxDocasIB && " ✅"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Docas OB */}
      <Card>
        <STitle>📤 Docas Outbound necesarias por hora (por tipo de vehículo)</STitle>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={docasOBChartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="hora" tick={{ fontSize: 9 }} interval={1} />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip formatter={(v: number) => [`${v}`, 'Docas OB']} />
            <ReferenceLine y={results.maxDocasOB} stroke="#FFB800" strokeDasharray="4 4"
              label={{ value: `Máx: ${results.maxDocasOB}`, fill: '#b45309', fontSize: 11 }} />
            <Bar dataKey="total" fill="#FFB800" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-1 px-2 text-gray-500">Hora</th>
                {VEHICLE_TYPES.map(vt => (
                  <th key={vt} className="text-right py-1 px-2 text-gray-500">{vt}</th>
                ))}
                <th className="text-right py-1 px-2 font-bold text-gray-700">Total</th>
              </tr>
            </thead>
            <tbody>
              {results.hourlyDocasOB.map((r, i) => (
                <tr key={i} className={`border-b border-gray-50 ${r.total === results.maxDocasOB ? 'bg-yellow-50 font-bold' : 'hover:bg-gray-50'}`}>
                  <td className="py-1 px-2">{String(i).padStart(2, '0')}:00</td>
                  {VEHICLE_TYPES.map(vt => (
                    <td key={vt} className="py-1 px-2 text-right text-gray-600">{r.byVehicle[vt] ?? 0}</td>
                  ))}
                  <td className="py-1 px-2 text-right font-semibold text-yellow-700">
                    {r.total}{r.total === results.maxDocasOB && " ✅"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: Nave Finalista
// ─────────────────────────────────────────────────────────────────────────────
function TabNave({ inputs, setInputs }: {
  inputs: Inputs; setInputs: (fn: (p: Inputs) => Inputs) => void;
}) {
  const f = inputs.facility;
  const updF = (key: keyof typeof f, val: number | string) =>
    setInputs((p) => ({ ...p, facility: { ...p.facility, [key]: val } }));

  const docasIntCalc = f.m2Sitio > 0 ? Math.floor(f.m2Sitio / 545) : 0;
  const docasExtCalc = f.m2Sitio > 0 ? Math.floor(f.m2Sitio / 500) : 0;

  return (
    <div className="space-y-6">
      <Card>
        <STitle>🏗️ Modo de Análisis de Nave</STitle>
        <div className="grid grid-cols-2 gap-4">
          {(['supuestos', 'masterplan'] as const).map((mode) => (
            <button key={mode} onClick={() => updF('mode', mode)}
              className={`rounded-xl border-2 px-4 py-4 text-left transition-all ${f.mode === mode ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}>
              <p className="font-bold text-sm text-gray-800">
                {mode === 'supuestos' ? '📐 Supuestos por m²' : '📋 Master Plan'}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {mode === 'supuestos'
                  ? 'Sin nave finalista. Calculas docas desde el metraje del sitio.'
                  : 'Ya tienes nave finalista con entradas, salidas y docas identificadas.'}
              </p>
            </button>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {f.mode === 'supuestos' ? (
          <Card>
            <STitle>📐 Cálculo por Metraje</STitle>
            <div className="space-y-3">
              <NumInput label="Tamaño del sitio (m²)" value={f.m2Sitio} unit="m²" step={500}
                onChange={(v) => updF('m2Sitio', v)} />
              <div className="rounded-lg bg-blue-50 border border-blue-100 px-4 py-3 space-y-1">
                <p className="text-xs font-semibold text-blue-700">Docas calculadas automáticamente:</p>
                <p className="text-sm text-blue-800">🏭 Docas internas: <b>{docasIntCalc}</b> <span className="text-xs opacity-70">(m² ÷ 545)</span></p>
                <p className="text-sm text-blue-800">🚪 Docas externas: <b>{docasExtCalc}</b> <span className="text-xs opacity-70">(m² ÷ 500)</span></p>
              </div>
              <NumInput label="Éclusas disponibles" value={f.eclusasDisp} unit="unidades" max={50}
                onChange={(v) => updF('eclusasDisp', v)} />
            </div>
          </Card>
        ) : (
          <Card>
            <STitle>📋 Inputs Nave Finalista</STitle>
            <div className="space-y-3">
              <NumInput label="Éclusas disponibles" value={f.eclusasDisp} unit="unidades" max={50} onChange={(v) => updF('eclusasDisp', v)} />
              <NumInput label="Docas externas IB" value={f.docasExtIBDisp} unit="unidades" onChange={(v) => updF('docasExtIBDisp', v)} />
              <NumInput label="Docas externas OB" value={f.docasExtOBDisp} unit="unidades" onChange={(v) => updF('docasExtOBDisp', v)} />
              <NumInput label="Docas internas IB" value={f.docasIntIBDisp} unit="unidades" onChange={(v) => updF('docasIntIBDisp', v)} />
              <NumInput label="Docas internas OB" value={f.docasIntOBDisp} unit="unidades" onChange={(v) => updF('docasIntOBDisp', v)} />
            </div>
          </Card>
        )}
        <Card>
          <STitle>🅿️ Estacionamientos Disponibles</STitle>
          <div className="space-y-3">
            <NumInput label="Vagas externas fretados/buses" value={f.vagasExtFretados} unit="unidades" onChange={(v) => updF('vagasExtFretados', v)} />
            <NumInput label="Vagas internos carretas" value={f.vagasIntCarretas} unit="unidades" onChange={(v) => updF('vagasIntCarretas', v)} />
            <NumInput label="Vagas externos carretas" value={f.vagasExtCarretas} unit="unidades" onChange={(v) => updF('vagasExtCarretas', v)} />
            <NumInput label="Vagas ADM" value={f.vagasADM} unit="unidades" onChange={(v) => updF('vagasADM', v)} />
          </div>
        </Card>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: Resultados
// ─────────────────────────────────────────────────────────────────────────────
function TabResultados({ results }: { results: ReturnType<typeof calcular> }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="Volumen Peak Day" value={results.volumenPeakDay.toLocaleString('es-MX')} sub="shipments" color="blue" />
        <KpiCard label="Éclusas recomendadas" value={results.maxEclusas} sub="máx. curva horaria" color="green" />
        <KpiCard label="Docas IB recomendadas" value={results.maxDocasIB} sub="máx. curva horaria" color="blue" />
        <KpiCard label="Docas OB recomendadas" value={results.maxDocasOB} sub="máx. curva horaria" color="yellow" />
      </div>

      <Card>
        <STitle>⚠️ Tabla de Supuestos — Análisis de Riesgo</STitle>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-2 border-gray-200 bg-gray-50">
                <th className="text-left py-3 px-4 text-xs font-bold text-gray-600">Recurso</th>
                <th className="text-center py-3 px-4 text-xs font-bold text-gray-600">Disponible</th>
                <th className="text-center py-3 px-4 text-xs font-bold text-gray-600">Necesario (escenario)</th>
                <th className="text-center py-3 px-4 text-xs font-bold text-gray-600">Riesgo</th>
              </tr>
            </thead>
            <tbody>
              {results.resourceTable.map((row) => (
                <tr key={row.recurso} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4 text-gray-700 font-medium">{row.recurso}</td>
                  <td className="py-3 px-4 text-center text-gray-700">
                    {typeof row.disponible === 'string'
                      ? <span className="text-gray-400 italic">{row.disponible}</span>
                      : row.disponible}
                  </td>
                  <td className="py-3 px-4 text-center font-semibold">{row.necesario}</td>
                  <td className="py-3 px-4 text-center">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${RISK_COLORS[row.risk]}`}>
                      <span className={`w-2 h-2 rounded-full ${RISK_DOTS[row.risk]}`}></span>
                      {RISK_LABELS[row.risk]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs text-gray-500">
          <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-green-500"></span>Sin riesgo: ≥ 100%</div>
          <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-yellow-400"></span>Bajo: 90–99%</div>
          <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-orange-400"></span>Moderado: 75–89%</div>
          <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-red-500"></span>Alto: &lt; 75%</div>
        </div>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────────────────────────────────────
const TABS = [
  { id: 'config',       label: '⚙️ Config' },
  { id: 'vehiculos',    label: '🚛 Vehículos' },
  { id: 'tiempos',      label: '⏱️ Tiempos' },
  { id: 'curva',        label: '📈 Curva Horaria' },
  { id: 'capacidades',  label: '🏭 Capacidades' },
  { id: 'nave',         label: '🏗️ Nave' },
  { id: 'resultados',   label: '📊 Resultados' },
] as const;

type TabId = typeof TABS[number]['id'];

export default function Home() {
  const [inputs, setInputs] = useState<Inputs>(DEFAULT_INPUTS);
  const [activeTab, setActiveTab] = useState<TabId>('config');
  const results = useMemo(() => calcular(inputs), [inputs]);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-[#FFE600] shadow-sm sticky top-0 z-10">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#3483FA] rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 11h.01M12 11h.01M15 11h.01M4 19h16a2 2 0 002-2V7a2 2 0 00-2-2H4a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-base font-bold text-gray-900 leading-tight">Calculadora de Patio</h1>
              <p className="text-xs text-gray-700">MercadoLibre · Dimensionamiento Operacional</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs bg-white/60 rounded-full px-3 py-1 font-medium text-gray-700">
              {inputs.siteTypes.map((s) => SITE_LABELS[s]).join(' + ')}
            </span>
            <span className="text-xs bg-white/60 rounded-full px-3 py-1 font-bold text-gray-800">
              {results.volumenPeakDay.toLocaleString('es-MX')} SIs peak
            </span>
          </div>
        </div>
      </header>

      <div className="bg-white border-b border-gray-200 sticky top-[60px] z-10">
        <div className="mx-auto max-w-7xl px-4 flex overflow-x-auto gap-1 py-2">
          {TABS.map((tab) => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'bg-[#3483FA] text-white shadow'
                  : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'
              }`}>
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {activeTab === 'config'      && <TabConfig inputs={inputs} setInputs={setInputs} results={results} />}
        {activeTab === 'vehiculos'   && <TabVehiculos inputs={inputs} setInputs={setInputs} results={results} />}
        {activeTab === 'tiempos'     && <TabTiempos inputs={inputs} setInputs={setInputs} />}
        {activeTab === 'curva'       && <TabCurva inputs={inputs} setInputs={setInputs} results={results} />}
        {activeTab === 'capacidades' && <TabCapacidades results={results} />}
        {activeTab === 'nave'        && <TabNave inputs={inputs} setInputs={setInputs} />}
        {activeTab === 'resultados'  && <TabResultados results={results} />}
      </main>

      <footer className="mt-10 pb-6 text-center text-xs text-gray-400">
        Calculadora de Patio v3 · MercadoLibre Operations · {new Date().getFullYear()}
      </footer>
    </div>
  );
}
