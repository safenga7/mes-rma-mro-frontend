"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

// Basic row shape from /api/test-results
type Row = { serial: string; result: "PASS" | "FAIL"; ts: number };

// Lightweight Skeleton block
function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={
        "animate-pulse rounded-md bg-slate-200/70 dark:bg-slate-800/50 " +
        className
      }
    />
  );
}

// Minimal icons (inline SVG) for steps
function IconReceived() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="opacity-90">
      <path d="M3 6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H9.5L6 21v-3H6a3 3 0 0 1-3-3V6z"/>
    </svg>
  );
}
function IconRepair() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="opacity-90">
      <path d="M21.7 13.35l-3.03 3.03-3.05-3.05 3.03-3.03a4 4 0 1 0-5.66-5.66L10.97 5.7l1.41 1.41-7.43 7.43a3 3 0 0 0-.78 1.33L3 20.99l4.12-1.17a3 3 0 0 0 1.33-.78l7.43-7.43 1.41 1.41 4.41-4.41a6 6 0 0 1 0 8.49z"/>
    </svg>
  );
}
function IconTest() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="opacity-90">
      <path d="M7 2h10v2h-3v5.59l4.7 4.7a1 1 0 0 1-1.41 1.41L12.59 11H11a4 4 0 1 1-4-4V4H7V2zm0 7a2 2 0 1 0 2 2H9a2 2 0 0 0-2-2z"/>
    </svg>
  );
}
function IconPass() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="opacity-90">
      <path d="M9 16.17l-3.88-3.88-1.41 1.41L9 19 20.29 7.71 18.88 6.3 9 16.17z"/>
    </svg>
  );
}
function IconFail() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="opacity-90">
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
    </svg>
  );
}

// Small colored dot used in the spine
function Dot({ color }: { color: "green" | "red" | "slate" | "amber" }) {
  const map: Record<string, string> = {
    green: "bg-green-500 border-green-600",
    red: "bg-red-500 border-red-600",
    slate: "bg-slate-400 border-slate-500",
    amber: "bg-amber-500 border-amber-600",
  };
  return <span className={`block w-2.5 h-2.5 rounded-full border ${map[color]}`} />;
}

