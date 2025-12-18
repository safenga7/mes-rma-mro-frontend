import { NextResponse } from "next/server";
import { db } from "@/lib/orders";

export async function GET() {
  try {
    const data = db.listOrders();
    return NextResponse.json({ status: "success", data });
  } catch (error) {
    console.error("Error fetching orders:", error);
    return NextResponse.json(
      { status: "error", message: "Failed to fetch orders" },
      { status: 500 }
    );
  }
}