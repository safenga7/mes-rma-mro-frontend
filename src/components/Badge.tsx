import { clsx } from "clsx";

type Props = { children: React.ReactNode; variant?: "green" | "red" | "slate"; className?: string };

export function Badge({ children, variant = "slate", className }: Props) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium border",
        variant === "green" && "bg-green-50 text-green-700 border-green-200",
        variant === "red" && "bg-red-50 text-red-700 border-red-200",
        variant === "slate" && "bg-slate-50 text-slate-700 border-slate-200",
        className
      )}
    >
      {children}
    </span>
  );
}