export default function TraceabilityPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [live, setLive] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const router = useRouter();
  const search = useSearchParams();

  // Prefill from ?serial=
  useEffect(() => {
    const s = search.get("serial");
    if (s) setQ(s.toUpperCase());
  }, [search]);

  const load = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const res = await fetch("/api/test-results", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as Row[];
      setRows(Array.isArray(data) ? data.sort((a, b) => b.ts - a.ts) : []);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Live auto refresh
  useEffect(() => {
    if (live) {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => void load(), 4000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [live, load]);

  const filtered = useMemo(() => {
    const s = q.trim().toUpperCase();
    return s ? rows.filter((r) => r.serial.includes(s)) : rows;
  }, [rows, q]);

  function fmt(ts: number) {
    return new Date(ts).toLocaleString();
  }

  function openTerminal(serial: string) {
    router.push(`/mes/terminal?serial=${encodeURIComponent(serial)}`);
  }

  // Build a demo step timeline around the latest event per serial
  // If latest result is FAIL → Received → In Repair → Test → FAIL
  // If latest result is PASS → Received → Test → PASS
  const bySerial = useMemo(() => {
    type Step = {
      key: string;
      label: string;
      icon: JSX.Element;
      color: "green" | "red" | "slate" | "amber";
      ts: number;
    };

    const map = new Map<string, Row[]>();
    for (const r of filtered) {
      if (!map.has(r.serial)) map.set(r.serial, []);
      map.get(r.serial)!.push(r);
    }
    const pairs = Array.from(map.entries()).map(([serial, events]) => {
      events.sort((a, b) => b.ts - a.ts);
      const latest = events[0];
      const base: Step[] = [
        { key: "received", label: "Received", icon: <IconReceived />, color: "slate", ts: latest.ts - 3 * 60 * 1000 },
      ];
      if (latest.result === "FAIL") {
        base.push({ key: "repair", label: "In Repair", icon: <IconRepair />, color: "amber", ts: latest.ts - 2 * 60 * 1000 });
      }
      base.push({ key: "test", label: "Test", icon: <IconTest />, color: "slate", ts: latest.ts - 60 * 1000 });
      base.push({
        key: latest.result.toLowerCase(),
        label: latest.result,
        icon: latest.result === "PASS" ? <IconPass /> : <IconFail />,
        color: latest.result === "PASS" ? "green" : "red",
        ts: latest.ts,
      });
      return { serial, steps: base };
    });
    // newest serials first by last timestamp
    return pairs.sort((a, b) => b.steps[b.steps.length - 1].ts - a.steps[a.steps.length - 1].ts);
  }, [filtered]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Traceability</h1>
          <p className="text-slate-600 dark:text-slate-400">
            Visual timeline per unit and quick jump to the MES Terminal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter by serial (e.g., SN300)"
            className="rounded-xl border px-3 py-1.5 text-sm bg-white/80 dark:bg-slate-900/60 dark:border-slate-700 outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
          />
          <button
            onClick={() => setLive((v) => !v)}
            className={
              "px-3 py-1.5 rounded-2xl border text-sm font-medium " +
              (live ? "bg-emerald-600 text-white border-emerald-600" : "hover:bg-slate-50 dark:hover:bg-slate-800")
            }
            aria-pressed={live}
            title={live ? "Live on (auto-refresh)" : "Live off"}
          >
            {live ? "Live: ON" : "Live"}
          </button>
          <button
            onClick={() => void load()}
            className="px-3 py-1.5 rounded-2xl border text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            title="Refresh now"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="kpi-card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-medium">Timeline</h2>
          <div className="text-sm text-slate-500">Total: {bySerial.length}</div>
        </div>

        {loading ? (
          <div className="space-y-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-start gap-4">
                <div className="flex flex-col items-center">
                  <Skeleton className="w-2.5 h-2.5" />
                  <Skeleton className="w-px h-16 mt-1" />
                </div>
                <div className="flex-1">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-4 w-40 mt-2" />
                  <Skeleton className="h-4 w-24 mt-2" />
                </div>
                <Skeleton className="h-7 w-28" />
              </div>
            ))}
          </div>
        ) : bySerial.length === 0 ? (
          <div className="text-slate-500 dark:text-slate-400">No events yet. Try running a test in MES Terminal.</div>
        ) : (
          <div className="space-y-6">
            {bySerial.map(({ serial, steps }) => (
              <div key={serial} className="rounded-xl border dark:border-slate-800 p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="font-mono font-semibold">{serial}</div>
                  <button
                    onClick={() => openTerminal(serial)}
                    className="px-3 py-1.5 rounded-2xl border text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Open in Terminal
                  </button>
                </div>
                <ol className="relative pl-4">
                  {steps.map((s, idx) => (
                    <li key={s.key + idx} className="relative flex gap-3 py-2">
                      <div className="absolute left-0 top-0 bottom-0 ml-[-10px]">
                        {/* spine */}
                        <div className="h-full w-px bg-slate-200 dark:bg-slate-800 translate-x-2" />
                      </div>
                      <div className="relative z-10 mt-1">
                        <div
                          className={`flex items-center justify-center w-5 h-5 rounded-full border text-[10px] ${
                            s.color === "green"
                              ? "bg-green-50 text-green-700 border-green-200"
                              : s.color === "red"
                              ? "bg-red-50 text-red-700 border-red-200"
                              : s.color === "amber"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-slate-50 text-slate-700 border-slate-200"
                          }`}
                          title={s.label}
                        >
                          {/* icon */}
                          <span className="leading-none">{s.icon}</span>
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="text-xs text-slate-500 dark:text-slate-400">{new Date(s.ts).toLocaleString()}</div>
                        <div className="font-medium">{s.label}</div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-2xl border border-yellow-300 bg-yellow-50 text-yellow-800 p-3">
            Failed to load data. Please try again.
          </div>
        )}
      </div>
    </div>
  );
}
