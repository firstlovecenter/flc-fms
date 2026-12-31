import { cn } from "@/lib/utils";

/**
 * The First Love mark beside the centre's name, set as one lockup. `size` is
 * its height in pixels; the name scales with it.
 */
export default function Logo({
  size = 40,
  tone = "dark",
  className,
}: {
  size?: number;
  tone?: "dark" | "light";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-[0.35em] font-heading leading-none",
        tone === "light" ? "text-white" : "text-neutral-950",
        className
      )}
      style={{ height: size, fontSize: size * 0.5 }}
    >
      <img src="/fl-mark.webp" alt="" width={360} height={210} className="h-full w-auto object-contain" />
      <span className="flex flex-col gap-[0.22em] whitespace-nowrap text-left">
        <span className="font-extrabold uppercase leading-none tracking-tight">First Love</span>
        <span className="flex justify-between text-[0.46em] font-bold uppercase leading-none" aria-hidden>
          {[..."Center"].map((letter, i) => (
            <span key={i}>{letter}</span>
          ))}
        </span>
        <span className="sr-only">Center</span>
      </span>
    </span>
  );
}
