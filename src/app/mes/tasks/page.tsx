"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Order, Task } from "@/lib/types";

export default function TaskBoardPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const [o, t] = await Promise.all([
      fetch("/api/orders", { cache: "no-store" }).then(r=>r.json()),
      fetch("/api/tasks", { cache: "no-store" }).then(r=>r.json()),
    ]);
    setOrders(o.orders || []);
    setTasks(t.tasks || []);
    setLoading(false);
  }
  useEffect(()=>{ load(); const id=setInterval(load,3000); return ()=>clearInterval(id); },[]);

  const cols: { key: Task["status"]; title: string }[] = [
    { key:"QUEUE", title:"Queue" },
    { key:"RUNNING", title:"Running" },
    { key:"PAUSED", title:"Paused" },
    { key:"DONE", title:"Done" },
    { key:"FAILED", title:"Failed" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Task Board</h1>
        <div className="flex gap-2">
          <Link href="/mes/terminal" className="underline">Open MES Terminal</Link>
          <button onClick={load} className="px-3 py-1.5 rounded-2xl border text-sm">Refresh</button>
        </div>
      </div>

      <div className="text-slate-500 text-sm">Orders: {orders.length} • Tasks: {tasks.length}</div>

      <div className="grid md:grid-cols-5 gap-3">
        {cols.map(c=>(
          <div key={c.key} className="rounded-xl border p-3 bg-white/70 dark:bg-slate-900/60">
            <div className="font-medium mb-2">{c.title}</div>
            {loading ? <div className="animate-pulse h-6 rounded bg-slate-200/70 dark:bg-slate-800/50" /> :
              tasks.filter(t=>t.status===c.key).map(t=>{
                const o = orders.find(o=>o.id===t.orderId);
                return (
                  <div key={t.id} className="mb-2 rounded border p-2 text-sm">
                    <div className="font-medium">{o?.serial} • {t.step}</div>
                    <div className="text-slate-500 text-xs">{t.station || "—"} • {t.status}</div>
                    <div className="flex gap-1 mt-2">
                      {t.status==="QUEUE" && (
                        <button className="px-2 py-1 border rounded" onClick={async ()=>{
                          await fetch("/api/tasks", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ action:"start", taskId: t.id })});
                          load();
                        }}>Start</button>
                      )}
                      {t.status==="RUNNING" && (
                        <>
                          <button className="px-2 py-1 border rounded" onClick={async ()=>{
                            await fetch("/api/tasks", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ action:"finish", taskId: t.id, result:"PASS" })});
                            load();
                          }}>Finish PASS</button>
                          <button className="px-2 py-1 border rounded" onClick={async ()=>{
                            await fetch("/api/tasks", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ action:"finish", taskId: t.id, result:"FAIL" })});
                            load();
                          }}>Finish FAIL</button>
                        </>
                      )}
                      <Link href={`/mes/terminal?serial=${encodeURIComponent(o?.serial || "")}`} className="px-2 py-1 border rounded">Open</Link>
                    </div>
                  </div>
                );
              })
            }
          </div>
        ))}
      </div>
    </div>
  );
}