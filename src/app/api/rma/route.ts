import { NextRequest, NextResponse } from "next/server";

type RMAStatus = "Received" | "In Repair" | "Fixed" | "Scrapped";
type RMAItem = { serial: string; status: RMAStatus; notes?: string; ts: number };

// In-memory store (ديمو – بيتصفّر مع إعادة تشغيل السيرفر)
const store: RMAItem[] = [];

function upsert(serial: string, status: RMAStatus, notes?: string) {
  const s = serial.trim().toUpperCase();
  const i = store.findIndex((r) => r.serial === s);
  const item: RMAItem = { serial: s, status, notes, ts: Date.now() };
  if (i >= 0) store[i] = { ...store[i], ...item };
  else store.unshift(item);
  return item;
}

export async function GET() {
  return NextResponse.json([...store].sort((a, b) => b.ts - a.ts));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const serial = String(body.serial ?? "").trim();
    const status = String(body.status ?? "");
    const notes = body.notes ? String(body.notes) : undefined;

    if (!serial) return NextResponse.json({ error: "serial is required" }, { status: 400 });

    const allowed: RMAStatus[] = ["Received", "In Repair", "Fixed", "Scrapped"];
    if (!allowed.includes(status as RMAStatus)) {
      return NextResponse.json(
        { error: "invalid status; use: Received | In Repair | Fixed | Scrapped" },
        { status: 400 }
      );
    }

    const item = upsert(serial, status as RMAStatus, notes);
    return NextResponse.json(item, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "bad request" }, { status: 400 });
  }
}