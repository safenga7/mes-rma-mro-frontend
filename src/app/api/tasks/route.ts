import { NextResponse } from "next/server";
import { db } from "@/lib/orders";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const orderId = searchParams.get("orderId") || undefined;
    const data = db.listTasks(orderId);
    return NextResponse.json({ status: "success", data });
  } catch (error) {
    console.error("Error fetching tasks:", error);
    return NextResponse.json({ status: "error", message: "Failed to fetch tasks" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (body.action === "start") {
      const task = db.startTask(body.taskId);
      return NextResponse.json({ status: "success", data: task });
    }

    if (body.action === "finish") {
      const task = db.finishTask(body.taskId, body.result);
      return NextResponse.json({ status: "success", data: task });
    }

    return NextResponse.json({ status: "error", message: "Bad Request" }, { status: 400 });
  } catch (error) {
    console.error("Error updating task:", error);
    return NextResponse.json({ status: "error", message: "Internal Server Error" }, { status: 500 });
  }
}