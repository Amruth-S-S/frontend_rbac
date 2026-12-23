'use client';

import { useState, useRef, useEffect } from 'react';
import {
  FaDatabase, FaTimes, FaChevronLeft, FaChevronRight, FaCalendarAlt, FaPlay,
  FaSpinner, FaStop, FaDownload, FaClock, FaChartBar, FaCheckCircle, FaExclamationCircle,
} from 'react-icons/fa';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

type Row = Record<string, string | number | null | undefined>;

// ── Parse API response → { rows, columns } — response shape for these two
// endpoints isn't documented beyond the request params, so this handles a bare
// array, or an object wrapping it under columns/data/rows/result/items/records,
// same defensive parsing used for every other live-data integration in this app. ──
function extractData(res: unknown): { rows: Row[]; columns: string[] } {
  let rows: Row[] = [];
  let columns: string[] = [];

  if (Array.isArray(res)) {
    rows = res as Row[];
    columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  } else if (res && typeof res === 'object') {
    const r = res as Record<string, unknown>;
    if (Array.isArray(r.columns)) columns = (r.columns as unknown[]).map(c => String(c));
    for (const k of ['data', 'rows', 'result', 'items', 'records']) {
      if (Array.isArray(r[k])) {
        rows = r[k] as Row[];
        if (columns.length === 0 && rows.length > 0) columns = Object.keys(rows[0]);
        break;
      }
    }
  }
  return { rows, columns };
}

