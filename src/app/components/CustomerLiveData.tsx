'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import {
  FaDatabase, FaTimes, FaChevronLeft, FaChevronRight, FaCalendarAlt, FaPlay,
  FaSpinner, FaStop, FaDownload, FaSearch, FaSort, FaSortUp, FaSortDown,
  FaFileInvoiceDollar, FaBalanceScale,
} from 'react-icons/fa';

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
// Result table — sortable, searchable, downloadable, horizontal scroll
// ══════════════════════════════════════════════════════════════
function ResultTable({ rows, columns, loading, onDownload }: { rows: Row[]; columns: string[]; loading?: boolean; onDownload: () => void }) {
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const toggleSort = (col: string) => {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortCol(col); setSortDir('asc'); }
  };

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    let r = q
      ? rows.filter(row => columns.some(c => String(row[c] ?? '').toLowerCase().includes(q)))
      : rows;
    if (sortCol) {
      r = [...r].sort((a, b) => {
        const av = a[sortCol] ?? '', bv = b[sortCol] ?? '';
        const an = Number(av), bn = Number(bv);
        const cmp = av !== '' && bv !== '' && !isNaN(an) && !isNaN(bn)
          ? an - bn
          : String(av).localeCompare(String(bv));
        return sortDir === 'asc' ? cmp : -cmp;
      });
    }
    return r;
  }, [rows, columns, search, sortCol, sortDir]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-14 text-gray-400 gap-2">
        <FaSpinner className="animate-spin" size={14} />
        <span className="text-sm">Loading…</span>
      </div>
    );
  }
  if (rows.length === 0) {
    return <p className="text-center py-14 text-sm text-gray-400">No rows returned.</p>;
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between gap-3 mb-2 flex-shrink-0 flex-wrap">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-full">
          {visibleRows.length} of {rows.length} rows
        </span>
        <div className="flex items-center gap-2">
          <div className="relative">
            <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={10} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search rows…"
              className="pl-7 pr-2 py-1.5 text-xs border border-gray-200 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-200 w-48"
            />
          </div>
          <button onClick={onDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-full transition-colors">
            <FaDownload size={10} /> Excel
          </button>
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-auto border border-gray-200 rounded-xl">
        <table className="text-xs border-collapse" style={{ minWidth: '100%' }}>
          <thead>
            <tr className="bg-blue-600">
              {columns.map(col => (
                <th key={col} onClick={() => toggleSort(col)}
                  className="px-3 py-2.5 text-left font-bold text-white whitespace-nowrap sticky top-0 bg-blue-600 cursor-pointer select-none hover:bg-blue-700 transition-colors">
                  <span className="flex items-center gap-1">
                    {col}
                    {sortCol === col
                      ? (sortDir === 'asc' ? <FaSortUp size={10} /> : <FaSortDown size={10} />)
                      : <FaSort size={9} className="text-blue-200" />}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row, i) => (
              <tr key={i} className={`hover:bg-blue-50/60 transition-colors ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/60'}`}>
                {columns.map(col => (
                  <td key={col} className="px-3 py-2 text-gray-700 whitespace-nowrap border-t border-gray-100 tabular-nums">
                    {row[col] == null || row[col] === '' ? <span className="text-gray-300">—</span> : String(row[col])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// The two reports — confirmed via the Swagger "Execute" response: mode is
// "single" or "loop".
// ══════════════════════════════════════════════════════════════
const MODE_OPTIONS = ['single', 'loop'];

interface ReportDef {
  key: string;
  label: string;
  path: string; // under /api/tally-reports/...
  icon: React.ReactNode;
}

const REPORTS: ReportDef[] = [
  { key: 'ebit',  label: 'Ebit Interest Report',  path: '/api/tally-reports/ebit-interest-report',  icon: <FaFileInvoiceDollar size={12} /> },
  { key: 'bsbal', label: 'Selected Bs Balances',  path: '/api/tally-reports/selected-bs-balances',  icon: <FaBalanceScale size={12} /> },
];

function ReportPanel({ report }: { report: ReportDef }) {
  const initial = getCurrentYearRange();
  const [startDate, setStartDate] = useState(initial.from);
  const [endDate, setEndDate] = useState(initial.to);
  const [mode, setMode] = useState(MODE_OPTIONS[0]);
  const [fileName, setFileName] = useState('');

  const [rows, setRows] = useState<Row[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasRun, setHasRun] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const handleRun = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        start_date: toTallyDate(startDate),
        end_date: toTallyDate(endDate),
        mode,
      });
      if (fileName.trim()) params.set('file_name', fileName.trim());

      const res = await fetch(`${report.path}?${params.toString()}`, { method: 'POST', signal: controller.signal });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractErrorMessage(json?.detail, `HTTP ${res.status}`));
      const { rows: r, columns: c } = extractData(json);
      setRows(r);
      setColumns(c.length > 0 ? c : (r.length > 0 ? Object.keys(r[0]) : []));
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Request stopped.');
      } else {
        setError(err instanceof Error ? err.message : 'Failed to fetch data');
      }
      setRows([]);
      setColumns([]);
    } finally {
      setLoading(false);
      setHasRun(true);
      abortRef.current = null;
    }
  };

  const handleStop = () => abortRef.current?.abort();

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Form */}
      <div className="p-4 border-b border-gray-100 flex-shrink-0">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <DateField label="Start Date" value={startDate} onChange={setStartDate} />
          </div>
          <div className="w-40">
            <DateField label="End Date" value={endDate} onChange={setEndDate} />
          </div>
          <div className="w-32">
            <label className="block text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-1">Mode</label>
            <select value={mode} onChange={e => setMode(e.target.value)}
              className="w-full px-2.5 py-2 text-xs border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 capitalize">
              {MODE_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="w-48">
            <label className="block text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-1">File Name (optional)</label>
            <input value={fileName} onChange={e => setFileName(e.target.value)} placeholder="e.g. company.tally"
              className="w-full px-2.5 py-2 text-xs border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400" />
          </div>

          <button onClick={handleRun} disabled={loading}
            className="flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-60 shadow-sm">
            {loading ? <FaSpinner className="animate-spin" size={11} /> : <FaPlay size={10} />}
            {loading ? 'Running…' : 'Run'}
          </button>

          {loading && (
            <button onClick={handleStop}
              className="flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-red-500 hover:bg-red-600 rounded-lg transition-colors shadow-sm">
              <FaStop size={10} />
              Stop
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 min-h-0 p-4">
        {error && (
          <div className="mb-3 px-3 py-2 bg-red-50 border border-red-200 text-red-600 text-xs rounded-lg">
            {error}
          </div>
        )}
        {hasRun && !error && (
          <ResultTable
            rows={rows} columns={columns} loading={loading}
            onDownload={() => downloadCSV(rows, `${report.label.replace(/\s+/g, '_')}.csv`, columns)}
          />
        )}
        {!hasRun && !error && (
          <div className="h-full flex flex-col items-center justify-center text-center text-gray-400">
            <FaDatabase size={28} className="mb-2 opacity-40" />
            <p className="text-xs">Set your filters above and click <span className="font-semibold text-gray-500">Run</span> to fetch the report.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// Modal — two tabs, one per report, same look as the Live Data tab trigger
// ══════════════════════════════════════════════════════════════
function CustomerLiveDataModal({ onClose }: { onClose: () => void }) {
  const [activeReport, setActiveReport] = useState(REPORTS[0].key);
  const report = REPORTS.find(r => r.key === activeReport)!;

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

        {/* Tabs */}
        <div className="flex gap-1 px-4 pt-3 border-b border-gray-100 flex-shrink-0 overflow-x-auto">
          {REPORTS.map(r => (
            <button key={r.key} onClick={() => setActiveReport(r.key)}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-colors whitespace-nowrap ${
                activeReport === r.key
                  ? 'text-blue-700 border-blue-600 bg-blue-50'
                  : 'text-gray-500 border-transparent hover:text-gray-700 hover:bg-gray-50'
              }`}>
              {r.icon} {r.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0">
          <ReportPanel key={report.key} report={report} />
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
