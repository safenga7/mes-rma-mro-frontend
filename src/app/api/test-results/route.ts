// In-memory store (reset on server restart)
type TestResult = { serial: string; result: "PASS" | "FAIL"; ts: number };
let DB: TestResult[] = [];

// GET /api/test-results  → يرجّع آخر 50 نتيجة
export async function GET() {
  return Response.json(DB.slice(-50).reverse());
}

// POST /api/test-results  → يسجّل نتيجة جديدة
export async function POST(req: Request) {
  const { serial, result } = await req.json();
  if (!serial || !result || !["PASS", "FAIL"].includes(result)) {
    return new Response("Bad Request", { status: 400 });
  }
  DB.push({ serial, result, ts: Date.now() });
  return new Response(null, { status: 201 });
}