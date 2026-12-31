import * as React from "react"

import { cn } from "@/lib/utils"

const inputStyles =
  "h-10 w-full min-w-0 rounded-lg px-3 py-2 text-base md:text-sm file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground disabled:pointer-events-none border border-input bg-input-background text-foreground transition-[color,box-shadow,border-color] duration-[var(--motion-duration)] ease-[var(--motion-ease)] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        data-slot="input"
        className={cn(inputStyles, className)}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input, inputStyles }
