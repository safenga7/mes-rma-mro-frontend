"use client";
import { Toast } from "@/components/Toast";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { getWorkInstructions, postTestResult } from "@/lib/api";
import { useSearchParams } from "next/navigation";
import { saveResult, pushRecentSerial, getRecentSerials } from "@/lib/store";

// Lightweight Skeleton component (no external deps)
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

type Result = "pass" | "fail" | null;
type MachineState = "ready" | "testing" | "busy" | "hold";

/** ✅ Serial validator: letters/numbers/dash, length 3..20 */
const SERIAL_REGEX = /^[A-Za-z0-9-]{3,20}$/;
function isValidSerial(sn: string) {
  return SERIAL_REGEX.test(sn.trim());
}

export default function MESTerminalPage() {
  const [serial, setSerial] = useState("");
  const [status, setStatus] = useState<Result>(null);
  const [open, setOpen] = useState(false);
  const [timer, setTimer] = useState(0);
  const [instructions, setInstructions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  // Derived validity for current serial
  const serialValid = useMemo(() => isValidSerial(serial), [serial]);

  // Error state + last action + pending save + input ref
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<"load" | "save" | "readings" | null>(null);
  const [pendingSave, setPendingSave] = useState<"PASS" | "FAIL" | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Recent Serials (from local persistence)
  const [recentSerials, setRecentSerials] = useState<string[]>([]);

  // Prefill serial from URL query (?serial=SNxxx) when navigated from the dashboard
  const searchParams = useSearchParams();
  const prefillDoneRef = useRef(false);
  const autoStartRef = useRef(false);

  // Machine state + progress
  const [machine, setMachine] = useState<MachineState>("ready");

  const [lastResult, setLastResult] = useState<null | { result: string; ts: number }>(null);
  // Live machine readings (polled from demo API while testing)
  const [machineReadings, setMachineReadings] = useState<null | { voltage: number; temperature: number; pressure: number; optical: string; ts: number }>(null);
  const [readingsError, setReadingsError] = useState(false);

  // ⚠️ قراءات: عدّاد فشل متتالي + وقت بداية التست (grace/threshold)
  const [readFailCount, setReadFailCount] = useState(0);
  const testStartAtRef = useRef<number | null>(null);
  const lastSuccessAtRef = useRef<number | null>(null);

  const fetchLastResult = useCallback(async (sn: string) => {
    try {
      const res = await fetch(`/api/test-results?serial=${encodeURIComponent(sn)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const latest = data[data.length - 1];
        setLastResult({ result: latest.result, ts: latest.ts });
      }
    } catch (err) {
      console.error("Failed to fetch last result:", err);
    }
  }, []);

  const [progress, setProgress] = useState(0);
  const progressPct = useMemo(() => `${progress}%`, [progress]);

  // Hydrate recent serials on mount
  useEffect(() => {
    try {
      setRecentSerials(getRecentSerials(8));
    } catch {}
  }, []);

  // Prefill from query (robust: also read window.location once on mount)
  useEffect(() => {
    if (prefillDoneRef.current) return;
    const fromHook = searchParams.get("serial");
    const fromWindow =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("serial")
        : null;
    const q = fromHook || fromWindow;
    if (q) {
      setSerial(q);
      void fetchLastResult(q);
      prefillDoneRef.current = true;
      autoStartRef.current = true; // mark to auto-start after instructions arrive
      if (inputRef.current) inputRef.current.focus();
      // trigger auto-load once after setting the serial
      setTimeout(() => {
        if (!instructions.length) void loadInstructions();
      }, 0);
    }
  }, []);

  // Auto-start the demo once instructions are loaded from a prefilled serial
  useEffect(() => {
    if (!autoStartRef.current) return;
    // if there's already a last recorded result, do not auto-start
    if (instructions.length > 0 && machine === "ready") {
      if (lastResult) {
        autoStartRef.current = false;
        return; // skip auto-start if result exists
      }
      autoStartRef.current = false; // ensure it runs once
      startTest();
    }
  }, [instructions, machine, lastResult]);

  // Timer while testing
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | null = null;
    if (serial && machine === "testing") {
      id = setInterval(() => setTimer((t) => t + 1), 1000);
    } else {
      if (id) clearInterval(id);
    }
    return () => { if (id) clearInterval(id); };
  }, [machine, serial]);

  // Poll machine readings while testing (demo)
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | null = null;

    async function poll() {
      if (!serial) return;
      try {
        const res = await fetch(`/api/machine/readings?serial=${encodeURIComponent(serial)}`, { cache: "no-store" });
        // some responses (e.g., 304) might not have a body — don't attempt to parse JSON then
        if (res.status === 304 || res.status === 204) {
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        const d = await res.json();
        setMachineReadings(d);

        // ✅ نجاح: صفّر عداد الفشل وسجّل آخر وقت نجاح
        lastSuccessAtRef.current = Date.now();
        setReadFailCount(0);
        if (readingsError) {
          setReadingsError(false);
          setErrorMsg(null);
          setLastAction(null);
        }
      } catch (e) {
        // ❌ فشل: لا تُظهر بانر فورًا — استنى grace + 5 مرات متتالية و2s بدون نجاح
        setReadFailCount((n) => {
          const next = n + 1;
          const startedAt = testStartAtRef.current ?? Date.now();
          const lastOkAt = lastSuccessAtRef.current ?? startedAt;
          // Grace: لازم يعدّي على الأقل 2s بدون أي success + 5 فشل متتالي
          const noSuccessForMs = Date.now() - lastOkAt;
          const gracePassed = noSuccessForMs > 2000;
          if (gracePassed && next >= 5) {
            if (id) clearInterval(id);
            setReadingsError(true);
            setErrorMsg("Live machine readings interrupted.");
            setLastAction("readings");
          }
          return next;
        });
      }
    }

    if (machine === "testing" && !readingsError) {
      poll();
      id = setInterval(poll, 500);
    } else if (machine !== "testing") {
      setMachineReadings(null);
      setReadingsError(false);
      setErrorMsg(null);
      setLastAction(null);
      setReadFailCount(0);
      testStartAtRef.current = null;
    }

    return () => { if (id) clearInterval(id); };
  }, [machine, serial, readingsError, readFailCount]);

  // Return focus to Serial input after modal closes
  useEffect(() => {
    if (!open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  // Clear reading errors when serial changes (avoid stale banner on new unit)
  useEffect(() => {
    setReadingsError(false);
    if (lastAction === "readings") {
      setLastAction(null);
      setErrorMsg(null);
    }
  }, [serial]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        if (!instructions.length) loadInstructions();
        else startTest();
      }
      if (e.key === "Escape" && machine !== "testing") {
        submit("fail");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function loadInstructions(sn?: string) {
    const qFromUrl =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("serial")
        : null;
    const incoming = (sn ?? serial ?? qFromUrl ?? "").trim();

    if (!incoming) {
      return alert("Scan or enter a serial number first.");
    }

    // ensure state is in sync if it was empty
    if (!serial) setSerial(incoming);
    void fetchLastResult(incoming);
    try {
      setLoading(true);
      setLastAction("load");
      const data = await getWorkInstructions(incoming);
      setInstructions([...data]);
      setErrorMsg(null);
    } catch (e) {
      setErrorMsg("Network error while loading instructions.");
    } finally {
      setLoading(false);
    }
  }

  // Demo: start test, animate progress, then manual PASS/FAIL
  function startTest() {
    if (!serial) {
      const q =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("serial")
          : null;
      if (q) {
        setSerial(q);
      } else {
        return alert("Scan or enter a serial number first.");
      }
    }
    const sn = serial.trim();
    if (!instructions.length) return loadInstructions();

    // ✅ تحقق فورًا من تنسيق السيريال
    if (!isValidSerial(sn)) {
      setErrorMsg("Invalid serial format. Use letters/numbers and optional dashes (3–20 chars).");
      setLastAction("load");
      return;
    }

    setStatus(null);
    setProgress(0);
    setTimer(0);
    setMachine("testing");
    // clear any stale reading error/banner when a new test starts
    setReadingsError(false);
    setErrorMsg(null);
    setLastAction(null);
    // ابدأ فترة الـgrace وصفّر العدّاد
    setReadFailCount(0);
    testStartAtRef.current = Date.now();
    lastSuccessAtRef.current = null;

    const durationMs = 3000; // 3 seconds demo
    const tickMs = 50;
    let elapsed = 0;
    const id = setInterval(() => {
      elapsed += tickMs;
      setProgress((p) => Math.min(100, Math.max(p, Math.round((elapsed / durationMs) * 100))));
      if (elapsed >= durationMs) {
        clearInterval(id);
        // After test: ready for manual Pass/Fail
        setMachine("ready");
        setStatus(null);
        setToastMsg("Test completed. Please record the result manually (PASS / FAIL).");
        setToastOpen(true);
        void fetchFinalReadingOnceReady();
      }
    }, tickMs);
  }

  // fetch a final reading once a test finishes (helpful to show last state)
  async function fetchFinalReadingOnceReady() {
    if (!serial) return;
    try {
      const res = await fetch(`/api/machine/readings?serial=${encodeURIComponent(serial)}`, { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      setMachineReadings(d);
    } catch (e) {
      // ignore
    }
  }

  // single-shot poll to (re)fetch machine readings (used by Retry)
  async function pollReadingsOnce() {
    if (!serial) return;
    try {
      const res = await fetch(`/api/machine/readings?serial=${encodeURIComponent(serial)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const d = await res.json();
      setMachineReadings(d);
      lastSuccessAtRef.current = Date.now();
      setReadingsError(false);
      setErrorMsg(null);
      setLastAction(null);
      // صفّر العدّاد ولو مفيش وقت بداية سجّله
      setReadFailCount(0);
      if (!testStartAtRef.current) testStartAtRef.current = Date.now();
      // ensure polling loop restarts if we are mid-test
      if (machine === "testing") {
        setTimeout(() => setReadingsError(false), 0);
      }
    } catch (e) {
      setReadingsError(true);
      setErrorMsg("Live machine readings interrupted.");
      setLastAction("readings");
    }
  }

  async function submit(result: Result) {
    if (!serial) return alert("Scan or enter a serial number first.");
    setStatus(result);
    setOpen(true);
    // Persist result via local API (PASS/FAIL)
    const r = result === "pass" ? "PASS" : "FAIL";
    setLastAction("save");
    setPendingSave(r);
    try {
      await postTestResult(serial.trim(), r);
      setToastMsg(`Saved ${serial.trim()} as ${r}`);
      setToastOpen(true);
      setErrorMsg(null);
      // Persist locally (for offline / quick reloads)
      pushRecentSerial(serial.trim());
      saveResult({
        serial: serial.trim().toUpperCase(),
        result: r as "PASS" | "FAIL",
        ts: Date.now(),
      });
      setRecentSerials(getRecentSerials(8));
      // Also reflect result into RMA/MRO store (demo upsert)
      try {
        const rmaStatus = r === "FAIL" ? "In Repair" : "Fixed";
        await fetch("/api/rma", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            serial: serial.trim().toUpperCase(),
            status: rmaStatus,
            notes: "Auto-updated from MES Terminal",
          }),
        });
      } catch {
        // ignore demo linkage errors
      }
    } catch (e) {
      setErrorMsg("Failed to save result. Please try again.");
    }
    // If failed, set HOLD (demo)
    setMachine(result === "fail" ? "hold" : "ready");
  }

  async function onRetry() {
    if (lastAction === "load") {
      await loadInstructions();
    } else if (lastAction === "save" && pendingSave) {
      try {
        await postTestResult(serial.trim(), pendingSave);
        setToastMsg(`Saved ${serial.trim()} as ${pendingSave}`);
        setToastOpen(true);
        setErrorMsg(null);
      } catch (e) {
        setErrorMsg("Save is still failing. Please try again later.");
      }
    } else if (lastAction === "readings") {
      await pollReadingsOnce();
      setReadingsError(false);
      setToastMsg("Readings resumed");
      setToastOpen(true);
    }
  }

  function reset() {
    setSerial("");
    setStatus(null);
    setTimer(0);
    setInstructions([]);
    setOpen(false);
    setProgress(0);
    setMachine("ready");
  }

  const statusColor =
    status === "pass"
      ? "bg-green-100 border-green-400 text-green-800"
      : status === "fail"
      ? "bg-red-100 border-red-400 text-red-800"
      : "bg-slate-100 border-slate-300 text-slate-600";

  const machineBadge =
    machine === "ready"
      ? "bg-emerald-100 text-emerald-700 border-emerald-300"
      : machine === "testing"
      ? "bg-blue-100 text-blue-700 border-blue-300"
      : machine === "busy"
      ? "bg-slate-100 text-slate-700 border-slate-300"
      : "bg-yellow-100 text-yellow-800 border-yellow-400";

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">MES Terminal</h1>

      {/* Error banner with Retry */}
      {(errorMsg && ((lastAction === "readings" && machine === "testing") || lastAction !== "readings")) && (
        <div role="alert" className="rounded-2xl border border-yellow-300 bg-yellow-50 text-yellow-800 p-3 flex items-center justify-between">
          <span>
            {errorMsg}
            {lastAction === "readings"
              ? " (machine readings)"
              : lastAction === "load"
              ? " (loading instructions)"
              : lastAction === "save"
              ? " (saving result)"
              : ""}
          </span>
          <div className="flex gap-2">
            <button onClick={onRetry} className="px-3 py-1.5 rounded-2xl border hover:bg-yellow-100">Retry</button>
            <button
              onClick={() => {
                setErrorMsg(null);
                if (lastAction === "readings") {
                  setReadingsError(false);
                  setLastAction(null);
                }
              }}
              className="px-3 py-1.5 rounded-2xl border hover:bg-yellow-100"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Machine status header */}
      <div className={`border rounded-2xl p-3 flex items-center justify-between ${machineBadge}`}>
        <div className="font-medium">Machine:</div>
        <div className="uppercase font-bold">{machine}</div>
      </div>

      {lastResult && (
        <div className={`border rounded-2xl p-3 ${lastResult.result === "PASS" ? "border-green-400 bg-green-50 text-green-700" : "border-red-400 bg-red-50 text-red-700"}`}>
          <div className="flex items-center justify-between">
            <span className="font-medium">Last Recorded Result:</span>
            <span className="font-bold uppercase">{lastResult.result}</span>
          </div>
          <div className="text-xs opacity-80 mt-1">Recorded at {new Date(lastResult.ts).toLocaleString()}</div>
        </div>
      )}

      {/* Unit status */}
      <div className={`border-2 rounded-2xl p-4 ${statusColor}`}>
        <div className="flex items-center justify-between">
          <span className="text-lg font-medium">Status:</span>
          <span className="text-lg font-bold uppercase">{status || "ready"}</span>
        </div>
        {serial && (
          <div className="text-sm mt-1 opacity-80">
            Serial: <b>{serial.trim()}</b> — Time: {timer}s
          </div>
        )}
      </div>

      {/* Serial input + load/test buttons */}
      <div className="space-y-3">
        <label className="block text-sm text-slate-600">Scan / Enter Serial</label>
        <Input
          ref={inputRef}
          placeholder="e.g., SN100"
          value={serial}
          onChange={(e) => setSerial(e.target.value)}
          aria-label="Serial Number"
          className="w-full rounded-xl border px-3 py-1.5 text-sm bg-white/90 text-slate-900 dark:bg-slate-900/40 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-600 outline-none transition"
        />
        {serial && !serialValid && (
          <div className="text-xs text-amber-700 mt-1">
            Use letters/numbers and optional dashes (3–20 chars).
          </div>
        )}
      {recentSerials.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs text-slate-500">Recent:</span>
          {recentSerials.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setSerial(s);
                if (inputRef.current) inputRef.current.focus();
                // immediately load using the selected serial to avoid setState race
                void loadInstructions(s);
              }}
              className="px-2 py-0.5 text-xs rounded-full border bg-white/70 dark:bg-slate-900/40 hover:bg-slate-50 dark:hover:bg-slate-800"
              title={`Use ${s}`}
            >
              {s}
            </button>
          ))}
        </div>
      )}
        <div className="flex gap-3">
          <Button data-testid="load-instructions" onClick={() => void loadInstructions()} disabled={!serialValid || loading}>
            {loading ? "Loading…" : "Load Instructions"}
          </Button>
          <Button
            data-testid="start-test"
            variant="secondary"
            onClick={startTest}
            disabled={!serialValid || !instructions.length || machine === "testing"}
          >
            Start Test (Demo)
          </Button>
        </div>
      </div>

      {/* Progress Bar */}
      {machine === "testing" && (
        <div className="kpi-card">
          <div className="text-sm text-slate-600 mb-2">Testing…</div>
          <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-slate-900 transition-[width]"
              style={{ width: progressPct }}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              role="progressbar"
            />
          </div>
          {readingsError && (
            <div className="mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-2 py-1">
              Live readings paused due to a network error. Press <b>Retry</b> to resume.
            </div>
          )}
          {/* Machine Readings (demo) */}
          {!machineReadings && !readingsError && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          )}
          {machineReadings && (
            <div data-ready="true" className="mt-3 grid grid-cols-2 gap-2 transition-opacity duration-200 ease-out">
              <div className={`rounded-xl border px-3 py-2 text-sm ${machineReadings.voltage < 4.9 || machineReadings.voltage > 5.1 ? "bg-red-50 text-red-700 border-red-200" : ""}`}>
                <div className="text-xs text-slate-500">Voltage</div>
                <div className="font-mono font-semibold">{machineReadings.voltage} V</div>
              </div>
              <div className={`rounded-xl border px-3 py-2 text-sm ${machineReadings.temperature > 43 ? "bg-red-50 text-red-700 border-red-200" : ""}`}>
                <div className="text-xs text-slate-500">Temperature</div>
                <div className="font-mono font-semibold">{machineReadings.temperature} °C</div>
              </div>
              <div className={`rounded-xl border px-3 py-2 text-sm ${machineReadings.pressure < 0.98 || machineReadings.pressure > 1.08 ? "bg-red-50 text-red-700 border-red-200" : ""}`}>
                <div className="text-xs text-slate-500">Pressure</div>
                <div className="font-mono font-semibold">{machineReadings.pressure} bar</div>
              </div>
              <div className={`rounded-xl border px-3 py-2 text-sm ${machineReadings.optical === "FAIL" ? "bg-red-50 text-red-700 border-red-200" : "bg-green-50 text-green-700 border-green-200"}`}>
                <div className="text-xs text-slate-500">Optical</div>
                <div className="font-mono font-semibold">{machineReadings.optical}</div>
              </div>
            </div>
          )}
          <div className="text-xs text-slate-500 mt-2">{progress}%</div>
        </div>
      )}

      {/* Instructions */}
      <div className="kpi-card">
        <h2 className="text-lg font-medium mb-3">Digital Work Instruction</h2>
        {loading && (
          <div className="space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        )}
        {!loading && !instructions.length && <p className="text-slate-500">No instructions loaded yet.</p>}
        {!loading && instructions.length > 0 && (
          <ol data-ready="true" className="list-decimal pl-5 space-y-2 transition-opacity duration-200 ease-out">
            {instructions.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        )}
      </div>

      {/* Manual PASS/FAIL buttons */}
      <div className="flex gap-3">
        <Button onClick={() => submit("pass")} disabled={!serial || machine === "testing"}>✅ Pass</Button>
        <Button variant="secondary" onClick={() => submit("fail")} disabled={!serial || machine === "testing"}>❌ Fail</Button>
      </div>

      {/* Result modal */}
      <Modal open={open} onClose={() => setOpen(false)} title="Result Recorded">
        <div className="space-y-2">
          <div><b>Serial:</b> {serial || "—"}</div>
          <div>
            <b>Result:</b>{" "}
            <span className={status === "pass" ? "text-green-600" : status === "fail" ? "text-red-600" : ""}>
              {status?.toUpperCase()}
            </span>
          </div>
          <p className="text-sm text-slate-600">Saved to /api/test-results for the dashboard.</p>
        </div>
        <div className="mt-4 flex justify-end gap-3">
          <Button onClick={reset}>New Serial</Button>
        </div>
      </Modal>
      <Toast open={toastOpen} message={toastMsg} onClose={() => setToastOpen(false)} />
    </div>
  );
}