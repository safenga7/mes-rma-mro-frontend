 "use client";

import { useEffect, useMemo, useState } from "react";

type TaskStatus = "QUEUE" | "RUNNING" | "PAUSED" | "DONE";

type Task = {
  id: string;
  orderId: string;
  step: string;
  station: string;
  assignee: string;
  priority: "Low" | "Medium" | "High";
  status: TaskStatus;
  etaMinutes: number;
};

const fallbackTasks: Task[] = [
  {
    id: "T-1001",
    orderId: "ORD-001",
    step: "Soldering",
    station: "ST-01",
    assignee: "Worker A",
    priority: "High",
    status: "QUEUE",
    etaMinutes: 15,
  },
  {
    id: "T-1002",
    orderId: "ORD-001",
    step: "Functional Test",
    station: "ST-02",
    assignee: "Worker B",
    priority: "Medium",
    status: "RUNNING",
    etaMinutes: 8,
  },
  {
    id: "T-1003",
    orderId: "ORD-002",
    step: "Visual Inspection",
    station: "ST-03",
    assignee: "Worker C",
    priority: "Low",
    status: "PAUSED",
    etaMinutes: 20,
  },
  {
    id: "T-1004",
    orderId: "ORD-003",
    step: "Packing",
    station: "ST-04",
    assignee: "Worker D",
    priority: "High",
    status: "DONE",
    etaMinutes: 0,
  },
];

const statusColumns: { key: TaskStatus; title: string; hint: string }[] = [
  { key: "QUEUE", title: "Queue", hint: "Waiting" },
  { key: "RUNNING", title: "Running", hint: "In progress" },
  { key: "PAUSED", title: "Paused", hint: "On hold" },
  { key: "DONE", title: "Done", hint: "Completed" },
];

