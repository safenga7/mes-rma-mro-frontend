"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";

type RMAStatus = "Received" | "In Repair" | "Fixed" | "Scrapped";
type RMAItem = {
  serial: string;
  status: RMAStatus;
  notes?: string;
  ts: number;
};

function StatusBadge({ status }: { status: RMAStatus }) {
  const cls =
    status === "Fixed"
      ? "text-green-700 bg-green-50 border-green-200 dark:text-green-300 dark:bg-green-900/30 dark:border-green-800"
      : status === "In Repair"
      ? "text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-900/30 dark:border-amber-800"
      : status === "Scrapped"
      ? "text-red-700 bg-red-50 border-red-200 dark:text-red-300 dark:bg-red-900/30 dark:border-red-800"
      : "text-slate-700 bg-slate-50 border-slate-200 dark:text-slate-300 dark:bg-slate-900/30 dark:border-slate-700"; // Received
  return (
    <span className={`px-2 py-0.5 text-xs rounded-full border inline-flex items-center gap-1 ${cls}`}>
      {status}
    </span>
  );
}

export default function RmaMroPage() {
  const [serial, setSerial] = useState("");
  const [status, setStatus] = useState<RMAStatus>("Received");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<RMAItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [fadeIn, setFadeIn] = useState(false);
  // Anti-flicker view model: show stable view while polling merges
  const [viewItems, setViewItems] = useState<RMAItem[]>([]);
  const [isMerging, setIsMerging] = useState(false);
  // Toolbar controls: status filter, search, and live refresh
  const [filterStatus, setFilterStatus] = useState<RMAStatus | "All">("All");
  const [query, setQuery] = useState("");
  const [live, setLive] = useState(false);
  const liveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const router = useRouter();

  async function load() {
    try {
      setLoading(true);
      const res = await fetch("/api/rma", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as RMAItem[];
      const list = Array.isArray(data) ? data : [];
      setItems(list);

      // Initial mount: hydrate stable view without flicker
      if (viewItems.length === 0) {
        setViewItems(list);
        setFadeIn(true);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  // Smoothly swap new data into view to avoid flicker during polling
  useEffect(() => {
    if (!items.length) return;
    if (viewItems.length === 0) return; // first paint handled in load()

    setIsMerging(true);
    const next = items;
    const id = setTimeout(() => {
      setViewItems(next);
      // trigger fade transition
      setFadeIn(false);
      requestAnimationFrame(() => setFadeIn(true));
      setIsMerging(false);
    }, 120); // small delay keeps UI stable

    return () => clearTimeout(id);
  }, [items]);

  // Live auto-refresh: poll the API periodically when enabled
  useEffect(() => {
    if (live) {
      if (liveTimerRef.current) clearInterval(liveTimerRef.current);
      liveTimerRef.current = setInterval(() => {
        void load();
      }, 4000); // every 4s
    } else {
      if (liveTimerRef.current) {
        clearInterval(liveTimerRef.current);
        liveTimerRef.current = null;
      }
    }
    return () => {
      if (liveTimerRef.current) {
        clearInterval(liveTimerRef.current);
        liveTimerRef.current = null;
      }
    };
  }, [live]);

  async function addItem() {
    const s = serial.trim();
    if (!s) return alert("Enter a serial number first.");
    try {
      await fetch("/api/rma", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serial: s.toUpperCase(),
          status,
          notes: notes || undefined,
        }),
      });
      setSerial("");
      setNotes("");
      await load();
    } catch (e) {
      alert("Failed to add record.");
    }
  }

  function sendToTerminal(s: string) {
    router.push(`/mes/terminal?serial=${encodeURIComponent(s)}`);
  }

  function fmtTime(ts: number) {
    return new Date(ts).toLocaleString();
  }

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    return viewItems.filter((it) => {
      const byStatus = filterStatus === "All" ? true : it.status === filterStatus;
      const byQuery = q ? (it.serial.includes(q) || (it.notes ?? "").toUpperCase().includes(q)) : true;
      return byStatus && byQuery;
    });
  }, [viewItems, filterStatus, query]);

  const counters = useMemo(() => {
    const base = { Received: 0, "In Repair": 0, Fixed: 0, Scrapped: 0 } as Record<RMAStatus, number>;
    for (const it of viewItems) base[it.status]++;
    return base;
  }, [viewItems]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">RMA / MRO Management</h1>
        <p className="text-slate-600 dark:text-slate-400">
          Register returned units, track repair status, and send them to testing.
        </p>
      </div>

      {/* Input Form */}
      <div className="kpi-card space-y-4">
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Serial Number</label>
            <input
              value={serial}
              onChange={(e) => setSerial(e.target.value)}
              placeholder="SN12345"
              className="w-full rounded-xl border px-3 py-1.5 text-sm bg-white/80 dark:bg-slate-900/60 dark:border-slate-700 outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as RMAStatus)}
              className="w-full rounded-xl border px-3 py-1.5 text-sm bg-white/80 dark:bg-slate-900/60 dark:border-slate-700 outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
            >
              <option>Received</option>
              <option>In Repair</option>
              <option>Fixed</option>
              <option>Scrapped</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional remarks"
              className="w-full rounded-xl border px-3 py-1.5 text-sm bg-white/80 dark:bg-slate-900/60 dark:border-slate-700 outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
            />
          </div>
        </div>
        <button
          onClick={addItem}
          className="px-4 py-2 rounded-2xl border text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Add Record
        </button>
      </div>

      {/* Records Table */}
      <div className="kpi-card">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-3">
          <h2 className="text-lg font-medium">RMA / MRO Records</h2>
          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter */}
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="rounded-xl border px-3 py-1.5 text-sm bg-white/80 dark:bg-slate-900/60 dark:border-slate-700 outline-none"
            >
              <option value="All">All</option>
              <option value="Received">Received</option>
              <option value="In Repair">In Repair</option>
              <option value="Fixed">Fixed</option>
              <option value="Scrapped">Scrapped</option>
            </select>
            {/* Search */}
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search serial/notes"
              className="rounded-xl border px-3 py-1.5 text-sm bg-white/80 dark:bg-slate-900/60 dark:border-slate-700 outline-none"
            />
            {/* Live toggle */}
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
            <div className="flex items-center gap-2 ml-2 text-sm text-slate-500">
              <span>Total: {filtered.length}</span>
              <span className="hidden md:inline">|</span>
              <span className="flex items-center gap-1"><StatusBadge status="Received" /> <b className="text-slate-600 dark:text-slate-300">{counters["Received"]}</b></span>
              <span className="flex items-center gap-1"><StatusBadge status="In Repair" /> <b className="text-slate-600 dark:text-slate-300">{counters["In Repair"]}</b></span>
              <span className="flex items-center gap-1"><StatusBadge status="Fixed" /> <b className="text-slate-600 dark:text-slate-300">{counters["Fixed"]}</b></span>
              <span className="flex items-center gap-1"><StatusBadge status="Scrapped" /> <b className="text-slate-600 dark:text-slate-300">{counters["Scrapped"]}</b></span>
            </div>
          </div>
        </div>
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-6 animate-pulse bg-slate-200/70 dark:bg-slate-800/50 rounded" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-slate-500 dark:text-slate-400">No records yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2">Time</th>
                  <th className="py-2">Serial</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Notes</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, i) => (
                  <motion.tr
                    key={i}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: fadeIn ? 1 : 0, y: fadeIn ? 0 : 4 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="border-t dark:border-slate-800"
                  >
                    <td className="py-2">{fmtTime(r.ts)}</td>
                    <td className="py-2 font-medium">{r.serial}</td>
                    <td className="py-2"><StatusBadge status={r.status} /></td>
                    <td className="py-2">{r.notes || "—"}</td>
                    <td className="py-2">
                      <button
                        onClick={() => sendToTerminal(r.serial)}
                        className="px-2 py-1 text-xs rounded-xl border hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Send to Terminal
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}