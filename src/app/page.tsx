'use client';

import { useAuth } from '@/context/AuthContext';
import { StoreProvider } from '@/context/StoreContext';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { collection, doc, getDoc, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import LeaderModal from '@/components/LeaderModal';
import PinModal from '@/components/PinModal';
import HistorialVentasDiaModal from '@/components/HistorialVentasDiaModal';
import NotificacionesPanel from '@/components/NotificacionesPanel';
import InstallPWA from '@/components/InstallPWA';
import HistorialAcumuladoModal from '@/components/HistorialAcumuladoModal';
import TutorialModal from '@/components/TutorialModal';
import DinamicaProgressModal from '@/components/DinamicaProgressModal';
import CelebracionVenta from '@/components/CelebracionVenta';
import NavidadFondo from '@/components/NavidadFondo';
import { Estrella, BolaNavidad, RegaloNavidad, Guirnalda, mensajeNavidad, MuniecoAsomado } from '@/components/NavidadAdornos';
import { TEMPORADA_NAVIDAD, mensajeFechaEspecial } from '@/lib/temporada';
import { totalReal, barColor, calcularComisionPorPuntaje, sinIva, SIGUIENTE_NIVEL, type ComisionResult, type ConfigRanking } from '@/lib/reglas';
import { calcularScores, ordenarPorScore, posicionesPorScore, useConfigRanking } from '@/lib/ranking';
import PuntajeRanking from '@/components/PuntajeRanking';
import { ivaAlPagar, ivaAlRegistrar, registraSinIva } from '@/lib/iva';
import ChipsMotivacion from '@/components/ChipsMotivacion';
import {
  calcularRacha, calcularInsignias, mayorProgresoSemana, mejorMesAnterior, minimoRecord, hitoEquipoCruzado,
  minutosRestantes, formatoRestante, restarDias, diaSemana, type DocVentas, type Racha,
} from '@/lib/motivacion';
import type { ContextoMotivacion } from '@/components/HistorialVentasDiaModal';
import { calcularMetas, distribuirIndicador } from '@/lib/calcularMetas';

interface Asesor {
  id: string;
  nombre: string;
  apellido: string;
  cargo: string;
  fotoBase64: string;
  pinHash?: string;
}

interface RegistroDia {
  monto: number;
  unidades: number;
  transacciones: number;
  fecha: string;
  creadoEn?: string;
}

interface VentaMes {
  asesorId: string;
  totalVentas: number;
  totalUnidades: number;
  totalTransacciones: number;
  registros?: RegistroDia[];
  acumuladoMes?: { monto: number; unidades: number; transacciones: number };
  acumulados?: unknown[];
}

interface MetaDia {
  upt: number;
  avt?: number;
  txn: number;
  uds: number;
  monto?: number;
  asesoresIds?: string[];
}

interface Meta {
  montoTotal: number;
  asesores: Record<string, { diasLaborados: number }>;
  metaTransacciones?: number;
  metaUnidades?: number;
  metaUPT?: number;
  metaAVT?: number;
  metasPorDia?: Record<string, MetaDia>;
  ivaVentas?: number;
  ventasSinIva?: boolean;
}

interface RegistroDinamica {
  cantidad: number;
  creadoEn: string;
}

interface Dinamica {
  id: string;
  nombre: string;
  meta: number;
  fecha: string;
  activa: boolean;
  asesoresIds: string[];
  progreso: Record<string, number>;
  registros?: Record<string, RegistroDinamica[]>;
  horaLimite?: string;
}

interface Aplauso {
  id: string;
  asesorId: string;
  mensaje: string;
  fecha: string;
  creadoEn?: { seconds: number } | null;
}

function useAhora(intervaloMs: number) {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), intervaloMs);
    return () => clearInterval(t);
  }, [intervaloMs]);
  return ahora;
}

function mesActual() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function fechaHoy() {
  return new Date().toLocaleDateString('fr-CA');
}


function formatCurrency(n: number) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);
}

const MEDALS = ['🥇', '🥈', '🥉'];
const FRASES = [
  'Cada venta te acerca al siguiente nivel',
  'El cliente de hoy es el récord de mañana',
  'Que cada venta brille como una luz de Navidad ✨',
  'Una venta más marca la diferencia',
  'El ranking se gana venta a venta',
  'Hoy es un buen día para superar tu marca',
  'Las metas grandes se logran en equipo',
];
const RANK_COLORS = [
  'border-gold/70 bg-gradient-to-br from-[#F9F4E8] via-white to-white ring-1 ring-gold/40',
  'border-[#C3CAD3] bg-gradient-to-br from-[#F1F3F6] via-white to-white',
  'border-[#D9B48C] bg-gradient-to-br from-[#FBF1E6] via-white to-white',
];

function Top1Badge() {
  return (
    <span className="absolute -top-2.5 -right-2.5 inline-flex items-center gap-1 pl-2.5 pr-3 py-1 rounded-full text-[11px] font-semibold text-gold-text bg-gold-light ring-1 ring-gold/60 shadow-[0_4px_12px_rgba(0,59,109,0.12)]">
      <span aria-hidden="true">🏆</span> Top ventas
    </span>
  );
}



function motivacion(p: number) {
  if (p >= 120) return { text: '¡Top absoluto!',   color: 'text-sky-700 bg-gradient-to-r from-sky-50 to-cyan-50 border border-sky-200/60' };
  if (p >= 110) return { text: '¡Por encima!',     color: 'text-indigo-700 bg-gradient-to-r from-blue-50 to-indigo-50 border border-indigo-200/60' };
  if (p >= 100) return { text: '¡Meta cumplida!',  color: 'text-emerald-700 bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200/60' };
  if (p >= 75)  return { text: '¡Casi lo logras!', color: 'text-teal-700 bg-gradient-to-r from-teal-50 to-emerald-50 border border-teal-200/60' };
  if (p >= 50)  return { text: '¡Buen ritmo!',     color: 'text-amber-700 bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200/60' };
  if (p >= 25)  return { text: '¡Sigue adelante!', color: 'text-orange-700 bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200/60' };
  return { text: '¡Empieza hoy!', color: 'text-orange-700 bg-orange-50 border border-orange-300/60' };
}

function pctColor(pct: number): string {
  if (pct >= 100) return 'text-green-600';
  if (pct >= 80)  return 'text-amber-600';
  return 'text-orange-600';
}

function indicatorBarFill(pct: number): string {
  if (pct >= 100) return 'bg-gradient-to-r from-emerald-400 to-green-500';
  if (pct >= 80)  return 'bg-gradient-to-r from-amber-400 to-yellow-400';
  return 'bg-gradient-to-r from-orange-400 to-orange-500';
}


// La meta diaria por asesor puede no ser entera (75 uds / 6 = 12.5): se muestra el valor con el que
// realmente se calcula el %, para que "15 / 12.5 → 120%" cuadre a la vista.
function formatMetaDia(n: number) {
  return Number.isInteger(n) ? String(n) : n.toLocaleString('es-CO', { maximumFractionDigits: 1 });
}

function ordinal(n: number) {
  return `${n}º`;
}

// Un solo mensaje por tarjeta: del 2º al 4º persiguen al de arriba en PUNTOS del ranking (con su
// equivalente aproximado en dinero); del 5º en adelante, lo que ganan subiendo de comisión.
function AvisoMotivador({ index, vendido, avt, metaMensual, score, pesoVenta, iva, arriba }: {
  index: number;
  vendido: number;
  avt: number | null;
  metaMensual: number;
  score: number | null;
  pesoVenta: number;
  iva: number;
  arriba: { nombre: string; total: number; score: number | null } | null;
}) {
  if (index === 0) return null;

  const persecucion = arriba && index <= 3 ? (() => {
    if (score !== null && arriba.score !== null) {
      const gapPts = arriba.score - score;
      // 1 punto de venta ≈ metaMensual / (100 · pesoVenta) en dinero (aprox.: no cuenta el efecto en UPT/AVT).
      const gapDinero = metaMensual > 0 && pesoVenta > 0 ? (gapPts * metaMensual) / (100 * pesoVenta) : null;
      return { gapPts, gapDinero, nombre: arriba.nombre };
    }
    return { gapPts: null, gapDinero: arriba.total - vendido, nombre: arriba.nombre };
  })() : null;

  // Siguiente tramo según el cumplimiento total (puntaje), como la hoja de la empresa.
  const cumpl = score ?? (metaMensual > 0 ? (vendido / metaMensual) * 100 : 0);
  const nivel = metaMensual > 0 && pesoVenta > 0 ? SIGUIENTE_NIVEL.find((n) => cumpl < n.pct) : undefined;
  const comision = nivel ? (() => {
    const falta = ((nivel.pct - cumpl) * metaMensual) / (100 * pesoVenta);
    return { falta, label: nivel.label, tasa: nivel.tasa, gana: sinIva(vendido + falta, iva) * (nivel.tasa / 100) };
  })() : null;

  let contenido: React.ReactNode = null;
  if (persecucion) {
    const empate = persecucion.gapPts !== null ? persecucion.gapPts <= 0.05 : (persecucion.gapDinero ?? 0) <= 0;
    const ventas = avt && avt > 0 && persecucion.gapDinero && persecucion.gapDinero > 0 ? Math.ceil(persecucion.gapDinero / avt) : null;
    contenido = empate ? (
      <><span aria-hidden="true">🔥</span> <span>¡Empatado con <b className="text-heading">{persecucion.nombre}</b>! Una venta más y pasas al {ordinal(index)} lugar</span></>
    ) : persecucion.gapPts !== null ? (
      <><span aria-hidden="true">🎯</span> <span>Te faltan <b className="text-heading tabular-nums">{persecucion.gapPts.toFixed(1)} pts</b> para pasar a <b className="text-heading">{persecucion.nombre}</b>{persecucion.gapDinero !== null && <> · ≈ <b className="text-heading tabular-nums">{formatCurrency(persecucion.gapDinero)}</b> en ventas{ventas !== null && <> (unas {ventas} de tu ticket promedio)</>}</>}</span></>
    ) : (
      <><span aria-hidden="true">🎯</span> <span>Te faltan <b className="text-heading tabular-nums">{formatCurrency(persecucion.gapDinero ?? 0)}</b> para pasar a <b className="text-heading">{persecucion.nombre}</b>{ventas !== null && <> · unas <b className="text-heading tabular-nums">{ventas} {ventas === 1 ? 'venta' : 'ventas'}</b> de tu ticket promedio</>}</span></>
    );
  } else if (comision) {
    contenido = (
      <><span aria-hidden="true">💰</span> <span>Te faltan ≈ <b className="text-heading tabular-nums">{formatCurrency(comision.falta)}</b> en ventas para la comisión {comision.label} ({comision.tasa.toLocaleString('es-CO')}%) · tu comisión sería <b className="text-accent-text tabular-nums">{formatCurrency(comision.gana)}</b></span></>
    );
  }
  if (!contenido) return null;

  return (
    <p className="flex items-start gap-2 mb-4 -mt-1 rounded-lg bg-gray-50 border border-gray-100 px-3 py-2 text-[12px] leading-snug text-gray-600 [text-wrap:pretty]">
      {contenido}
    </p>
  );
}

