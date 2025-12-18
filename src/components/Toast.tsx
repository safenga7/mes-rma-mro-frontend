"use client";

import { useEffect } from "react";

export function Toast({
  open,
  message,
  onClose,
  duration = 2000,
}: { open: boolean; message: string; onClose: () => void; duration?: number }) {
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(onClose, duration);
    return () => clearTimeout(id);
  }, [open, onClose, duration]);

  if (!open) return null;

  return (
    <div
      role="status" aria-live="polite"
      className="fixed bottom-5 right-5 z-50 rounded-2xl bg-slate-900 text-white text-sm px-4 py-2 shadow-lg"
    >
      {message}
    </div>
  );
}