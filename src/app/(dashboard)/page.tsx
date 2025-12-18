"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function Badge({
  children,
  variant = "slate",
}: {
  children: any;
  variant?: "green" | "red" | "slate";
}) {
  const base =
    "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium border";
  const style =
    variant === "green"
      ? "bg-green-50 text-green-700 border-green-200"
      : variant === "red"
      ? "bg-red-50 text-red-700 border-red-200"
      : "bg-slate-50 text-slate-700 border-slate-200";
  return <span className={`${base} ${style}`}>{children}</span>;
}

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

type Row = { serial: string; result: "PASS" | "FAIL"; ts: number };
type TimeFilter = "ALL" | "HOUR" | "TODAY";

const fadeUp = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};
const fadeIn = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.3 } },
};
const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

export default function DashboardPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [filter, setFilter] = useState<TimeFilter>("ALL");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [present, setPresent] = useState(false);
  const [live, setLive] = useState(true);
  const prevLiveRef = useRef<boolean>(true);
  const [traceQuery, setTraceQuery] = useState("");

  const load = useCallback(async (soft = false) => {
    try {
      setError(null);
      if (!initialized && !soft) setLoading(true);
      if (initialized && soft) setUpdating(true);
      const res = await fetch("/api/test-results", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: Row[] = await res.json();
      setRows(Array.isArray(data) ? data : []);
      if (!initialized) setInitialized(true);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load");
    } finally {
      if (!initialized) setLoading(false);
      if (initialized && soft) setUpdating(false);
    }
  }, [initialized]);

  useEffect(() => {
    if (!live) return; // pause polling when live is off
    // initial hard load (shows skeleton once)
    load(false);
    // subsequent soft loads to avoid flashing skeletons
    intervalRef.current = setInterval(() => load(true), 3000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [load, live]);

  useEffect(() => {
    if (present) {
      prevLiveRef.current = live;
      if (live) setLive(false);
    } else {
      setLive(prevLiveRef.current);
    }
  }, [present]);

  useEffect(() => {
    if (!present) return;
    const order: TimeFilter[] = ["ALL", "HOUR", "TODAY"];
    const id = setInterval(() => {
      setFilter((prev) => {
        const i = order.indexOf(prev);
        return order[(i + 1) % order.length];
      });
    }, 5000);
    return () => clearInterval(id);
  }, [present]);

  const filteredByTime = useMemo(() => {
    if (filter === "ALL") return rows;
    const now = Date.now();
    if (filter === "HOUR") {
      return rows.filter((r) => now - r.ts <= 1000 * 60 * 60);
    }
    // TODAY
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    return rows.filter((r) => r.ts >= startOfDay.getTime());
  }, [rows, filter]);

  const total = filteredByTime.length;
  const pass = filteredByTime.filter((r) => r.result === "PASS").length;
  const fail = total - pass;
  const fpy = total ? pass / total : 0;
  const oee = fpy * 0.85; // demo approximation
  const shortagesCount = 0;
  const pendingPOs = 0;
  const shipmentsToday = 0;

  const sparkData = useMemo(() => {
    const last = filteredByTime.slice(-20).map((r) => (r.result === "PASS" ? 1 : 0));
    const pad = Math.max(0, 6 - last.length); // keep min points for stability
    return Array.from({ length: pad }, () => 0).concat(last);
  }, [filteredByTime]);

  const latestBySerial = useMemo(() => {
    const map = new Map<string, Row>();
    for (const r of rows) {
      const prev = map.get(r.serial);
      if (!prev || r.ts > prev.ts) map.set(r.serial, r);
    }
    // sort by newest first
    return Array.from(map.values()).sort((a, b) => b.ts - a.ts);
  }, [rows]);

  const traceFiltered = useMemo(() => {
    const q = traceQuery.trim().toLowerCase();
    if (!q) return latestBySerial;
    return latestBySerial.filter((r) => r.serial.toLowerCase().includes(q));
  }, [latestBySerial, traceQuery]);

  function fmtTime(ts: number) {
    try {
      return new Date(ts).toLocaleTimeString();
    } catch {
      return "—";
    }
  }

  function exportCSV() {
    const head = ["time", "serial", "result"];
    const lines = [head.join(",")].concat(
      rows.map((r) => [new Date(r.ts).toISOString(), r.serial, r.result].join(","))
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "test-results.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  function exportTraceCSV() {
    const head = ["serial", "last_result", "time"];
    const lines = [head.join(",")].concat(
      traceFiltered.map((r) => [r.serial, r.result, new Date(r.ts).toISOString()].join(","))
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "traceability-latest.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  function Sparkline({ data }: { data: number[] }) {
    const n = Math.max(2, data.length);
    const w = Math.max(72, n * 8);
    const h = 32;

    const points = data.map((v, i) => {
      const x = (i / (n - 1)) * (w - 4) + 2; // padding 2px
      const y = (1 - v) * (h - 4) + 2;       // 1->top, 0->bottom
      return { x, y, v };
    });

    const polyPoints = points.map(p => `${p.x},${p.y}`).join(" ");

    // Build an area path under the line (closed shape)
    const areaPath =
      `M ${points[0].x},${h - 2} ` +
      points.map(p => `L ${p.x},${p.y}`).join(" ") +
      ` L ${points[points.length - 1].x},${h - 2} Z`;

    // Dynamic color by average pass ratio within the window
    const avg = data.length ? data.reduce((a, b) => a + b, 0) / data.length : 0;
    const color = avg >= 0.8 ? "var(--ok, #16a34a)" : "var(--bad, #dc2626)";

    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="block w-full h-[32px]" preserveAspectRatio="xMidYMid meet">
        {/* area fill */}
        <path d={areaPath} fill={color} opacity="0.12" />
        {/* line */}
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyPoints}
        />
        {/* simple hover points with native tooltip */}
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="2.5" fill={color} className="opacity-0 hover:opacity-100 transition-opacity" />
            <title>{p.v ? "PASS" : "FAIL"}</title>
          </g>
        ))}
      </svg>
    );
  }

  async function seedDemo(count = 30) {
    const serials = ["SN100", "SN200", "SN300", "SN400", "SN500"];
    for (let i = 0; i < count; i++) {
      const serial =
        serials[Math.floor(Math.random() * serials.length)] +
        "-" +
        (1000 + Math.floor(Math.random() * 9000));
      const result: "PASS" | "FAIL" = Math.random() < 0.78 ? "PASS" : "FAIL";
      await fetch("/api/test-results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serial, result }),
      });
      // small delay to avoid locking the UI/network
      await sleep(40);
    }
    await load();
  }

  return (
    <div className={`space-y-6 ${present ? "text-[1.05rem]" : ""}`}>
      <motion.div className="flex items-center justify-between" variants={fadeUp} initial="hidden" animate="show">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilter("ALL")}
            aria-pressed={filter==="ALL"}
            title="Show all results"
            className={`px-3 py-1.5 rounded-2xl border text-sm ${filter==="ALL"?"bg-slate-900 text-white dark:bg-white dark:text-slate-900":"hover:bg-slate-50 dark:hover:bg-slate-800"}`}
          >All</button>
          <button
            onClick={() => setFilter("HOUR")}
            aria-pressed={filter==="HOUR"}
            title="Show results from the last hour"
            className={`px-3 py-1.5 rounded-2xl border text-sm ${filter==="HOUR"?"bg-slate-900 text-white dark:bg-white dark:text-slate-900":"hover:bg-slate-50 dark:hover:bg-slate-800"}`}
          >Last Hour</button>
          <button
            onClick={() => setFilter("TODAY")}
            aria-pressed={filter==="TODAY"}
            title="Show today's results"
            className={`px-3 py-1.5 rounded-2xl border text-sm ${filter==="TODAY"?"bg-slate-900 text-white dark:bg-white dark:text-slate-900":"hover:bg-slate-50 dark:hover:bg-slate-800"}`}
          >Today</button>
          <button
            onClick={() => setLive((v) => !v)}
            aria-pressed={live}
            title={live ? "Pause live updates" : "Resume live updates"}
            className={`px-3 py-1.5 rounded-2xl border text-sm ${live ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "hover:bg-slate-50 dark:hover:bg-slate-800"}`}
          >
            {live ? "Live" : "Paused"}
          </button>
          <button
            onClick={() => seedDemo(30)}
            className="px-3 py-1.5 rounded-2xl border text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
            title="Generate demo results"
          >
            Generate Demo
          </button>
          <button
            onClick={() => setPresent((p) => !p)}
            className="px-3 py-1.5 rounded-2xl border text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
            title="Presentation mode"
          >
            {present ? "Normal View" : "Presentation"}
          </button>
          {!present && (
            <>
              <button onClick={exportCSV} className="px-3 py-1.5 rounded-2xl border text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                Export CSV
              </button>
              <button onClick={() => load(false)} className="px-3 py-1.5 rounded-2xl border text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                Refresh
              </button>
            </>
          )}
        </div>
      </motion.div>

      <motion.div
        aria-busy={updating}
        className={`grid md:grid-cols-4 gap-4 transition-opacity ${updating ? "opacity-80" : "opacity-100"}`}
        variants={stagger}
        initial="hidden"
        animate="show"
      >
        {loading ? (
          <>
            <motion.div className="kpi-card" variants={fadeUp}>
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-8 w-24 mt-3" />
            </motion.div>
            <motion.div className="kpi-card" variants={fadeUp}>
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-8 w-24 mt-3" />
            </motion.div>
            <motion.div className="kpi-card" variants={fadeUp}>
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-8 w-24 mt-3" />
                </div>
                <Skeleton className={`${present ? "w-40 md:w-48" : "w-28 md:w-32"} h-8 ml-4`} />
              </div>
            </motion.div>
            <motion.div className="kpi-card" variants={fadeUp}>
              <Skeleton className="h-4 w-28" />
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Skeleton className="h-6" />
                <Skeleton className="h-6" />
                <Skeleton className="h-6" />
              </div>
            </motion.div>
          </>
        ) : (
          <>
            <motion.div className="kpi-card" variants={fadeUp}>
              <div className="text-sm text-slate-500 dark:text-slate-400">WIP</div>
              <div className={`font-bold mt-2 ${present ? "text-4xl" : "text-3xl"}`}>—</div>
            </motion.div>
            <motion.div className="kpi-card" variants={fadeUp}>
              <div className="text-sm text-slate-500 dark:text-slate-400">FPY</div>
              <div className={`font-bold mt-2 ${present ? "text-4xl" : "text-3xl"}`}>{(fpy * 100).toFixed(1)}%</div>
            </motion.div>
            <motion.div className="kpi-card flex items-center justify-between" variants={fadeUp}>
              <div>
                <div className="text-sm text-slate-500 dark:text-slate-400">OEE (demo)</div>
                <div className={`font-bold mt-2 ${present ? "text-4xl" : "text-3xl"}`}>{(oee * 100).toFixed(1)}%</div>
              </div>
              <div className={`opacity-80 ${present ? "w-40 md:w-48" : "w-28 md:w-32"} overflow-hidden`}>
                <Sparkline data={sparkData} />
              </div>
            </motion.div>
            <motion.div className="kpi-card" variants={fadeUp}>
              <div className="text-sm text-slate-500 dark:text-slate-400">Today (filtered)</div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Total</div>
                  <div className={`font-bold ${present ? "text-2xl" : "text-xl"}`}>{total}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Pass</div>
                  <div className={`font-bold text-green-600 dark:text-green-400 ${present ? "text-2xl" : "text-xl"}`}>{pass}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Fail</div>
                  <div className={`font-bold text-red-600 dark:text-red-400 ${present ? "text-2xl" : "text-xl"}`}>{fail}</div>
                </div>
              </div>
            </motion.div>
            <motion.div className="kpi-card" variants={fadeUp}>
              <div className="text-sm text-slate-500 dark:text-slate-400">Supply Chain</div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Shortages</div>
                  <div className={`font-bold ${present ? "text-2xl" : "text-xl"}`}>{shortagesCount}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">POs Pending</div>
                  <div className={`font-bold ${present ? "text-2xl" : "text-xl"}`}>{pendingPOs}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Shipments</div>
                  <div className={`font-bold ${present ? "text-2xl" : "text-xl"}`}>{shipmentsToday}</div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </motion.div>

      <motion.div
        aria-busy={updating}
        className={`kpi-card transition-opacity ${updating ? "opacity-80" : "opacity-100"}`}
        variants={fadeIn}
        initial="hidden"
        animate="show"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-medium">Recent Test Results</h2>
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 text-red-700 px-3 py-1.5 text-sm flex items-center justify-between"
            >
              <span>Failed to load data: {error}</span>
              <button
                onClick={() => load(false)}
                className="ml-3 px-2 py-1 rounded-lg border text-xs hover:bg-red-100"
              >
                Retry
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2">Time</th>
                  <th className="py-2">Serial</th>
                  <th className="py-2">Result</th>
                </tr>
              </thead>
              <tbody data-testid="results-tbody">
                {Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-t dark:border-slate-800">
                    <td className="py-2"><Skeleton className="h-4 w-24" /></td>
                    <td className="py-2"><Skeleton className="h-4 w-36" /></td>
                    <td className="py-2"><Skeleton className="h-4 w-16" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : filteredByTime.length === 0 ? (
          <div className="text-slate-500 dark:text-slate-400">
            No data yet. Run a test in <span className="font-medium">MES Terminal</span>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="results-table">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2">Time</th>
                  <th className="py-2">Serial</th>
                  <th className="py-2">Result</th>
                </tr>
              </thead>
              <tbody data-testid="results-tbody">
                <AnimatePresence initial={false}>
                  {filteredByTime.map((r, i) => (
                    <motion.tr data-testid={`result-row-${r.serial}`}
                      key={r.serial + "-" + r.ts}
                      className="border-t dark:border-slate-800"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.25 }}
                    >
                      <td className="py-2">{fmtTime(r.ts)}</td>
                      <td className="py-2 font-medium">
                        <Link href={`/mes/terminal?serial=${encodeURIComponent(r.serial)}`} className="underline decoration-dotted hover:decoration-solid">
                          {r.serial}
                        </Link>
                      </td>
                      <td className="py-2">
                        <Badge variant={r.result === "PASS" ? "green" : "red"}>{r.result}</Badge>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      <motion.div
        aria-busy={updating}
        className={`kpi-card transition-opacity ${updating ? "opacity-80" : "opacity-100"}`}
        variants={fadeIn}
        initial="hidden"
        animate="show"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-medium">Traceability (latest by serial)</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={exportTraceCSV}
              className="px-3 py-1.5 rounded-2xl border text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
              title="Export current traceability view"
            >
              Export
            </button>
            <input
              value={traceQuery}
              onChange={(e) => setTraceQuery(e.target.value)}
              placeholder="Search serial..."
              aria-label="Search serial"
              className="rounded-2xl border px-3 py-1.5 text-sm bg-white/80 dark:bg-slate-900/60 dark:border-slate-700 outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
            />
          </div>
        </div>
        {loading ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2">Serial</th>
                  <th className="py-2">Last Result</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody data-testid="trace-tbody">
                {Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-t dark:border-slate-800">
                    <td className="py-2"><Skeleton className="h-4 w-36" /></td>
                    <td className="py-2"><Skeleton className="h-4 w-20" /></td>
                    <td className="py-2"><Skeleton className="h-4 w-24" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : traceFiltered.length === 0 ? (
          <div className="text-slate-500 dark:text-slate-400">No serials match your search.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="trace-table">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2">Serial</th>
                  <th className="py-2">Last Result</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody data-testid="trace-tbody">
                {traceFiltered.map((r, i) => (
                  <tr key={i} data-testid={`trace-row-${r.serial}`} className="border-t dark:border-slate-800">
                    <td className="py-2 font-medium">
                      <Link href={`/mes/terminal?serial=${encodeURIComponent(r.serial)}`} className="underline decoration-dotted hover:decoration-solid">
                        {r.serial}
                      </Link>
                    </td>
                    <td className="py-2">
                      <Badge variant={r.result === "PASS" ? "green" : "red"}>{r.result}</Badge>
                    </td>
                    <td className="py-2">{fmtTime(r.ts)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </div>
  );
}