const COMISION_ROWS: { talento: ComisionResult['talento']; label: string; rango: string; pago: string; bg: string; text: string; border: string }[] = [
  { talento: 'amarillo', label: 'Amarillo', rango: '90% – 99.99%',  pago: '0.65%', bg: 'bg-yellow-50',  text: 'text-yellow-800', border: 'border-yellow-300' },
  { talento: 'verde',    label: 'Verde',    rango: '100% – 109.99%', pago: '1.10%', bg: 'bg-green-50',   text: 'text-green-800',  border: 'border-green-300'  },
  { talento: 'azul',     label: 'Azul',     rango: '110% – 119.99%', pago: '1.20%', bg: 'bg-blue-50',    text: 'text-blue-800',   border: 'border-blue-300'   },
  { talento: 'celeste',  label: 'Celeste',  rango: '≥ 120%',         pago: '1.30%', bg: 'bg-sky-50',     text: 'text-sky-800',    border: 'border-sky-300'    },
];

// Tramo por cumplimiento total (puntaje) y pago sobre la venta real completa, como la hoja de la empresa.
function TablaComisionesAsesor({ meta, vendido, score, pesoVenta, iva, sinIvaYa = false }: { meta: number; vendido: number; score: number | null; pesoVenta: number; iva: number; sinIvaYa?: boolean }) {
  if (meta <= 0) return null;
  const { talento, comision, falta90, falta100, falta110, falta120, pago, baseSinIva } = calcularComisionPorPuntaje(meta, vendido, score, pesoVenta, iva);
  return (
    <div className="mt-3 rounded-md border border-gray-200 overflow-hidden">
      <div className="px-3 pt-2.5 pb-1.5 border-b border-gray-200 bg-gray-50">
        <p className="text-[11px] font-medium text-gray-400 uppercase tracking-[0.06em]">Comisiones</p>
      </div>
      <table className="w-full text-[12px] border-collapse">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-200">
            <th className="px-3 py-2 text-left font-medium text-gray-400">Talento</th>
            <th className="px-3 py-2 text-center font-medium text-gray-400">Cumplimiento total</th>
            <th className="px-3 py-2 text-right font-medium text-gray-400">Pago</th>
          </tr>
        </thead>
        <tbody>
          {COMISION_ROWS.map((row) => {
            const isActive = talento === row.talento;
            return (
              <tr
                key={row.talento}
                className={`border-b border-gray-100 last:border-0 transition-colors ${isActive ? `${row.bg} border-l-2 ${row.border}` : 'bg-surface'}`}
              >
                <td className={`px-3 py-2 font-semibold ${isActive ? row.text : 'text-gray-400'}`}>
                  {isActive && <span className="mr-1">›</span>}{row.label}
                </td>
                <td className={`px-3 py-2 text-center tabular-nums ${isActive ? row.text : 'text-gray-400'}`}>{row.rango}</td>
                <td className={`px-3 py-2 text-right font-bold tabular-nums ${isActive ? row.text : 'text-gray-400'}`}>{row.pago}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {comision !== null && (
        <div className="px-3 py-2 bg-gray-50 border-t border-gray-200">
          <p className="text-[12px] text-gray-400">
            Comisión estimada:{' '}
            <span className="font-semibold text-gray-800">{formatCurrency(pago)}</span>
            <span className="text-gray-400"> ({comision}% sobre {formatCurrency(baseSinIva)}{iva > 0 || sinIvaYa ? ' sin IVA' : ''})</span>
          </p>
        </div>
      )}
      {(falta90 > 0 || falta100 > 0 || falta110 > 0 || falta120 > 0) && (
        <div className="px-3 py-2.5 space-y-1.5 border-t border-gray-200">
          {falta90 > 0 && (
            <div className="flex justify-between items-center">
              <span className="text-[12px] text-gray-400">Para 90% <span className="text-yellow-600 font-medium">(Amarillo)</span> ≈</span>
              <span className="text-[12px] font-semibold text-gray-700 tabular-nums">{formatCurrency(falta90)}</span>
            </div>
          )}
          {falta100 > 0 && (
            <div className="flex justify-between items-center">
              <span className="text-[12px] text-gray-400">Para 100% <span className="text-green-600 font-medium">(Verde)</span> ≈</span>
              <span className="text-[12px] font-semibold text-gray-700 tabular-nums">{formatCurrency(falta100)}</span>
            </div>
          )}
          {falta110 > 0 && (
            <div className="flex justify-between items-center">
              <span className="text-[12px] text-gray-400">Para 110% <span className="text-blue-600 font-medium">(Azul)</span> ≈</span>
              <span className="text-[12px] font-semibold text-gray-700 tabular-nums">{formatCurrency(falta110)}</span>
            </div>
          )}
          {falta120 > 0 && (
            <div className="flex justify-between items-center">
              <span className="text-[12px] text-gray-400">Para 120% <span className="text-sky-600 font-medium">(Celeste)</span> ≈</span>
              <span className="text-[12px] font-semibold text-gray-700 tabular-nums">{formatCurrency(falta120)}</span>
            </div>
          )}
        </div>
      )}
      {falta90 === 0 && falta100 === 0 && falta120 === 0 && (
        <div className="px-3 py-2 border-t border-gray-200 bg-sky-50">
          <p className="text-[12px] text-sky-600 font-semibold text-center">🏖️ Nivel máximo alcanzado</p>
        </div>
      )}
    </div>
  );
}

function IndicatorBar({ label, value, meta, pct, barColor }: {
  label: string; value: string; meta: string | null; pct: number | null; barColor?: string;
}) {
  const textColor = pct === null ? 'text-gray-500' : pct >= 100 ? 'text-emerald-600' : pct >= 80 ? 'text-amber-600' : 'text-orange-600';
  const fill = barColor ?? indicatorBarFill(pct ?? 0);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-gray-400 w-16 shrink-0">{label}</span>
        <span className="text-xs text-gray-700 flex-1 truncate">
          {value}{meta && <span className="text-gray-400"> / {meta}</span>}
        </span>
        {pct !== null && (
          pct >= 100
            ? <span className="text-xs font-semibold shrink-0 text-emerald-600">Meta cumplida</span>
            : <span className={`text-xs font-semibold tabular-nums shrink-0 w-9 text-right ${textColor}`}>{pct.toFixed(0)}%</span>
        )}
      </div>
      {pct !== null && (
        <div className="w-full bg-gray-100 rounded-full h-1.5">
          <div
            className={`h-1.5 rounded-full transition-all duration-500 ${fill}`}
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>
      )}
    </div>
  );
}

function progresoHoy(vh: { transacciones: number; unidades: number }, mh: MetaDia | undefined): number {
  if (!mh) return 0;
  if (mh.txn > 0) return (vh.transacciones / mh.txn) * 100;
  if (mh.uds > 0) return (vh.unidades / mh.uds) * 100;
  return 0;
}

export default function Home() {
  const { user, loading: authLoading, logout } = useAuth();
  const router = useRouter();

  const [asesores, setAsesores] = useState<Asesor[]>([]);
  const [ventasMap, setVentasMap] = useState<Record<string, VentaMes>>({});
  const [meta, setMeta] = useState<Meta | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  const [showLeaderModal, setShowLeaderModal] = useState(false);
  const [pinAsesor, setPinAsesor] = useState<Asesor | null>(null);
  const [pinMode, setPinMode] = useState<'diario' | 'acumulado' | 'dinamica'>('diario');
  const [ventasAsesor, setVentasAsesor] = useState<Asesor | null>(null);
  const [acumuladoAsesor, setAcumuladoAsesor] = useState<Asesor | null>(null);
  const [showTutorial, setShowTutorial] = useState<boolean | null>(null);
  const [pinDinamicaRef, setPinDinamicaRef] = useState<Dinamica | null>(null);
  const [dinamicaProgressData, setDinamicaProgressData] = useState<{ asesor: Asesor; dinamica: Dinamica } | null>(null);
  const [celebracion, setCelebracion] = useState<{ id: number; asesorId: string; label: string; nombre?: string } | null>(null);
  // Pestañas del dashboard: null = automático (Hoy si la líder eligió quién trabaja hoy; si no, Mensual).
  const [vistaRanking, setVistaRanking] = useState<'hoy' | 'mensual' | null>(null);
  const anclaPestanasRef = useRef<HTMLDivElement>(null);
  const [docsVentas, setDocsVentas] = useState<DocVentas[]>([]);
  const [aplausos, setAplausos] = useState<Aplauso[]>([]);
  const metaTotalRef = useRef(0);
  const prevPctEquipoRef = useRef<number | null>(null);
  const prevAplausosRef = useRef<Set<string> | null>(null);
  const ahora = useAhora(30000);
  const cfgRanking = useConfigRanking(user?.uid);
  // El onSnapshot de ventas calcula posiciones por puntaje: necesita meta/config/asesores actuales sin re-suscribirse.
  const scoreCtxRef = useRef<{ ids: string[]; meta: Meta | null; cfg: ConfigRanking }>({ ids: [], meta: null, cfg: cfgRanking });
  useEffect(() => {
    scoreCtxRef.current = { ids: asesores.map((a) => a.id), meta, cfg: cfgRanking };
  }, [asesores, meta, cfgRanking]);
  // Conteos del snapshot anterior: el primer snapshot solo fija la línea base (no dispara la celebración al cargar).
  const prevVentasRef = useRef<Record<string, { registros: number; acumulados: number }> | null>(null);
  const prevPosicionesRef = useRef<Record<string, number> | null>(null);
  const ultimoMapRef = useRef<Record<string, VentaMes> | null>(null);
  // Si la meta, la config o los asesores llegan/cambian DESPUÉS del primer snapshot de ventas, la línea base
  // de posiciones quedó calculada con otros datos (p. ej. por dinero, sin meta). Se recalcula aquí para que
  // la próxima venta no dispare un "¡Subió al Nº lugar!" falso.
  useEffect(() => {
    if (!prevPosicionesRef.current || !ultimoMapRef.current) return;
    prevPosicionesRef.current = posicionesPorScore(asesores.map((a) => a.id), ultimoMapRef.current, meta, cfgRanking);
  }, [asesores, meta, cfgRanking]);
  const prevDinamicasRef = useRef<Record<string, Record<string, number>> | null>(null);
  const [dinamicas, setDinamicas] = useState<Dinamica[]>([]);

  const mes = mesActual();

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user) return;
    setShowTutorial(!localStorage.getItem('tutorial-visto'));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'tiendas', user.uid, 'asesores'), orderBy('creadoEn', 'asc'));
    return onSnapshot(q, (snap) => {
      setAsesores(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Asesor)));
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, 'tiendas', user.uid, 'metas', mes)).then((snap) => {
      if (snap.exists()) {
        setMeta(snap.data() as Meta);
        metaTotalRef.current = (snap.data() as Meta).montoTotal ?? 0;
      }
      setDataLoading(false);
    });
  }, [user, mes]);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      collection(db, 'tiendas', user.uid, 'ventasMes'),
      (snap) => {
        const map: Record<string, VentaMes> = {};
        const todos: DocVentas[] = [];
        snap.docs.forEach((d) => {
          const data = d.data() as VentaMes & { mes: string };
          todos.push(data);
          if (data.mes === mes) map[data.asesorId] = data;
        });
        setVentasMap(map);
        setDocsVentas(todos);

        const metaTotal = metaTotalRef.current;
        const pctEquipoAhora = metaTotal > 0
          ? (Object.values(map).reduce((acc, v) => acc + totalReal(v), 0) / metaTotal) * 100
          : null;
        const pctEquipoAntes = prevPctEquipoRef.current;
        if (pctEquipoAhora !== null) prevPctEquipoRef.current = pctEquipoAhora;

        const conteos: Record<string, { registros: number; acumulados: number }> = {};
        for (const [id, v] of Object.entries(map)) {
          conteos[id] = { registros: v.registros?.length ?? 0, acumulados: v.acumulados?.length ?? 0 };
        }
        const ctx = scoreCtxRef.current;
        const posiciones = posicionesPorScore(ctx.ids, map, ctx.meta, ctx.cfg);
        ultimoMapRef.current = map;

        const prev = prevVentasRef.current;
        const prevPos = prevPosicionesRef.current;
        prevVentasRef.current = conteos;
        prevPosicionesRef.current = posiciones;
        if (!prev || !prevPos) return;
        for (const [id, c] of Object.entries(conteos)) {
          const p = prev[id] ?? { registros: 0, acumulados: 0 };
          const subio = prevPos[id] !== undefined && posiciones[id] < prevPos[id];
          if (subio) setCelebracion({ id: Date.now(), asesorId: id, label: `¡Subió al ${ordinal(posiciones[id] + 1)} lugar!` });
          else if (c.registros > p.registros) setCelebracion({ id: Date.now(), asesorId: id, label: 'Nueva venta' });
          else if (c.acumulados > p.acumulados) setCelebracion({ id: Date.now(), asesorId: id, label: 'Acumulado del mes' });
        }
        if (pctEquipoAntes !== null && pctEquipoAhora !== null) {
          const hito = hitoEquipoCruzado(pctEquipoAntes, pctEquipoAhora);
          if (hito !== null) {
            setCelebracion({
              id: Date.now(), asesorId: '', nombre: 'Todo el equipo',
              label: hito >= 100 ? '¡Meta del equipo cumplida! 🎉' : `¡El equipo llegó al ${hito}% de la meta!`,
            });
          }
        }
      },
      (err) => console.error('ventasMes:', err)
    );
  }, [user, mes]);

  useEffect(() => {
    if (!user) return;
    const today = new Date().toLocaleDateString('fr-CA');
    const q = query(
      collection(db, 'tiendas', user.uid, 'dinamicas'),
      where('fecha', '==', today)
    );
    return onSnapshot(q, (snap) => {
      const lista = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Dinamica)).filter((d) => d.activa);
      setDinamicas(lista);

      const prev = prevDinamicasRef.current;
      const actual: Record<string, Record<string, number>> = {};
      for (const din of lista) {
        actual[din.id] = { ...(din.progreso ?? {}) };
        if (!prev || !prev[din.id]) continue;
        for (const [asesorId, valor] of Object.entries(actual[din.id])) {
          if (valor > (prev[din.id][asesorId] ?? 0)) {
            setCelebracion({ id: Date.now(), asesorId, label: din.nombre });
          }
        }
      }
      prevDinamicasRef.current = actual;
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const desde = restarDias(new Date().toLocaleDateString('fr-CA'), 6);
    const q = query(collection(db, 'tiendas', user.uid, 'aplausos'), where('fecha', '>=', desde));
    return onSnapshot(q, (snap) => {
      const lista = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Aplauso))
        .sort((a, b) => (b.creadoEn?.seconds ?? Number.MAX_SAFE_INTEGER) - (a.creadoEn?.seconds ?? Number.MAX_SAFE_INTEGER));
      setAplausos(lista);
      const prev = prevAplausosRef.current;
      prevAplausosRef.current = new Set(lista.map((a) => a.id));
      if (!prev) return;
      const nuevo = lista.find((a) => !prev.has(a.id));
      if (nuevo) setCelebracion({ id: Date.now(), asesorId: nuevo.asesorId, label: '👏 Reconocimiento de la líder' });
    }, (err) => console.error('aplausos:', err));
  }, [user]);

  if (authLoading || !user) return null;

  const asesorIds = asesores.map((a) => a.id);

  const metasMap = meta && asesores.length > 0
    ? calcularMetas(meta.montoTotal, asesorIds, meta.asesores)
    : {};

  const txnPorAsesor = meta?.metaTransacciones && meta.asesores
    ? distribuirIndicador(meta.metaTransacciones, asesorIds, meta.asesores)
    : {};
  const udsPorAsesor = meta?.metaUnidades && meta.asesores
    ? distribuirIndicador(meta.metaUnidades, asesorIds, meta.asesores)
    : {};

  const todayDow = String(new Date().getDay());
  const metaHoy = meta?.metasPorDia?.[todayDow];

  // Asesores trabajando hoy: solo los seleccionados por el líder si están configurados
  const asesoresHoy = metaHoy?.asesoresIds?.length
    ? asesores.filter((a) => metaHoy!.asesoresIds!.includes(a.id))
    : [];

  const hoy = fechaHoy();
  const ventaHoyMap: Record<string, { monto: number; unidades: number; transacciones: number }> = {};
  asesores.forEach((a) => {
    const vm = ventasMap[a.id];
    const reg = vm?.registros?.filter((r) => r.fecha === hoy) ?? [];
    ventaHoyMap[a.id] = reg.reduce(
      (acc, r) => ({ monto: acc.monto + r.monto, unidades: acc.unidades + r.unidades, transacciones: acc.transacciones + r.transacciones }),
      { monto: 0, unidades: 0, transacciones: 0 }
    );
  });

  // Ranking de hoy: solo cuando el líder seleccionó asesores para hoy
  const showDailySection = asesoresHoy.length > 0;
  const vista: 'hoy' | 'mensual' = vistaRanking ?? (showDailySection ? 'hoy' : 'mensual');

  // Al cambiar de pestaña estando más abajo, sube hasta las pestañas para ver el ranking desde el 1º.
  function elegirVista(v: 'hoy' | 'mensual') {
    setVistaRanking(v);
    const ancla = anclaPestanasRef.current;
    if (!ancla) return;
    const top = ancla.getBoundingClientRect().top;
    if (top < 0) {
      const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: window.scrollY + top, behavior: suave ? 'smooth' : 'auto' });
    }
  }

  function pctCombinadoHoy(asesorId: string): number {
    const vh = ventaHoyMap[asesorId] ?? { monto: 0, unidades: 0, transacciones: 0 };
    const N = asesoresHoy.length || 1;
    const txnMeta   = metaHoy && metaHoy.txn   > 0 ? metaHoy.txn   / N : 0;
    const udsMeta   = metaHoy && metaHoy.uds   > 0 ? metaHoy.uds   / N : 0;
    const montoMeta = metaHoy?.monto && metaHoy.monto > 0 ? metaHoy.monto / N : 0;
    const pcts = [
      txnMeta   > 0 ? (vh.transacciones / txnMeta)   * 100 : null,
      udsMeta   > 0 ? (vh.unidades      / udsMeta)   * 100 : null,
      montoMeta > 0 ? (vh.monto         / montoMeta) * 100 : null,
    ].filter((p): p is number => p !== null);
    return pcts.length > 0 ? pcts.reduce((a, b) => a + b, 0) / pcts.length : 0;
  }

  const dailyRanking = showDailySection
    ? [...asesoresHoy].sort((a, b) => pctCombinadoHoy(b.id) - pctCombinadoHoy(a.id))
    : [];

  // Ranking mensual: TODOS los asesores, ordenados por total real (incluye acumuladoMes)
  // Ranking mensual: puntaje ponderado (Venta 80 · UPT 10 · AVT 10, ver reglas.ts); desempate por dinero real.
  const scores = calcularScores(asesorIds, ventasMap, meta, cfgRanking);
  const ranking = ordenarPorScore(asesorIds, scores).map((id) => asesores.find((a) => a.id === id)!);

  // IVA del mes: desde diciembre 2026 se descuenta al registrar (ivaRegistro) y ya no al pagar (ivaPago = 0).
  const ivaRegistro = ivaAlRegistrar(mes, meta, cfgRanking);
  const ivaPago = ivaAlPagar(mes, meta, cfgRanking);

  // Resumen del mes = fila TOTAL de la hoja de la empresa (mismas reglas que las tarjetas).
  const resumenMes = asesorIds.reduce((acc, id) => {
    const sc = scores[id];
    if (!sc) return acc;
    const c = calcularComisionPorPuntaje(sc.metaVenta, sc.ventaReal, sc.score, sc.venta.peso, ivaPago);
    return {
      meta: acc.meta + sc.metaVenta,
      venta: acc.venta + sc.ventaReal,
      comision: acc.comision + c.pago,
      enComision: acc.enComision + (c.talento ? 1 : 0),
    };
  }, { meta: 0, venta: 0, comision: 0, enComision: 0 });

  const mesNombre = new Date().toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });

  const todayDate = new Date();
  const daysInMonth = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0).getDate();
  const diasRestantes = Math.max(1, daysInMonth - todayDate.getDate() + 1);

  const totalEquipo = asesores.reduce((acc, a) => acc + (ventasMap[a.id]?.totalVentas ?? 0) + (ventasMap[a.id]?.acumuladoMes?.monto ?? 0), 0);
  const pctEquipo = meta && meta.montoTotal > 0 ? (totalEquipo / meta.montoTotal) * 100 : 0;
  const faltaEquipo = meta ? Math.max(0, meta.montoTotal - totalEquipo) : 0;
  const fraseDelDia = mensajeFechaEspecial(todayDate) ?? FRASES[(todayDate.getDate() - 1) % FRASES.length];

  // ── Capa de motivación (solo lectura: no altera orden ni beneficios) ──
  const insigniasMap = calcularInsignias(docsVentas.filter((d) => d.mes === mes), hoy);
  const progresoSemana = mayorProgresoSemana(docsVentas, hoy);
  const logrosMap: Record<string, { racha: Racha; mejorMes: ReturnType<typeof mejorMesAnterior>; sobreRecord: number | null }> = {};
  for (const a of asesores) {
    const noTrabaja = (f: string) => {
      if (f.slice(0, 7) !== mes) return false;
      const ids = meta?.metasPorDia?.[String(diaSemana(f))]?.asesoresIds;
      return !!ids?.length && !ids.includes(a.id);
    };
    const mejorMes = mejorMesAnterior(docsVentas, a.id, mes, minimoRecord(metasMap[a.id]?.metaMensual ?? 0));
    const total = totalReal(ventasMap[a.id]);
    logrosMap[a.id] = {
      racha: calcularRacha(a.id, docsVentas, hoy, noTrabaja),
      mejorMes,
      sobreRecord: mejorMes && total > mejorMes.total ? (total / mejorMes.total - 1) * 100 : null,
    };
  }
  const chipsDe = (id: string, className = '') => (
    <ChipsMotivacion
      className={className}
      max={3}
      racha={logrosMap[id]?.racha ?? { dias: 0, hoyRegistrado: false }}
      sobreRecord={logrosMap[id]?.sobreRecord ?? null}
      insignias={insigniasMap[id] ?? []}
      mayorProgreso={progresoSemana?.asesorId === id ? progresoSemana.pct : null}
    />
  );

  function contextoMotivacion(asesorId: string): ContextoMotivacion {
    const vm = ventasMap[asesorId];
    const metaTxnRepartida = txnPorAsesor[asesorId];
    const derivedAVT = meta?.metaTransacciones && meta.metaTransacciones > 0 ? meta.montoTotal / meta.metaTransacciones : null;
    const derivedUPT = meta?.metaTransacciones && meta.metaTransacciones > 0 && meta?.metaUnidades ? meta.metaUnidades / meta.metaTransacciones : null;
    return {
      racha: logrosMap[asesorId]?.racha ?? { dias: 0, hoyRegistrado: false },
      mejorMes: logrosMap[asesorId]?.mejorMes ?? null,
      cfg: cfgRanking,
      metaMensual: metasMap[asesorId]?.metaMensual ?? 0,
      diasRestantes,
      avanceMes: todayDate.getDate() / daysInMonth,
      totales: {
        unidades: (vm?.totalUnidades ?? 0) + (vm?.acumuladoMes?.unidades ?? 0),
        transacciones: (vm?.totalTransacciones ?? 0) + (vm?.acumuladoMes?.transacciones ?? 0),
      },
      metas: {
        avt: meta?.metaAVT ?? derivedAVT,
        upt: meta?.metaUPT ?? derivedUPT,
        txn: metaTxnRepartida !== undefined && metaTxnRepartida > 0
          ? metaTxnRepartida
          : meta?.metaTransacciones && asesorIds.length > 0 ? meta.metaTransacciones / asesorIds.length : null,
      },
    };
  }

  const aplausosVisibles = aplausos.filter((ap) => asesores.some((a) => a.id === ap.asesorId)).slice(0, 3);

  return (
    <StoreProvider storeId={user.uid}>
    <main className={`theme-light${TEMPORADA_NAVIDAD ? ' theme-navidad' : ''} min-h-screen bg-dot-grid relative isolate`}>
      {TEMPORADA_NAVIDAD && <NavidadFondo />}
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-sm border-b border-gray-200 px-6 py-4 flex items-center justify-between relative">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#003B6D] via-[#003B6D] to-[#C79F4B]" />
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-black flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <span className="font-semibold text-heading text-sm tracking-tight">Ranking Ventas <span aria-hidden="true">🏆</span>{TEMPORADA_NAVIDAD && <Estrella className="inline-block w-3.5 h-3.5 ml-1 align-[-2px]" />}</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            {user.photoURL && (
              <Image src={user.photoURL} alt={user.displayName ?? ''} width={28} height={28} className="rounded-full" />
            )}
            <span className="text-sm text-gray-600 hidden sm:block">{user.displayName}</span>
          </div>
          <InstallPWA />
          <NotificacionesPanel />
          <button onClick={() => setShowLeaderModal(true)}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-accent-text border border-accent/50 px-3 h-8 rounded-md hover:bg-gold-light hover:border-accent transition-colors">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            Líder
          </button>
          <button onClick={logout} className="text-[12px] text-gray-400 hover:text-gray-900 transition-colors">Salir</button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-6 py-10">
        {TEMPORADA_NAVIDAD && <Guirnalda />}
        <section aria-label="Motivación del equipo" className="relative mb-8 rounded-2xl border border-gray-200 bg-surface px-6 py-6 sm:px-7 overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-gold/15 blur-2xl pointer-events-none" aria-hidden="true" />
          <svg className="absolute right-5 top-5 w-24 sm:w-32 h-auto pointer-events-none" viewBox="0 0 120 64" aria-hidden="true">
            <g fill="#003B6D" opacity="0.10">
              <rect x="8" y="44" width="12" height="20" rx="3" />
              <rect x="32" y="34" width="12" height="30" rx="3" />
              <rect x="56" y="24" width="12" height="40" rx="3" />
              <rect x="80" y="14" width="12" height="50" rx="3" />
            </g>
            <g fill="none" stroke="#C79F4B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 52 C 30 46, 42 34, 62 28 S 92 14, 106 8" />
              <polygon points="117,4 111.5,11.7 107.7,2.5" fill="#C79F4B" stroke="none" />
            </g>
          </svg>
          <div className="relative flex items-center gap-4">
            <span className="hidden sm:flex flex-shrink-0 w-12 h-12 rounded-xl bg-gold-light ring-1 ring-gold/50 items-center justify-center text-2xl shadow-[0_4px_14px_rgba(0,59,109,0.10)]" aria-hidden="true">
              🏆
            </span>
            {TEMPORADA_NAVIDAD && <RegaloNavidad className="hidden sm:block w-7 h-7 flex-shrink-0 -ml-1" />}
            <div className="min-w-0 pr-24 sm:pr-32">
              <p className="inline-flex items-center gap-2 text-[12px] font-medium text-gold-text mb-1">
                <span className="w-1.5 h-1.5 rounded-full bg-gold" aria-hidden="true" />
                Vamos por la meta
              </p>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-heading [text-wrap:balance]">
                Ranking de Ventas
              </h1>
              <p className="text-sm text-accent-muted mt-1 [text-wrap:pretty]">{fraseDelDia}</p>
            </div>
          </div>
          {meta && meta.montoTotal > 0 && (
            <div className="relative mt-5 pt-4 border-t border-gray-100">
              <div className="flex items-baseline justify-between gap-3 mb-2">
                <p className="text-[13px] text-gray-600 min-w-0">
                  Equipo: <span className="font-semibold text-heading tabular-nums">{formatCurrency(totalEquipo)}</span>
                  <span className="text-gray-400"> de {formatCurrency(meta.montoTotal)}</span>
                </p>
                <span className="text-sm font-bold text-heading tabular-nums">{Math.round(pctEquipo)}%</span>
              </div>
              <div className="h-2 rounded-full bg-gray-100 overflow-hidden" role="progressbar" aria-label="Avance del equipo hacia la meta del mes" aria-valuenow={Math.round(pctEquipo)} aria-valuemin={0} aria-valuemax={100}>
                <div className={`h-full rounded-full transition-[width] duration-700 ease-out ${barColor(pctEquipo)}`} style={{ width: `${Math.min(100, pctEquipo)}%` }} />
              </div>
              <p className="mt-2 text-[12px] text-gray-400">
                {faltaEquipo > 0
                  ? <>Faltan <span className="text-gray-600 font-medium tabular-nums">{formatCurrency(faltaEquipo)}</span> · {diasRestantes} {diasRestantes === 1 ? 'día' : 'días'} · <span className="text-gray-600 font-medium tabular-nums">{formatCurrency(faltaEquipo / diasRestantes)}</span> por día</>
                  : <span className="text-emerald-700 font-medium">¡Meta del equipo cumplida! Vamos por el 120%</span>}
              </p>
            </div>
          )}
        </section>

        {aplausosVisibles.length > 0 && (
          <section aria-label="Reconocimientos de la líder" className="mb-8 rounded-2xl border border-gold/50 bg-surface px-5 py-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            <p className="text-[12px] font-semibold text-gold-text mb-3"><span aria-hidden="true">👏</span> Reconocimientos de la líder</p>
            <ul className="space-y-2.5">
              {aplausosVisibles.map((ap) => {
                const a = asesores.find((x) => x.id === ap.asesorId)!;
                const cuando = ap.fecha === hoy ? 'Hoy' : ap.fecha === restarDias(hoy, 1) ? 'Ayer' : ap.fecha;
                return (
                  <li key={ap.id} className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-100 flex-shrink-0 overflow-hidden flex items-center justify-center">
                      {a.fotoBase64
                        ? <Image src={a.fotoBase64} alt="" width={32} height={32} className="w-full h-full object-cover" />
                        : <span className="text-[11px] font-semibold text-gray-400">{a.nombre[0]}{a.apellido?.[0]}</span>}
                    </div>
                    <p className="min-w-0 text-[13px] leading-snug text-gray-600 [text-wrap:pretty]">
                      <b className="text-heading">{a.nombre} {a.apellido}</b> · {ap.mensaje}
                      <span className="block text-[11px] text-gray-400 mt-0.5">{cuando}</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className="mb-8">
          <h2 className="text-xl font-bold text-heading tracking-tight capitalize">{TEMPORADA_NAVIDAD && <BolaNavidad className="inline-block w-4 h-4 mr-2 align-[-2px]" />}{mesNombre}</h2>
          {meta ? (
            <p className="text-sm text-accent-muted mt-1">Meta total: {formatCurrency(meta.montoTotal)} · {asesores.length} asesores</p>
          ) : (
            <p className="text-sm text-gray-400 mt-1">No hay meta configurada para este mes.</p>
          )}
        </div>

        {dataLoading ? (
          <div className="flex justify-center py-16">
            <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
          </div>
        ) : asesores.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-16">No hay asesores registrados aún.</p>
        ) : (
          <>
            {/* ── Pestañas: Ranking de hoy / Ranking mensual (fijas al hacer scroll) ── */}
            <div ref={anclaPestanasRef} className="scroll-mt-[65px]" aria-hidden="true" />
            <div className="sticky top-[65px] z-20 -mx-6 px-6 pt-2 pb-3 mb-4 bg-background/90 backdrop-blur-sm">
              <div
                role="tablist"
                aria-label="Rankings"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-gray-100 border border-gray-200"
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                  e.preventDefault();
                  const otra = vista === 'hoy' ? 'mensual' : 'hoy';
                  elegirVista(otra);
                  document.getElementById(`tab-${otra}`)?.focus();
                }}
              >
                {([
                  { id: 'hoy', label: 'Ranking de hoy', cuenta: showDailySection ? dailyRanking.length : null },
                  { id: 'mensual', label: 'Ranking mensual', cuenta: asesores.length },
                ] as const).map((t) => {
                  const activo = vista === t.id;
                  return (
                    <button
                      key={t.id}
                      id={`tab-${t.id}`}
                      type="button"
                      role="tab"
                      aria-selected={activo}
                      aria-controls={`panel-${t.id}`}
                      tabIndex={activo ? 0 : -1}
                      onClick={() => elegirVista(t.id)}
                      className={`flex items-center justify-center gap-2 h-11 rounded-lg text-[13px] sm:text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 ${
                        activo ? 'bg-surface text-heading shadow-[0_1px_3px_rgba(0,0,0,0.08)]' : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      {t.id === 'hoy' && (
                        <span className={`h-2 w-2 rounded-full ${showDailySection ? 'bg-emerald-400' : 'bg-gray-300'}`} aria-hidden="true" />
                      )}
                      {t.label}
                      {TEMPORADA_NAVIDAD && activo && <Estrella className="w-3.5 h-3.5" />}
                      {t.cuenta !== null && (
                        <span className={`text-[11px] tabular-nums px-1.5 rounded-md ${activo ? 'bg-gold-light text-gold-text' : 'bg-gray-200 text-gray-500'}`}>
                          {t.cuenta}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {vista === 'hoy' && !showDailySection && (
              <div id="panel-hoy" role="tabpanel" aria-labelledby="tab-hoy" className="animate-fade-in text-center py-16 px-4">
                <p className="text-sm text-gray-600">Hoy todavía no hay asesores asignados.</p>
                <p className="text-sm text-gray-400 mt-1">La líder los elige en <b className="text-gray-600">Panel líder → Metas diarias</b>.</p>
                <button type="button" onClick={() => elegirVista('mensual')} className="mt-4 text-sm font-medium text-accent-text hover:underline">
                  Ver ranking mensual
                </button>
              </div>
            )}

            {/* ── RANKING DE HOY: solo asesores trabajando hoy ── */}
            {vista === 'hoy' && showDailySection && (
              <div id="panel-hoy" role="tabpanel" aria-labelledby="tab-hoy" className="animate-fade-in">
                <div className="mb-6">
                  <div className="flex items-center gap-2.5 mb-1">
                    <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)] animate-pulse" />
                    <h2 className="text-2xl font-bold text-heading tracking-tight">Ranking de hoy</h2>
                  </div>
                  <p className="text-sm text-gray-400 capitalize">{hoy} · {dailyRanking.length} trabajando hoy</p>
                </div>
                <div className="space-y-3">
                  {dailyRanking.map((asesor, index) => {
                    const vh    = ventaHoyMap[asesor.id] ?? { monto: 0, unidades: 0, transacciones: 0 };
                    const uptH  = vh.transacciones > 0 ? vh.unidades / vh.transacciones : null;
                    const avtH  = vh.transacciones > 0 ? vh.monto    / vh.transacciones : null;
                    const pctUPTH = uptH !== null && metaHoy?.upt && metaHoy.upt > 0 ? (uptH / metaHoy.upt) * 100 : null;
                    const pctAVTH = avtH !== null && metaHoy?.avt && metaHoy.avt > 0 ? (avtH / metaHoy.avt) * 100 : null;
                    const isTop3 = index < 3;

                    // Metas individuales: total del día dividido entre los asesores que trabajan hoy
                    const N = asesoresHoy.length;
                    const txnMeta   = metaHoy && metaHoy.txn   > 0 ? metaHoy.txn   / N : 0;
                    const udsMeta   = metaHoy && metaHoy.uds   > 0 ? metaHoy.uds   / N : 0;
                    const montoMeta = metaHoy?.monto && metaHoy.monto > 0 ? metaHoy.monto / N : 0;

                    const pctTxn   = txnMeta   > 0 ? (vh.transacciones / txnMeta)   * 100 : null;
                    const pctUds   = udsMeta   > 0 ? (vh.unidades      / udsMeta)   * 100 : null;
                    const pctMonto = montoMeta > 0 ? (vh.monto         / montoMeta) * 100 : null;

                    // Barra combinada: promedio de las métricas con meta configurada
                    const available = [pctTxn, pctUds, pctMonto].filter((p): p is number => p !== null);
                    const pctCombined = available.length > 0
                      ? available.reduce((a, b) => a + b, 0) / available.length
                      : 0;

                    const badgeColor = pctCombined >= 100 ? 'text-emerald-700 bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200/60' :
                                       pctCombined >= 75  ? 'text-indigo-700 bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-200/60'  :
                                       pctCombined >= 50  ? 'text-amber-700 bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200/60' :
                                                            'text-orange-700 bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200/60';
                    const barFill    = pctCombined >= 100 ? 'bg-gradient-to-r from-emerald-400 to-green-500' :
                                       pctCombined >= 75  ? 'bg-gradient-to-r from-blue-400 to-indigo-500'  :
                                       pctCombined >= 50  ? 'bg-gradient-to-r from-amber-400 to-yellow-400' : 'bg-gradient-to-r from-orange-500 to-orange-400';

                    return (
                      <button
                        key={asesor.id}
                        onClick={() => { setPinMode('diario'); setPinAsesor(asesor); }}
                        className={`theme-card relative w-full text-left border rounded-xl p-5 transition-all duration-200 shadow-[0_1px_3px_rgba(0,0,0,0.05)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.09)] hover:-translate-y-0.5 active:scale-[0.99] animate-slide-up ${isTop3 ? RANK_COLORS[index] : 'border-gray-200 bg-surface'} ${index === 0 ? 'animate-top-glow' : ''}`}
                        style={{ animationDelay: `${index * 60}ms` }}
                      >
                        {TEMPORADA_NAVIDAD && <MuniecoAsomado mensaje={mensajeNavidad({ nombre: asesor.nombre, posicion: index + 1, pct: pctCombined })} />}
                        {index === 0 && <Top1Badge />}
                        {/* Header */}
                        <div className="flex items-center gap-3 mb-4">
                          <div className="flex-shrink-0 w-8 text-center">
                            {isTop3
                              ? <span className="text-2xl">{MEDALS[index]}</span>
                              : <span className="text-sm font-semibold text-gray-400">#{index + 1}</span>}
                          </div>
                          <div className={`w-11 h-11 rounded-full bg-gray-100 flex-shrink-0 overflow-hidden flex items-center justify-center ${index === 0 ? 'ring-2 ring-offset-2 ring-gold' : ''}`}>
                            {asesor.fotoBase64
                              ? <Image src={asesor.fotoBase64} alt={asesor.nombre} width={44} height={44} className="w-full h-full object-cover" />
                              : <span className="text-base font-semibold text-gray-400">{asesor.nombre[0]}{asesor.apellido[0]}</span>}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-900 truncate">{asesor.nombre} {asesor.apellido}</p>
                            <p className="text-xs text-gray-400 truncate">{asesor.cargo}</p>
                          </div>
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0 ${badgeColor}`}>
                            {pctCombined.toFixed(0)}%
                          </span>
                        </div>

                        {chipsDe(asesor.id, '-mt-1 mb-3')}

                        {/* Barra combinada */}
                        {available.length > 0 && (
                          <div className="mb-3">
                            <div className="flex justify-between text-xs mb-1.5">
                              <span className="text-gray-400 font-medium uppercase tracking-wide text-[10px]">General</span>
                              <span className={`font-bold text-xs ${badgeColor.split(' ')[0]}`}>{pctCombined.toFixed(0)}%</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-3">
                              <div
                                className={`h-3 rounded-full transition-all duration-500 ${barFill}`}
                                style={{ width: `${Math.min(100, pctCombined)}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {/* Indicadores individuales — siempre visibles */}
                        <div className="rounded-xl border border-gray-100 bg-surface/70 px-3 py-2.5 space-y-2.5">
                          <IndicatorBar
                            label="Txn"
                            value={String(vh.transacciones)}
                            meta={txnMeta > 0 ? formatMetaDia(txnMeta) : null}
                            pct={pctTxn}
                            barColor="bg-gradient-to-r from-violet-400 to-purple-500"
                          />
                          <IndicatorBar
                            label="Uds"
                            value={String(vh.unidades)}
                            meta={udsMeta > 0 ? formatMetaDia(udsMeta) : null}
                            pct={pctUds}
                            barColor="bg-gradient-to-r from-orange-400 to-amber-500"
                          />
                          {pctMonto !== null && (
                            <IndicatorBar
                              label="Monto"
                              value={formatCurrency(vh.monto)}
                              meta={formatCurrency(montoMeta)}
                              pct={pctMonto}
                              barColor="bg-gradient-to-r from-emerald-400 to-green-500"
                            />
                          )}
                          {uptH !== null && (
                            <IndicatorBar
                              label="UPT"
                              value={uptH.toFixed(2)}
                              meta={metaHoy?.upt && metaHoy.upt > 0 ? metaHoy.upt.toFixed(2) : null}
                              pct={pctUPTH}
                              barColor="bg-gradient-to-r from-teal-400 to-cyan-500"
                            />
                          )}
                          {avtH !== null && (
                            <IndicatorBar
                              label="AVT"
                              value={formatCurrency(avtH)}
                              meta={metaHoy?.avt && metaHoy.avt > 0 ? formatCurrency(metaHoy.avt) : null}
                              pct={pctAVTH}
                              barColor="bg-gradient-to-r from-blue-400 to-indigo-500"
                            />
                          )}
                        </div>

                        {/* Dinámicas del asesor hoy */}
                        {(() => {
                          const dinAsesor = dinamicas.filter((d) => d.asesoresIds.includes(asesor.id));
                          if (dinAsesor.length === 0) return null;
                          return (
                            <div className="mt-2.5 rounded-xl border border-violet-100/80 bg-violet-50/30 px-3 py-2.5 space-y-2.5">
                              <p className="text-[10px] font-medium text-violet-400 uppercase tracking-wide">Dinámicas</p>
                              {dinAsesor.map((din) => {
                                const val = din.progreso?.[asesor.id] ?? 0;
                                const pct = din.meta > 0 ? Math.min(100, (val / din.meta) * 100) : 0;
                                const textC = pct >= 100 ? 'text-emerald-600' : pct >= 80 ? 'text-amber-600' : 'text-orange-600';
                                return (
                                  <div key={din.id} className="space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs text-gray-500 truncate flex-1">{din.nombre}</span>
                                      {din.horaLimite && (() => {
                                        const min = minutosRestantes(din.fecha, din.horaLimite, ahora);
                                        return (
                                          <span className={`text-[10px] font-semibold flex-shrink-0 tabular-nums ${min > 0 ? 'text-amber-600' : 'text-gray-400'}`}>
                                            <span aria-hidden="true">⚡</span> {formatoRestante(min)}
                                          </span>
                                        );
                                      })()}
                                      <span className="text-xs text-gray-400 flex-shrink-0">{val}/{din.meta}</span>
                                      <span className={`text-xs font-semibold w-9 text-right flex-shrink-0 ${textC}`}>{pct.toFixed(0)}%</span>
                                    </div>
                                    <div className="w-full bg-gray-100 rounded-full h-1.5">
                                      <div
                                        className="h-1.5 rounded-full bg-gradient-to-r from-violet-400 to-purple-500 transition-all duration-300"
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── RANKING MENSUAL: todos los asesores ── */}
            {vista === 'mensual' && (
            <div id="panel-mensual" role="tabpanel" aria-labelledby="tab-mensual" className="animate-fade-in">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-heading tracking-tight">Ranking mensual</h2>
                <p className="text-sm text-accent-muted mt-1 capitalize">{mesNombre} · {asesores.length} asesores</p>
              </div>
              {resumenMes.meta > 0 && (
                <section aria-label="Resumen del mes" className="mb-6 rounded-xl border border-gray-200 bg-surface overflow-hidden">
                  <p className="px-4 pt-3 text-[11px] font-medium text-gray-400 uppercase tracking-[0.06em]">Acumulado del mes · todos los asesores{registraSinIva(mes, meta) ? ' · valores sin IVA' : ''}</p>
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-gray-100 mt-2">
                    {[
                      { t: 'Meta total', v: formatCurrency(resumenMes.meta), cls: 'text-heading' },
                      { t: 'Venta real', v: formatCurrency(resumenMes.venta), cls: 'text-heading', sub: `${Math.round(resumenMes.venta / resumenMes.meta * 100)}% de la meta` },
                      { t: 'Comisiones del mes', v: formatCurrency(resumenMes.comision), cls: 'text-gold-text' },
                      { t: 'En comisión', v: `${resumenMes.enComision} de ${asesores.length}`, cls: 'text-heading', sub: 'cumplimiento ≥ 90%' },
                    ].map((d) => (
                      <div key={d.t} className="bg-surface px-4 py-3 min-w-0">
                        <dt className="text-[11px] text-gray-400">{d.t}</dt>
                        <dd className={`text-sm sm:text-base font-semibold tabular-nums truncate ${d.cls}`}>{d.v}</dd>
                        {d.sub && <dd className="text-[11px] text-gray-400">{d.sub}</dd>}
                      </div>
                    ))}
                  </dl>
                </section>
              )}
              <div className="space-y-3">
                {ranking.map((asesor, index) => {
                  const vm = ventasMap[asesor.id];
                  const totalVentas        = (vm?.totalVentas        ?? 0) + (vm?.acumuladoMes?.monto         ?? 0);
                  const totalUnidades      = (vm?.totalUnidades      ?? 0) + (vm?.acumuladoMes?.unidades      ?? 0);
                  const totalTransacciones = (vm?.totalTransacciones ?? 0) + (vm?.acumuladoMes?.transacciones ?? 0);

                  const mc          = metasMap[asesor.id];
                  const metaMensual = mc?.metaMensual ?? 0;
                  const progreso    = metaMensual > 0 ? (totalVentas / metaMensual) * 100 : 0;
                  const faltaMes    = Math.max(0, metaMensual - totalVentas);

                  const avt = totalTransacciones > 0 ? totalVentas / totalTransacciones : null;
                  const derivedMetaAVT = meta?.metaTransacciones && meta.metaTransacciones > 0
                    ? meta.montoTotal / meta.metaTransacciones : null;
                  const targetAVT = meta?.metaAVT ?? derivedMetaAVT ?? null;
                  const pctAVT = avt !== null && targetAVT !== null ? (avt / targetAVT) * 100 : null;

                  const upt = totalTransacciones > 0 ? totalUnidades / totalTransacciones : null;
                  const derivedMetaUPT = meta?.metaTransacciones && meta.metaTransacciones > 0 && meta?.metaUnidades
                    ? meta.metaUnidades / meta.metaTransacciones : null;
                  const targetUPT = meta?.metaUPT ?? derivedMetaUPT ?? null;
                  const pctUPT = upt !== null && targetUPT !== null ? (upt / targetUPT) * 100 : null;

                  const metaTxnAsesor: number | null = (() => {
                    const v = txnPorAsesor[asesor.id];
                    if (v !== undefined && v > 0) return v;
                    return meta?.metaTransacciones && asesorIds.length > 0 ? meta.metaTransacciones / asesorIds.length : null;
                  })();
                  const pctTxn = metaTxnAsesor !== null ? (totalTransacciones / metaTxnAsesor) * 100 : null;

                  const metaUdsAsesor: number | null = (() => {
                    const v = udsPorAsesor[asesor.id];
                    if (v !== undefined && v > 0) return v;
                    return meta?.metaUnidades && asesorIds.length > 0 ? meta.metaUnidades / asesorIds.length : null;
                  })();
                  const pctUds = metaUdsAsesor !== null ? (totalUnidades / metaUdsAsesor) * 100 : null;

                  const showIndicators = metaMensual > 0 || avt !== null || upt !== null || pctTxn !== null || pctUds !== null;
                  const isTop3 = index < 3;
                  const sc = scores[asesor.id];
                  // El rescate (puntaje ≥ 100) solo desbloquea el escalón del 100%: badge y Pin. 110/120 siguen con venta real.
                  // Cumplimiento total = puntaje (como la hoja). Decide barra, badge, premios y tramo de comisión.
                  const cumplimiento = sc?.score ?? progreso;
                  const { text: mot, color: motColor } = motivacion(cumplimiento);

                  const ventaHoy   = ventaHoyMap[asesor.id] ?? { monto: 0, unidades: 0, transacciones: 0 };
                  const uptHoy     = ventaHoy.transacciones > 0 ? ventaHoy.unidades / ventaHoy.transacciones : null;
                  const hasHoyData = ventaHoy.monto > 0;

                  return (
                    <button
                      key={asesor.id}
                      onClick={() => { setPinMode('acumulado'); setPinAsesor(asesor); }}
                      className={`theme-card relative w-full text-left border rounded-xl p-5 transition-all duration-200 shadow-[0_1px_3px_rgba(0,0,0,0.05)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.09)] hover:-translate-y-0.5 active:scale-[0.99] animate-slide-up ${
                        isTop3 ? RANK_COLORS[index] : 'border-gray-200 bg-surface'
                      } ${index === 0 ? 'animate-top-glow' : ''}`}
                      style={{ animationDelay: `${index * 60}ms` }}
                    >
                      {TEMPORADA_NAVIDAD && <MuniecoAsomado mensaje={mensajeNavidad({ nombre: asesor.nombre, posicion: index + 1, pct: metaMensual > 0 ? (totalVentas / metaMensual) * 100 : null })} />}
                      {index === 0 && <Top1Badge />}
                      <div className="flex items-center gap-3 mb-4">
                        <div className="flex-shrink-0 w-8 text-center">
                          {isTop3
                            ? <span className="text-2xl">{MEDALS[index]}</span>
                            : <span className="text-sm font-semibold text-gray-400">#{index + 1}</span>}
                        </div>
                        <div className={`w-11 h-11 rounded-full bg-gray-100 flex-shrink-0 overflow-hidden flex items-center justify-center ${index === 0 ? 'ring-2 ring-offset-2 ring-gold' : ''}`}>
                          {asesor.fotoBase64
                            ? <Image src={asesor.fotoBase64} alt={asesor.nombre} width={44} height={44} className="w-full h-full object-cover" />
                            : <span className="text-base font-semibold text-gray-400">{asesor.nombre[0]}{asesor.apellido[0]}</span>}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">{asesor.nombre} {asesor.apellido}</p>
                          <p className="text-xs text-gray-400 truncate">{asesor.cargo}</p>
                        </div>
                        <span className={`text-xs font-medium px-2.5 py-1 rounded-full flex-shrink-0 ${motColor}`}>
                          {mot}
                        </span>
                      </div>

                      {chipsDe(asesor.id, '-mt-1 mb-3')}

                      <AvisoMotivador
                        index={index}
                        vendido={totalVentas}
                        avt={avt}
                        metaMensual={metaMensual}
                        score={sc?.score ?? null}
                        pesoVenta={sc?.venta.peso ?? cfgRanking.pesoVenta}
                        iva={ivaPago}
                        arriba={index > 0 ? (() => {
                          const a = ranking[index - 1];
                          return { nombre: a.nombre, total: totalReal(ventasMap[a.id]), score: scores[a.id]?.score ?? null };
                        })() : null}
                      />

                      <PuntajeRanking s={sc} cfg={cfgRanking} />

                      <div className="flex items-center gap-2 mb-2">
                        <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Meta mensual</p>
                        <div className="flex-1 h-px bg-gray-100" />
                      </div>

                      <div className="mb-3">
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-gray-500">Cumplimiento total</span>
                          <span className={`font-semibold ${
                            cumplimiento >= 120 ? 'text-sky-600' :
                            cumplimiento >= 110 ? 'text-blue-700' :
                            cumplimiento >= 100 ? 'text-green-600' : 'text-gray-900'
                          }`}>{cumplimiento.toFixed(1)}%</span>
                        </div>
                        <div className="relative w-full bg-gray-100 rounded-full h-2.5 overflow-visible">
                          <div
                            className={`h-2.5 rounded-full transition-all duration-700 ease-out ${barColor(cumplimiento)}`}
                            style={{ width: `${Math.min(120, cumplimiento) / 120 * 100}%` }}
                          />
                          {([
                            { pct: 100, achieved: cumplimiento >= 100, dot: 'bg-emerald-500', glow: 'shadow-[0_0_8px_rgba(52,211,153,0.7)]' },
                            { pct: 110, achieved: cumplimiento >= 110, dot: 'bg-indigo-500',  glow: 'shadow-[0_0_8px_rgba(99,102,241,0.7)]' },
                            { pct: 120, achieved: cumplimiento >= 120, dot: 'bg-sky-400',     glow: 'shadow-[0_0_8px_rgba(56,189,248,0.7)]' },
                          ] as const).map(({ pct, achieved, dot, glow }) => (
                            <span
                              key={pct}
                              className={`absolute top-1/2 w-3 h-3 rounded-full border-2 border-white transition-all duration-500 ${achieved ? `${dot} ${glow}` : 'bg-gray-300'}`}
                              style={{ left: `${(pct / 120) * 100}%`, transform: 'translate(-50%, -50%)' }}
                            />
                          ))}
                        </div>
                        <div className="relative w-full mt-1 h-3.5">
                          {([
                            { pct: 100, label: '100%', color: 'text-green-600' },
                            { pct: 110, label: '110%', color: 'text-blue-700'  },
                            { pct: 120, label: '120%', color: 'text-sky-600'   },
                          ] as const).map(({ pct, label, color }) => (
                            <span
                              key={pct}
                              className={`absolute text-[10px] font-medium leading-none ${cumplimiento >= pct ? color : 'text-gray-400'}`}
                              style={{ left: `${(pct / 120) * 100}%`, transform: 'translateX(-50%)' }}
                            >
                              {label}
                            </span>
                          ))}
                        </div>
                        {cumplimiento >= 100 && (
                          <div className="mt-2">
                            <p className="text-xs text-gray-400 mb-1.5">Beneficios alcanzados</p>
                            <div className="flex flex-wrap gap-1.5">
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-medium border border-emerald-200">
                                📌 Pin
                              </span>
                              {cumplimiento >= 110 && (
                                <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-blue-50 text-indigo-700 font-medium border border-indigo-200">
                                  🎁 Bono corral
                                </span>
                              )}
                              {cumplimiento >= 120 && (
                                <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 font-medium border border-sky-200">
                                  🏖️ Día libre
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Mini-barra hacia el siguiente nivel */}
                        {cumplimiento >= 100 && cumplimiento < 120 && (() => {
                          const isTo110  = cumplimiento < 110;
                          const from     = isTo110 ? 100 : 110;
                          const to       = isTo110 ? 110 : 120;
                          const miniPct  = Math.min(100, ((cumplimiento - from) / (to - from)) * 100);
                          const falta    = (to - cumplimiento).toFixed(1);
                          const label    = isTo110 ? '🎁 Bono corral' : '🏖️ Día libre';
                          const fill     = isTo110
                            ? 'bg-gradient-to-r from-indigo-400 to-blue-500'
                            : 'bg-gradient-to-r from-sky-400 to-cyan-400';
                          const tColor   = isTo110 ? 'text-indigo-600' : 'text-sky-600';
                          const bg       = isTo110
                            ? 'bg-blue-50 border border-indigo-100'
                            : 'bg-sky-50 border border-sky-100';
                          return (
                            <div className={`mt-2.5 rounded-md px-3 py-2.5 ${bg}`}>
                              <div className="flex items-center justify-between mb-1.5">
                                <span className={`text-xs font-semibold ${tColor}`}>Siguiente: {label}</span>
                                <span className={`text-xs tabular-nums font-medium ${tColor}`}>+{falta}% más</span>
                              </div>
                              <div className="w-full bg-surface/60 rounded-full h-1.5">
                                <div
                                  className={`h-1.5 rounded-full transition-all duration-700 ${fill}`}
                                  style={{ width: `${miniPct}%` }}
                                />
                              </div>
                              <div className="flex justify-between text-[10px] text-gray-400 mt-1">
                                <span>{from}%</span>
                                <span>{to}%</span>
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-gray-50 border border-gray-200 rounded-md px-3 py-2">
                          <p className="text-[11px] text-gray-400">Importe</p>
                          <p className="text-sm font-semibold text-gray-900">{formatCurrency(totalVentas)}</p>
                        </div>
                        <div className={`border rounded-md px-3 py-2 ${progreso >= 100 ? 'bg-emerald-50 border-emerald-200' : 'bg-gray-50 border-gray-200'}`}>
                          <p className="text-[11px] text-gray-400">{progreso >= 100 ? 'Excedente' : 'Falta para meta'}</p>
                          <p className={`text-sm font-semibold ${progreso >= 100 ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {formatCurrency(progreso >= 100 ? totalVentas - metaMensual : faltaMes)}
                          </p>
                        </div>
                      </div>

                      {faltaMes > 0 && metaMensual > 0 && (
                        <div className="mt-2 flex items-center justify-between bg-gray-50 border border-gray-200 rounded-md px-3 py-2">
                          <span className="text-[11px] text-gray-400">Promedio / día</span>
                          <span className="text-[12px] font-semibold text-gray-700">
                            {formatCurrency(faltaMes / diasRestantes)}
                            <span className="text-gray-400 font-normal"> · {diasRestantes} día{diasRestantes !== 1 ? 's' : ''}</span>
                          </span>
                        </div>
                      )}

                      {vm?.acumuladoMes && (vm.acumuladoMes.monto > 0 || vm.acumuladoMes.transacciones > 0 || vm.acumuladoMes.unidades > 0) && (
                        <div className="mt-2 flex items-center justify-between bg-gray-50 border border-gray-200 rounded-md px-3 py-2">
                          <span className="text-[11px] text-indigo-500" title="Ventas del mes que la líder cargó sin registro diario. Ya están incluidas en el Importe.">Cargado por la líder (incluido en el importe)</span>
                          <div className="flex items-center gap-2 text-xs text-gray-600 font-medium">
                            {vm.acumuladoMes.monto > 0 && <span>{formatCurrency(vm.acumuladoMes.monto)}</span>}
                            {vm.acumuladoMes.transacciones > 0 && <span className="text-gray-400">· {vm.acumuladoMes.transacciones} txn</span>}
                            {vm.acumuladoMes.unidades > 0 && <span className="text-gray-400">· {vm.acumuladoMes.unidades} uds</span>}
                          </div>
                        </div>
                      )}

                      {showIndicators && (
                        <div className="mt-3 rounded-md border border-gray-200 bg-gray-50 px-3 py-2.5 space-y-2.5">
                          {metaMensual > 0 && (
                            <IndicatorBar
                              label="Monto"
                              value={formatCurrency(totalVentas)}
                              meta={formatCurrency(metaMensual)}
                              pct={progreso}
                              barColor="bg-gradient-to-r from-emerald-400 to-green-500"
                            />
                          )}
                          {avt !== null && (
                            <IndicatorBar
                              label="AVT"
                              value={formatCurrency(avt)}
                              meta={targetAVT !== null ? formatCurrency(targetAVT) : null}
                              pct={pctAVT}
                              barColor="bg-gradient-to-r from-blue-400 to-indigo-500"
                            />
                          )}
                          {upt !== null && (
                            <IndicatorBar
                              label="UPT"
                              value={upt.toFixed(2)}
                              meta={targetUPT !== null ? targetUPT.toFixed(2) : null}
                              pct={pctUPT}
                              barColor="bg-gradient-to-r from-teal-400 to-cyan-500"
                            />
                          )}
                          {pctTxn !== null && (
                            <IndicatorBar
                              label="Transacc."
                              value={String(totalTransacciones)}
                              meta={String(Math.round(metaTxnAsesor!))}
                              pct={pctTxn}
                              barColor="bg-gradient-to-r from-violet-400 to-purple-500"
                            />
                          )}
                          {(totalUnidades > 0 || metaUdsAsesor !== null) && (
                            <IndicatorBar
                              label="Unidades"
                              value={String(totalUnidades)}
                              meta={metaUdsAsesor !== null ? String(Math.round(metaUdsAsesor)) : null}
                              pct={pctUds}
                              barColor="bg-gradient-to-r from-orange-400 to-amber-500"
                            />
                          )}
                        </div>
                      )}

                      <TablaComisionesAsesor meta={metaMensual} vendido={totalVentas} score={sc?.score ?? null} pesoVenta={sc?.venta.peso ?? cfgRanking.pesoVenta} iva={ivaPago} sinIvaYa={registraSinIva(mes, meta)} />

                      {/* Sección Hoy: solo cuando no hay ranking de hoy separado */}
                      {!showDailySection && hasHoyData && (
                        <div className="mt-3 pt-3 border-t border-gray-200">
                          <div className="flex items-center justify-between mb-2.5">
                            <p className="text-[11px] font-medium text-gray-400 uppercase tracking-[0.06em]">Hoy</p>
                            <p className="text-[11px] text-gray-400">{hoy}</p>
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
                            <div className="bg-gray-50 border border-gray-200 rounded-md p-2 text-center">
                              <p className="text-[10px] text-gray-400 mb-0.5">Txn</p>
                              <p className="text-sm font-semibold leading-tight text-gray-900">
                                {ventaHoy.transacciones}
                              </p>
                            </div>
                            <div className="bg-gray-50 border border-gray-200 rounded-md p-2 text-center">
                              <p className="text-[10px] text-gray-400 mb-0.5">UPT</p>
                              <p className="text-sm font-semibold leading-tight text-gray-900">
                                {uptHoy !== null ? uptHoy.toFixed(1) : '—'}
                              </p>
                            </div>
                            <div className="bg-gray-50 border border-gray-200 rounded-md p-2 text-center">
                              <p className="text-[10px] text-gray-400 mb-0.5">Uds</p>
                              <p className="text-sm font-semibold leading-tight text-gray-900">
                                {ventaHoy.unidades}
                              </p>
                            </div>
                            <div className="bg-gray-50 border border-gray-200 rounded-md p-2 text-center">
                              <p className="text-[10px] text-gray-400 mb-0.5">Importe</p>
                              <p className="text-sm font-semibold text-gray-900 leading-tight">
                                {ventaHoy.monto > 0 ? formatCurrency(ventaHoy.monto) : '—'}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            )}
          </>
        )}
      </div>

      {showTutorial === true && <TutorialModal onClose={() => setShowTutorial(false)} />}
      {showLeaderModal && <LeaderModal onClose={() => setShowLeaderModal(false)} />}

      {pinAsesor && (
        <PinModal
          asesor={pinAsesor}
          onSuccess={() => {
            if (pinMode === 'diario') {
              setVentasAsesor(pinAsesor);
            } else if (pinMode === 'acumulado') {
              setAcumuladoAsesor(pinAsesor);
            } else if (pinMode === 'dinamica' && pinDinamicaRef) {
              setDinamicaProgressData({ asesor: pinAsesor!, dinamica: pinDinamicaRef });
            }
            setPinAsesor(null);
            setPinDinamicaRef(null);
          }}
          onClose={() => setPinAsesor(null)}
        />
      )}

      {ventasAsesor && (
        <HistorialVentasDiaModal
          asesor={ventasAsesor}
          dinamicas={dinamicas.filter((d) => d.asesoresIds.includes(ventasAsesor.id))}
          rankingMes={asesores.map((a) => ({ id: a.id, nombre: a.nombre, total: totalReal(ventasMap[a.id]), score: scores[a.id]?.score ?? null }))}
          contexto={contextoMotivacion(ventasAsesor.id)}
          ivaRegistro={ivaRegistro}
          onClose={() => setVentasAsesor(null)}
        />
      )}

      {acumuladoAsesor && (
        <HistorialAcumuladoModal
          asesor={acumuladoAsesor}
          ivaRegistro={ivaRegistro}
          onClose={() => setAcumuladoAsesor(null)}
        />
      )}

      {dinamicaProgressData && (
        <DinamicaProgressModal
          dinamica={dinamicaProgressData.dinamica}
          asesor={dinamicaProgressData.asesor}
          onClose={() => setDinamicaProgressData(null)}
        />
      )}

      {celebracion && (
        <CelebracionVenta
          key={celebracion.id}
          nombre={celebracion.nombre ?? (() => { const a = asesores.find((x) => x.id === celebracion.asesorId); return a ? `${a.nombre} ${a.apellido ?? ''}`.trim() : ''; })()}
          label={celebracion.label}
          onDone={() => setCelebracion(null)}
        />
      )}
    </main>
    </StoreProvider>
  );
}
