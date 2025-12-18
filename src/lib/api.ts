// src/lib/api.ts

export type WorkInstruction = readonly string[];

// خريطة التعليمات كـ const علشان تبقى مفاتيحها/قيمها ثابتة
const WORK_INSTRUCTION_MAP = {
  SN100: [
    "Check sensors and verify alignment.",
    "Mount PCB and tighten screws to 1.2 Nm.",
    "Run calibration test and store results."
  ],
  SN200: [
    "Install firmware v2.3.4.",
    "Perform 60 sec burn-in test.",
    "Validate measurements within tolerance."
  ],
  SN300: [
    "Clean optics with alcohol wipes.",
    "Attach heat-sink plate.",
    "Run optical power verification test."
  ],
} as const;

// تعليمات افتراضية fallback
const DEFAULT_INSTRUCTIONS: WorkInstruction = [
  "Prepare station and verify calibration.",
  "Assemble components per steps A/B/C.",
  "Run automated test on assembled unit and log results."
];

/**
 * يعيد تعليمات العمل الخاصة بالـ serial (محاكاة API).
 * - ينظّف الإدخال (trim + upper)
 * - يأخّر الرد 600ms لمحاكاة الشبكة
 */
export async function getWorkInstructions(serial: string): Promise<WorkInstruction> {
  const key = serial.trim().toUpperCase();
  if (!key) return DEFAULT_INSTRUCTIONS;

  // simulate network latency
  await new Promise((r) => setTimeout(r, 600));

  // ❗️ simulate random network failure (~20%)
  if (Math.random() < 0.2) {
    throw new Error("network-error");
  }

  // لو مش موجود يرجّع الافتراضي
 return WORK_INSTRUCTION_MAP[key as keyof typeof WORK_INSTRUCTION_MAP] ?? DEFAULT_INSTRUCTIONS;
}
// ... (الكود الموجود عندك كما هو)

// تسجيل نتيجة الاختبار في الـAPI المحلي
export async function postTestResult(serial: string, result: "PASS" | "FAIL") {
  // ❗️ simulate random save failure (~10%)
  if (Math.random() < 0.1) {
    throw new Error("save-failed");
  }
  await fetch("/api/test-results", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ serial, result })
  });
}