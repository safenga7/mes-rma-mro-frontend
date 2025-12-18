
import { forwardRef } from "react"

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input(props, ref) {
    return (
      <input
        ref={ref}
        className="w-full border rounded-2xl px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
        {...props}
      />
    )
  }
)