function downloadCSV(rows: Row[], filename: string, colList?: string[]) {
  if (rows.length === 0) return;
  const cols = colList && colList.length > 0 ? colList : Object.keys(rows[0]);
  const escape = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.map(escape).join(','), ...rows.map(r => cols.map(c => escape(r[c])).join(','))];
  const BOM = '﻿';
  const blob = new Blob([BOM + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ISO "YYYY-MM-DD" (what DateField stores) → the API's "D-MMM-YYYY" format, e.g.
// "2025-04-01" -> "1-Apr-2025" (day with no leading zero, matching the Swagger example).
const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function toTallyDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d}-${MONTHS_SHORT[m - 1]}-${y}`;
}

function getCurrentYearRange() {
  const y = new Date().getFullYear();
  return { from: `${y}-01-01`, to: `${y}-12-31` };
}

// FastAPI's `detail` can be a plain string, or (on a 422 validation error) an array
// of { msg, loc, ... } objects — stringifying that array directly gives
// "[object Object]", so pull out the actual message(s) instead.
function extractErrorMessage(detail: unknown, fallback: string): string {
  if (!detail) return fallback;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const msgs = detail.map(d => (d && typeof d === 'object' && 'msg' in d ? String((d as any).msg) : String(d)));
    return msgs.join('; ') || fallback;
  }
  if (typeof detail === 'object' && 'msg' in (detail as any)) return String((detail as any).msg);
  return fallback;
}

// ══════════════════════════════════════════════════════════════
// Date field — same calendar-grid design used in the Reports / Live Data tabs
// ══════════════════════════════════════════════════════════════
const MONTHS = MONTHS_SHORT;
const DAYS = ['Su','Mo','Tu','We','Th','Fr','Sa'];

function DateField({ label, value, onChange }: { label?: string; value: string; onChange: (v: string) => void }) {
  const today = new Date();
  const parsed = value ? new Date(value + 'T00:00:00') : null;

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'day' | 'month' | 'year'>('day');
  const [dispY, setDispY] = useState(parsed?.getFullYear() ?? today.getFullYear());
  const [dispM, setDispM] = useState(parsed?.getMonth() ?? today.getMonth());
  const [yrBase, setYrBase] = useState(Math.floor((parsed?.getFullYear() ?? today.getFullYear()) / 12) * 12);
  const [popupStyle, setPopupStyle] = useState<React.CSSProperties>({});

  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (
        wrapRef.current && !wrapRef.current.contains(e.target as Node) &&
        triggerRef.current && !triggerRef.current.contains(e.target as Node)
      ) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const openPicker = () => {
    const base = parsed?.getFullYear() ?? today.getFullYear();
    setDispY(parsed?.getFullYear() ?? today.getFullYear());
    setDispM(parsed?.getMonth() ?? today.getMonth());
    setYrBase(Math.floor(base / 12) * 12);
    setView('day');
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < 320) {
        setPopupStyle({ position: 'fixed', bottom: window.innerHeight - rect.top + 4, left: rect.left, width: 256 });
      } else {
        setPopupStyle({ position: 'fixed', top: rect.bottom + 4, left: rect.left, width: 256 });
      }
    }
    setOpen(true);
  };

  const selectDate = (y: number, m: number, d: number) => {
    onChange(`${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    setOpen(false);
  };

  const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
  const firstWeekday = (y: number, m: number) => new Date(y, m, 1).getDay();

  const display = parsed
    ? parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '';

  return (
    <div className="flex-1">
      {label && <label className="block text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-1">{label}</label>}

      <div ref={triggerRef} onClick={openPicker}
        className={`flex items-center rounded-lg border transition-all select-none ${
          'bg-white border-gray-300 hover:border-blue-400 cursor-pointer' + (open ? ' border-blue-500 ring-2 ring-blue-100' : '')
        }`}
      >
        <FaCalendarAlt size={11} className="ml-2.5 text-blue-400 flex-shrink-0" />
        <div className="flex-1 px-2 py-2 min-w-0">
          {display
            ? <span className="text-xs font-medium text-gray-800">{display}</span>
            : <span className="text-xs text-gray-400">Select date</span>
          }
        </div>
        {value && (
          <button type="button" onClick={e => { e.stopPropagation(); onChange(''); }}
            className="mr-2 text-gray-300 hover:text-red-400 flex-shrink-0">
            <FaTimes size={9} />
          </button>
        )}
      </div>

      {open && (
        <div ref={wrapRef} style={popupStyle} className="z-[9999] bg-white rounded-xl shadow-2xl border border-gray-100 overflow-hidden">
          {view === 'year' && (
            <>
              <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100">
                <button onClick={() => setYrBase(b => b - 12)}
                  className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500">
                  <FaChevronLeft size={9} />
                </button>
                <span className="text-xs font-bold text-gray-700">{yrBase} – {yrBase + 11}</span>
                <button onClick={() => setYrBase(b => b + 12)}
                  className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500">
                  <FaChevronRight size={9} />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1 p-2">
                {Array.from({ length: 12 }, (_, i) => yrBase + i).map(yr => (
                  <button key={yr} onClick={() => { setDispY(yr); setView('month'); }}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      yr === (parsed?.getFullYear() ?? -1)
                        ? 'bg-blue-600 text-white shadow-sm'
                        : yr === today.getFullYear()
                          ? 'bg-blue-50 text-blue-600 border border-blue-200'
                          : 'text-gray-700 hover:bg-gray-100'
                    }`}>
                    {yr}
                  </button>
                ))}
              </div>
            </>
          )}

          {view === 'month' && (
            <>
              <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100">
                <button onClick={() => setDispY(y => y - 1)}
                  className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500">
                  <FaChevronLeft size={9} />
                </button>
                <button onClick={() => setView('year')}
                  className="text-xs font-bold text-gray-700 hover:text-blue-600 transition-colors px-2 py-0.5 rounded hover:bg-gray-50">
                  {dispY}
                </button>
                <button onClick={() => setDispY(y => y + 1)}
                  className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500">
                  <FaChevronRight size={9} />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1 p-2">
                {MONTHS.map((m, mi) => (
                  <button key={m} onClick={() => { setDispM(mi); setView('day'); }}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      mi === (parsed?.getMonth() ?? -1) && dispY === (parsed?.getFullYear() ?? -1)
                        ? 'bg-blue-600 text-white shadow-sm'
                        : mi === today.getMonth() && dispY === today.getFullYear()
                          ? 'bg-blue-50 text-blue-600 border border-blue-200'
                          : 'text-gray-700 hover:bg-gray-100'
                    }`}>
                    {m}
                  </button>
                ))}
              </div>
            </>
          )}

          {view === 'day' && (
            <>
              <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100">
                <button onClick={() => { if (dispM === 0) { setDispM(11); setDispY(y => y - 1); } else setDispM(m => m - 1); }}
                  className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500">
                  <FaChevronLeft size={9} />
                </button>
                <button onClick={() => setView('month')}
                  className="text-xs font-bold text-gray-700 hover:text-blue-600 transition-colors px-2 py-0.5 rounded hover:bg-gray-50">
                  {MONTHS[dispM]} {dispY}
                </button>
                <button onClick={() => { if (dispM === 11) { setDispM(0); setDispY(y => y + 1); } else setDispM(m => m + 1); }}
                  className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500">
                  <FaChevronRight size={9} />
                </button>
              </div>
              <div className="grid grid-cols-7 px-1.5 pt-1.5">
                {DAYS.map(d => (
                  <div key={d} className="text-center text-[9px] font-bold text-gray-400 py-0.5">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 px-1.5 pb-1.5 gap-y-0.5">
                {Array.from({ length: firstWeekday(dispY, dispM) }).map((_, i) => <div key={'e' + i} />)}
                {Array.from({ length: daysInMonth(dispY, dispM) }, (_, i) => i + 1).map(d => {
                  const isSelected = parsed?.getFullYear() === dispY && parsed?.getMonth() === dispM && parsed?.getDate() === d;
                  const isToday = today.getFullYear() === dispY && today.getMonth() === dispM && today.getDate() === d;
                  return (
                    <button key={d} onClick={() => selectDate(dispY, dispM, d)}
                      className={`h-6 w-full rounded-full text-[11px] font-medium transition-all ${
                        isSelected
                          ? 'bg-blue-600 text-white font-bold shadow-sm'
                          : isToday
                            ? 'bg-blue-50 text-blue-600 border border-blue-200'
                            : 'text-gray-700 hover:bg-gray-100'
                      }`}>
                      {d}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// Indian digit grouping (lakh/crore), e.g. 8604387.24 -> "86,04,387.24",
// -492836 -> "-4,92,836" — matches how these Tally figures are normally read.
// ══════════════════════════════════════════════════════════════
function formatIndianNumber(n: number): string {
  if (!isFinite(n)) return '0';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  const [intPart, decPart] = abs.toFixed(2).split('.');
  const lastThree = intPart.slice(-3);
  const other = intPart.slice(0, -3);
  const groupedOther = other.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const intFormatted = groupedOther ? `${groupedOther},${lastThree}` : lastThree;
  return `${sign}${intFormatted}${decPart === '00' ? '' : `.${decPart}`}`;
}

function formatPeriodDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

// ══════════════════════════════════════════════════════════════
// Chart.js plugin: draws each bar's value above (or below, for negatives)
// the bar itself — no external datalabels package needed for this.
// ══════════════════════════════════════════════════════════════
const valueLabelPlugin = {
  id: 'valueLabel',
  afterDatasetsDraw(chart: any) {
    const { ctx } = chart;
    chart.data.datasets.forEach((dataset: any, dsIndex: number) => {
      const meta = chart.getDatasetMeta(dsIndex);
      meta.data.forEach((bar: any, index: number) => {
        const value = Number(dataset.data[index]) || 0;
        ctx.save();
        ctx.font = 'bold 10px sans-serif';
        ctx.fillStyle = '#374151';
        ctx.textAlign = 'center';
        ctx.fillText(formatIndianNumber(value), bar.x, value < 0 ? bar.y + 14 : bar.y - 6);
        ctx.restore();
      });
    });
  },
};

const CHART_COLORS = ['#2563eb', '#d97706', '#059669', '#7c3aed', '#dc2626', '#0891b2'];

// ══════════════════════════════════════════════════════════════
// The 3 reports, run together off one date range — field lists are the
// curated set of currency columns worth charting per report (confirmed via
// a live call to each endpoint); non-currency fields (day counts, ratios
// like DPO) are left out of the chart since they'd sit on an unreadable
// scale next to rupee amounts.
// ══════════════════════════════════════════════════════════════
interface ChartFieldDef { col: string; label: string; }

interface ReportDef {
  key: string;
  label: string;
  path: string; // under /api/tally-reports/...
  icon: React.ReactNode;
  chartTitle: string;
  chartSubtitle: string;
  fields: ChartFieldDef[];
}

const REPORTS: ReportDef[] = [
  {
    key: 'ebit', label: 'EBIT & Interest', path: '/api/tally-reports/ebit-interest-report',
    icon: <FaDatabase size={12} />,
    chartTitle: 'Profitability', chartSubtitle: 'Net profit, interest and EBIT',
    fields: [
      { col: 'Net Profit', label: 'Net Profit' },
      { col: 'Add: Interest', label: 'Interest' },
      { col: 'EBIT', label: 'EBIT' },
    ],
  },
  {
    key: 'bsbal', label: 'Balance Sheet', path: '/api/tally-reports/selected-bs-balances',
    icon: <FaDatabase size={12} />,
    chartTitle: 'Selected balance sheet', chartSubtitle: 'Total retains its reported sign',
    fields: [
      { col: 'Bank Accounts', label: 'Bank' },
      { col: 'Cash-in-hand', label: 'Cash' },
      { col: 'Sundry Creditors', label: 'Creditors' },
      { col: 'Total', label: 'Total' },
    ],
  },
  {
    key: 'dpo', label: 'DPO', path: '/api/tally-reports/dpo-report',
    icon: <FaClock size={12} />,
    chartTitle: 'DPO components', chartSubtitle: 'Payables, purchases and indirect expenses',
    fields: [
      { col: 'Closing Payables', label: 'Payables' },
      { col: 'Purchases', label: 'Purchases' },
      { col: 'Indirect Expenses', label: 'Indirect expenses' },
    ],
  },
];

type ReportStatus = 'idle' | 'running' | 'success' | 'error';

interface ReportResult {
  status: ReportStatus;
  row: Row | null;
  columns: string[];
  totalRequests: number;
  totalRecords: number;
  error?: string;
}

const IDLE_RESULT: ReportResult = { status: 'idle', row: null, columns: [], totalRequests: 0, totalRecords: 0 };

// ══════════════════════════════════════════════════════════════
// One report's chart card — a single bar per curated field, each bar its
// own color, value labeled above/below via valueLabelPlugin
// ══════════════════════════════════════════════════════════════
function ReportChartCard({ def, result }: { def: ReportDef; result: ReportResult }) {
  const row = result.row;

  let fields = row ? def.fields.filter(f => row[f.col] !== undefined && row[f.col] !== null && row[f.col] !== '') : [];
  if (row && fields.length === 0) {
    fields = Object.keys(row)
      .filter(c => !/date/i.test(c) && row[c] !== '' && row[c] != null && !isNaN(Number(row[c])))
      .map(c => ({ col: c, label: c }));
  }

  const data = {
    labels: fields.map(f => f.label),
    datasets: [{
      data: fields.map(f => Number(row?.[f.col]) || 0),
      backgroundColor: fields.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]),
      borderRadius: 6,
      barPercentage: 0.6,
    }],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 26, bottom: 10 } },
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: (ctx: any) => formatIndianNumber(ctx.parsed.y) } },
    },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 10 } } },
      y: { display: false, grid: { display: false } },
    },
  };

  return (
    <div className="border border-gray-200 rounded-2xl p-4 bg-white">
      <h4 className="text-xs font-bold text-gray-800">{def.chartTitle}</h4>
      <p className="text-[11px] text-gray-400 mb-3">{def.chartSubtitle}</p>
      <div className="h-56">
        {result.status === 'running' ? (
          <div className="h-full flex items-center justify-center text-gray-400 gap-2">
            <FaSpinner className="animate-spin" size={14} />
            <span className="text-xs">Running…</span>
          </div>
        ) : result.status === 'error' ? (
          <div className="h-full flex items-center justify-center text-xs text-red-500 text-center px-2">{result.error}</div>
        ) : fields.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-gray-400">No data for this period.</div>
        ) : (
          <Bar data={data} options={options} plugins={[valueLabelPlugin]} />
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// Modal — one date range, "Run reports" fires all 3 APIs sequentially,
// then shows a status card + chart card per report
// ══════════════════════════════════════════════════════════════
function CustomerLiveDataModal({ onClose }: { onClose: () => void }) {
  const initial = getCurrentYearRange();
  const [startDate, setStartDate] = useState(initial.from);
  const [endDate, setEndDate] = useState(initial.to);
  const [running, setRunning] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [results, setResults] = useState<Record<string, ReportResult>>(
    () => Object.fromEntries(REPORTS.map(r => [r.key, IDLE_RESULT]))
  );

  const abortRef = useRef<AbortController | null>(null);

  const handleRunAll = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setHasRun(true);
    setResults(Object.fromEntries(REPORTS.map(r => [r.key, { ...IDLE_RESULT, status: 'running' as const }])));

    for (const r of REPORTS) {
      if (controller.signal.aborted) break;
      try {
        const params = new URLSearchParams({
          start_date: toTallyDate(startDate),
          end_date: toTallyDate(endDate),
          mode: 'single',
        });
        const res = await fetch(`${r.path}?${params.toString()}`, { method: 'POST', signal: controller.signal });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(extractErrorMessage(json?.detail, `HTTP ${res.status}`));
        const { rows, columns } = extractData(json);
        setResults(prev => ({
          ...prev,
          [r.key]: {
            status: 'success',
            row: rows[0] ?? null,
            columns: columns.length > 0 ? columns : (rows[0] ? Object.keys(rows[0]) : []),
            totalRequests: typeof json?.total_requests === 'number' ? json.total_requests : 1,
            totalRecords: typeof json?.total_records === 'number' ? json.total_records : rows.length,
          },
        }));
      } catch (err) {
        const msg = err instanceof DOMException && err.name === 'AbortError'
          ? 'Stopped.'
          : (err instanceof Error ? err.message : 'Failed to fetch data');
        setResults(prev => ({ ...prev, [r.key]: { status: 'error', row: null, columns: [], totalRequests: 0, totalRecords: 0, error: msg } }));
      }
    }

    setRunning(false);
    abortRef.current = null;
  };

  const handleStop = () => abortRef.current?.abort();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(5px)' }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full flex flex-col overflow-hidden" style={{ maxWidth: '98vw', width: '1400px', height: '90vh', maxHeight: '98vh' }}>
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-500 px-5 py-3.5 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <FaDatabase className="text-white" size={15} />
            </div>
            <div>
              <h2 className="text-white font-bold text-sm tracking-wide">Customer Live Data</h2>
              <p className="text-white/70 text-[11px]">Tally reports from the connected customer API</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onClose}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors border border-white/20">
              <FaChevronLeft size={10} />
              Back
            </button>
            <button onClick={onClose} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
              <FaTimes size={14} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5">
          {/* Form */}
          <div className="flex flex-wrap items-end gap-3 pb-4 border-b border-gray-100">
            <div className="w-40">
              <DateField label="From Date" value={startDate} onChange={setStartDate} />
            </div>
            <div className="w-40">
              <DateField label="To Date" value={endDate} onChange={setEndDate} />
            </div>

            <button onClick={handleRunAll} disabled={running}
              className="flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-60 shadow-sm">
              {running ? <FaSpinner className="animate-spin" size={11} /> : <FaPlay size={10} />}
              {running ? 'Running…' : 'Run reports'}
            </button>

            {running && (
              <button onClick={handleStop}
                className="flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-red-500 hover:bg-red-600 rounded-lg transition-colors shadow-sm">
                <FaStop size={10} /> Stop
              </button>
            )}

            <div className="ml-auto text-right">
              <div className="text-xs font-bold text-gray-700">{formatPeriodDate(startDate)} - {formatPeriodDate(endDate)}</div>
              <div className="text-[11px] text-gray-400">
                {running ? 'Running sequentially…' : `${REPORTS.length} reports will run sequentially`}
              </div>
            </div>
          </div>

          {!hasRun ? (
            <div className="py-16 flex flex-col items-center justify-center text-center text-gray-400">
              <FaDatabase size={28} className="mb-2 opacity-40" />
              <p className="text-xs">Set your date range above and click <span className="font-semibold text-gray-500">Run reports</span> to pull all 3 reports.</p>
            </div>
          ) : (
            <>
              {/* Status cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                {REPORTS.map(r => {
                  const res = results[r.key];
                  return (
                    <div key={r.key} className="border border-gray-200 rounded-2xl p-4 bg-white flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-gray-800">{r.label}</div>
                        <div className="text-[11px] text-gray-400 mt-0.5">
                          {res.status === 'success' && `${res.totalRequests} request${res.totalRequests === 1 ? '' : 's'} · ${res.totalRecords} row${res.totalRecords === 1 ? '' : 's'}`}
                          {res.status === 'running' && 'Running…'}
                          {res.status === 'error' && (res.error || 'Failed')}
                          {res.status === 'idle' && 'Pending'}
                        </div>
                      </div>
                      {res.status === 'success' && (
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => res.row && downloadCSV([res.row], `${r.label.replace(/\s+/g, '_')}.csv`, res.columns)}
                            title="Download CSV"
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-full transition-colors">
                            <FaDownload size={11} />
                          </button>
                          <span className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded-full">
                            <FaCheckCircle size={10} /> SUCCESS
                          </span>
                        </div>
                      )}
                      {res.status === 'error' && (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-50 text-red-600 text-[10px] font-bold rounded-full">
                          <FaExclamationCircle size={10} /> ERROR
                        </span>
                      )}
                      {res.status === 'running' && (
                        <FaSpinner className="animate-spin text-gray-300" size={14} />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Charts */}
              <div className="flex items-center justify-between mt-6 mb-3">
                <span className="flex items-center gap-1.5 text-xs font-bold text-gray-700">
                  <FaChartBar size={11} className="text-blue-500" /> Charts
                </span>
                <span className="text-[11px] text-gray-400">Current selected period</span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {REPORTS.map(r => (
                  <ReportChartCard key={r.key} def={r} result={results[r.key]} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// Default export — tab trigger + modal (same pattern as LiveData.tsx)
// ══════════════════════════════════════════════════════════════
export default function CustomerLiveData() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-all duration-200 text-[11px] whitespace-nowrap border border-transparent bg-gray-100 text-gray-700 hover:bg-gray-200 hover:text-blue-600"
      >
        <FaDatabase size={12} className="flex-shrink-0" />
        Customer Live Data
      </button>
      {open && <CustomerLiveDataModal onClose={() => setOpen(false)} />}
    </>
  );
}