export default function BoardPage() {
  const [tasks, setTasks] = useState<Task[]>(fallbackTasks);
  const [filterAssignee, setFilterAssignee] = useState("");
  const [filterOrder, setFilterOrder] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const data = await listTasks();
        if (!active) return;
        if (Array.isArray(data) && data.length > 0) {
          setTasks(data as Task[]);
        }
      } catch (e) {
        if (!active) return;
        setError("Failed to load tasks from server, using fallback data.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const byAssignee = filterAssignee
        ? t.assignee.toLowerCase().includes(filterAssignee.toLowerCase())
        : true;
      const byOrder = filterOrder
        ? t.orderId.toLowerCase().includes(filterOrder.toLowerCase())
        : true;
      return byAssignee && byOrder;
    });
  }, [tasks, filterAssignee, filterOrder]);

  async function updateTaskStatus(id: string, status: TaskStatus) {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    try {
      if (status === "RUNNING") {
        await startTask(id);
      } else if (status === "PAUSED") {
        await pauseTask(id);
      } else if (status === "DONE") {
        await finishTask(id);
      } else {
        return;
      }
    } catch (e) {
      setError("Task status was not updated, reloading tasks.");
      try {
        const data = await listTasks();
        if (Array.isArray(data) && data.length > 0) {
          setTasks(data as Task[]);
        }
      } catch {}
    }
  }

  function statusBadgeColor(status: TaskStatus) {
    if (status === "QUEUE") return "bg-slate-100 text-slate-700 border-slate-200";
    if (status === "RUNNING")
      return "bg-emerald-100 text-emerald-700 border-emerald-300";
    if (status === "PAUSED")
      return "bg-amber-100 text-amber-700 border-amber-300";
    return "bg-sky-100 text-sky-700 border-sky-300";
  }

  function priorityBadgeColor(priority: Task["priority"]) {
    if (priority === "High")
      return "bg-red-100 text-red-700 border-red-300";
    if (priority === "Medium")
      return "bg-amber-100 text-amber-700 border-amber-300";
    return "bg-slate-100 text-slate-600 border-slate-200";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Task Board</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Load balancing between lines and operators across production stages.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            value={filterOrder}
            onChange={(e) => setFilterOrder(e.target.value)}
            placeholder="Filter by Order ID"
            className="rounded-2xl border px-3 py-1.5 text-sm bg-white/80 dark:bg-slate-900/60 dark:border-slate-700 outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
          />
          <input
            value={filterAssignee}
            onChange={(e) => setFilterAssignee(e.target.value)}
            placeholder="Filter by Assignee"
            className="rounded-2xl border px-3 py-1.5 text-sm bg-white/80 dark:bg-slate-900/60 dark:border-slate-700 outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 text-amber-800 px-3 py-2 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {statusColumns.map((col) => {
          const colTasks = filteredTasks.filter((t) => t.status === col.key);
          return (
            <div
              key={col.key}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/40 flex flex-col max-h-[75vh]"
            >
              <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">{col.title}</div>
                  <div className="text-xs text-slate-500">{col.hint}</div>
                </div>
                <div className="text-xs px-2 py-0.5 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                  {colTasks.length}
                </div>
              </div>
              <div className="p-2 space-y-2 overflow-y-auto">
                {loading && colTasks.length === 0 && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 px-2 py-3 text-center">
                    Loading tasks...
                  </div>
                )}
                {!loading && colTasks.length === 0 && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 px-2 py-3 text-center">
                    No tasks in this column.
                  </div>
                )}
                {colTasks.map((task) => (
                  <div
                    key={task.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/70 px-3 py-2 text-xs space-y-2 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900 dark:text-slate-50">
                        {task.step}
                      </div>
                      <div
                        className={
                          "inline-flex items-center rounded-full px-2 py-0.5 border text-[10px] font-medium " +
                          priorityBadgeColor(task.priority)
                        }
                      >
                        {task.priority}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        Order: <span className="font-medium">{task.orderId}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        Station: <span className="font-medium">{task.station}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        Assignee:{" "}
                        <span className="font-medium">{task.assignee}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        ETA:{" "}
                        <span className="font-medium">
                          {task.etaMinutes > 0 ? `${task.etaMinutes} min` : "—"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={
                          "inline-flex items-center rounded-full px-2 py-0.5 border text-[10px] font-semibold uppercase " +
                          statusBadgeColor(task.status)
                        }
                      >
                        {task.status}
                      </div>
                      <div className="flex gap-1">
                        {task.status === "QUEUE" && (
                          <button
                            onClick={() => updateTaskStatus(task.id, "RUNNING")}
                            className="px-2 py-0.5 rounded-xl border text-[11px] hover:bg-emerald-50 dark:hover:bg-emerald-900/30"
                          >
                            Start
                          </button>
                        )}
                        {task.status === "RUNNING" && (
                          <>
                            <button
                              onClick={() => updateTaskStatus(task.id, "PAUSED")}
                              className="px-2 py-0.5 rounded-xl border text-[11px] hover:bg-amber-50 dark:hover:bg-amber-900/30"
                            >
                              Pause
                            </button>
                            <button
                              onClick={() => updateTaskStatus(task.id, "DONE")}
                              className="px-2 py-0.5 rounded-xl border text-[11px] hover:bg-sky-50 dark:hover:bg-sky-900/30"
                            >
                              Finish
                            </button>
                          </>
                        )}
                        {task.status === "PAUSED" && (
                          <>
                            <button
                              onClick={() => updateTaskStatus(task.id, "RUNNING")}
                              className="px-2 py-0.5 rounded-xl border text-[11px] hover:bg-emerald-50 dark:hover:bg-emerald-900/30"
                            >
                              Resume
                            </button>
                            <button
                              onClick={() => updateTaskStatus(task.id, "QUEUE")}
                              className="px-2 py-0.5 rounded-xl border text-[11px] hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              Back to Queue
                            </button>
                          </>
                        )}
                        {task.status === "DONE" && (
                          <button
                            onClick={() => updateTaskStatus(task.id, "QUEUE")}
                            className="px-2 py-0.5 rounded-xl border text-[11px] hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

async function listTasks(): Promise<Task[]> {
  await new Promise((r) => setTimeout(r, 200));
  return fallbackTasks;
}

async function startTask(id: string) {
  await new Promise((r) => setTimeout(r, 100));
  return;
}

async function pauseTask(id: string) {
  await new Promise((r) => setTimeout(r, 100));
  return;
}

async function finishTask(id: string) {
  await new Promise((r) => setTimeout(r, 100));
  return;
}