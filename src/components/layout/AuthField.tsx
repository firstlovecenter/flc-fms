"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type FieldProps = Omit<ComponentProps<typeof Input>, "id" | "defaultValue"> & {
  label: string;
  icon: React.ElementType;
  /** Sits opposite the label, such as "Forgot password?". */
  aside?: ReactNode;
  /** A control inside the end of the field. */
  end?: ReactNode;
};

export function AuthField({ label, icon: Icon, aside, end, className, ...input }: FieldProps) {
  const id = useId();
  // Held here because React empties a form's own fields once its action has run,
  // which would make people type everything again after one mistake.
  const [typed, setTyped] = useState("");
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        {aside}
      </div>
      <div className="relative">
        <Icon
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-neutral-400"
        />
        <Input
          id={id}
          required
          className={cn("pl-10", end && "pr-11", className)}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          {...input}
        />
        {end}
      </div>
    </div>
  );
}

/** A password field whose text can be shown. */
export function PasswordField(props: Omit<FieldProps, "icon" | "end" | "type">) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <AuthField
      {...props}
      icon={Lock}
      type={shown ? "text" : "password"}
      end={
        <button
          type="button"
          onClick={() => setShown((value) => !value)}
          aria-label={shown ? "Hide password" : "Show password"}
          className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950"
        >
          <Icon className="size-4" aria-hidden />
        </button>
      }
    />
  );
}
