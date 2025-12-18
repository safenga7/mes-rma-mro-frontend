export type OrderId = string;
export type TaskId = string;

export type OrderStatus = "NEW" | "IN_PROGRESS" | "TESTING" | "PACKING" | "SHIPPED";
export type TaskStatus = "QUEUE" | "RUNNING" | "PAUSED" | "DONE" | "FAILED";

export interface Order {
  id: OrderId;
  serial: string;
  model?: string;
  createdAt: number;
  status: OrderStatus;
}

export interface Task {
  id: TaskId;
  orderId: OrderId;
  step: "ASSEMBLY" | "TEST" | "QA" | "PACK";
  station?: string;
  assignee?: string;
  status: TaskStatus;
  startedAt?: number;
  finishedAt?: number;
  notes?: string;
  result?: "PASS" | "FAIL";
}