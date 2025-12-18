import { nanoid } from "nanoid";
import type { Order, Task } from "./types";

/**
 * In-memory demo store for Orders & Tasks.
 * NOTE: This is a mock DB used by API routes. It keeps everything in RAM.
 * If you restart the dev server, data resets.
 */

// ---------- Seed data (demo) ----------
let orders: Order[] = [
  {
    id: nanoid(),
    serial: "SN700-1001",
    model: "Board-A",
    createdAt: Date.now() - 600_000,
    status: "IN_PROGRESS",
  },
  {
    id: nanoid(),
    serial: "SN900-2002",
    model: "Board-B",
    createdAt: Date.now() - 300_000,
    status: "TESTING",
  },
];

let tasks: Task[] = [
  {
    id: nanoid(),
    orderId: orders[0].id,
    step: "ASSEMBLY",
    status: "DONE",
    createdAt: Date.now() - 480_000,
    finishedAt: Date.now() - 420_000,
  } as Task,
  {
    id: nanoid(),
    orderId: orders[0].id,
    step: "TEST",
    status: "RUNNING",
    createdAt: Date.now() - 200_000,
    startedAt: Date.now() - 180_000,
    station: "MES-01",
  } as Task,
  {
    id: nanoid(),
    orderId: orders[1].id,
    step: "TEST",
    status: "RUNNING",
    createdAt: Date.now() - 220_000,
    startedAt: Date.now() - 200_000,
    station: "MES-02",
  } as Task,
];

// ---------- Helpers ----------
function now() {
  return Date.now();
}

function getOrderIndex(id: string) {
  return orders.findIndex((o) => o.id === id);
}

function getTaskIndex(id: string) {
  return tasks.findIndex((t) => t.id === id);
}

/**
 * Compute an order status from its tasks.
 * Simple heuristic for demo:
 * - any FAILED => HOLD
 * - any RUNNING/PAUSED => TESTING if there's a TEST step running, else IN_PROGRESS
 * - all DONE (and at least one task) => DONE
 * - otherwise => IN_PROGRESS
 */
function recomputeOrderStatus(orderId: string): Order["status"] {
  const tsks = tasks.filter((t) => t.orderId === orderId);
  if (tsks.length === 0) return "IN_PROGRESS" as Order["status"];

  if (tsks.some((t) => t.status === "FAILED")) return "HOLD" as Order["status"];

  if (tsks.some((t) => t.status === "RUNNING" || t.status === "PAUSED")) {
    const hasTestRunning = tsks.some((t) => t.step === "TEST" && (t.status === "RUNNING" || t.status === "PAUSED"));
    return (hasTestRunning ? "TESTING" : "IN_PROGRESS") as Order["status"];
  }

  if (tsks.every((t) => t.status === "DONE")) return "DONE" as Order["status"];

  return "IN_PROGRESS" as Order["status"];
}

function touchOrderStatus(orderId: string) {
  const idx = getOrderIndex(orderId);
  if (idx === -1) return null;
  const s = recomputeOrderStatus(orderId);
  orders[idx] = { ...orders[idx], status: s };
  return orders[idx];
}

// ---------- Public API (used by /api routes) ----------
export const db = {
  // ---- Orders ----
  listOrders: () => orders.slice(),
  getOrder: (orderId: string) => orders.find((o) => o.id === orderId) || null,
  getOrderBySerial: (serial: string) =>
    orders.find((o) => o.serial.toUpperCase() === serial.toUpperCase()) || null,

  createOrder: (params: { serial: string; model?: string }) => {
    const existing = db.getOrderBySerial(params.serial);
    if (existing) return existing;

    const order: Order = {
      id: nanoid(),
      serial: params.serial.trim().toUpperCase(),
      model: params.model ?? "Unknown",
      createdAt: now(),
      status: "IN_PROGRESS",
    };
    orders.unshift(order);
    return order;
  },

  deleteOrder: (orderId: string) => {
    const before = orders.length;
    orders = orders.filter((o) => o.id !== orderId);
    tasks = tasks.filter((t) => t.orderId !== orderId);
    return orders.length !== before;
  },

  // ---- Tasks ----
  listTasks: (orderId?: string) =>
    orderId ? tasks.filter((t) => t.orderId === orderId) : tasks.slice(),

  getTask: (taskId: string) => tasks.find((t) => t.id === taskId) || null,

  createTask: (orderId: string, step: Task["step"], station?: string) => {
    const order = db.getOrder(orderId);
    if (!order) return null;
    const task = {
      id: nanoid(),
      orderId,
      step,
      status: "QUEUED" as Task["status"],
      createdAt: now(),
      station,
    } as Task;
    tasks.push(task);
    touchOrderStatus(orderId);
    return task;
  },

  /**
   * Upsert multiple tasks for an order.
   * - Replaces tasks with the same step (keeps latest one).
   * - Useful when a planning screen pushes an updated route/queue.
   */
  upsertTasks: (orderId: string, next: Array<Pick<Task, "step" | "status" | "station">>) => {
    // Remove existing tasks for steps that are being redefined and not yet started
    const incomingSteps = new Set(next.map((n) => n.step));
    tasks = tasks.filter(
      (t) => t.orderId !== orderId || !incomingSteps.has(t.step) || !!t.startedAt
    );

    // Insert/append new ones
    for (const n of next) {
      const t = {
        id: nanoid(),
        orderId,
        step: n.step,
        status: (n.status ?? "QUEUED") as Task["status"],
        station: n.station,
        createdAt: now(),
      } as Task;
      tasks.push(t);
    }
    touchOrderStatus(orderId);
    return db.listTasks(orderId);
  },

  setTaskStation: (taskId: string, station?: string) => {
    const idx = getTaskIndex(taskId);
    if (idx === -1) return null;
    tasks[idx] = { ...tasks[idx], station } as Task;
    return tasks[idx];
  },

  startTask: (taskId: string) => {
    const idx = getTaskIndex(taskId);
    if (idx === -1) return null;
    const t = tasks[idx];
    if (t.status === ("QUEUED" as Task["status"]) || t.status === ("PAUSED" as Task["status"])) {
      tasks[idx] = { ...t, status: "RUNNING", startedAt: tasks[idx].startedAt ?? now() } as Task;
      touchOrderStatus(t.orderId);
    }
    return tasks[idx];
  },

  pauseTask: (taskId: string) => {
    const idx = getTaskIndex(taskId);
    if (idx === -1) return null;
    const t = tasks[idx];
    if (t.status === "RUNNING") {
      tasks[idx] = { ...t, status: "PAUSED" } as Task;
      touchOrderStatus(t.orderId);
    }
    return tasks[idx];
  },

  finishTask: (taskId: string, result?: "PASS" | "FAIL") => {
    const idx = getTaskIndex(taskId);
    if (idx === -1) return null;
    const t = tasks[idx];
    if (t.status === "RUNNING" || t.status === "PAUSED") {
      tasks[idx] = {
        ...t,
        status: result === "FAIL" ? "FAILED" : "DONE",
        finishedAt: now(),
        result,
      } as Task;
      touchOrderStatus(t.orderId);
    }
    return tasks[idx];
  },

  resetAll: () => {
    // Dev helper to wipe and reseed
    orders = [];
    tasks = [];
    // seed a fresh example
    const a = db.createOrder({ serial: "SN100-0001", model: "Board-X" })!;
    db.createTask(a.id, "ASSEMBLY");
    db.createTask(a.id, "TEST", "MES-01");
  },
};