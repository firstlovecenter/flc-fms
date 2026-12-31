"use client";

import { useId, useState } from "react";
import { Check } from "lucide-react";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  clockTime,
  corporateDonation,
  hoursText,
  openFullDay,
  startOptions,
  type CorporateDay,
  type CorporateDonation,
  type Range,
} from "@/lib/corporate-hours";
import { cn, formatCurrency } from "@/lib/utils";

export type CorporateAvailability = CorporateDay & {
  /** Other bookings that touch this day. */
  busy: Range[];
  /** The soonest a booking can start on this day, given the notice we need. */
  earliest: number;
};

export type CorporateChoice = { range: Range; donation: CorporateDonation };

const HOUR = 60;

/** Lets a company book by the hour, or for the full day where a venue offers it. */
export default function CorporateTimePicker({
  day,
  chosen,
  onChoose,
  formatTime,
}: {
  day: CorporateAvailability;
  chosen: CorporateChoice | null;
  onChoose: (choice: CorporateChoice | null) => void;
  formatTime: (time: string) => string;
}) {
  const id = useId();
  const [start, setStart] = useState<number | null>(null);
  const starts = startOptions(day.windows, day.busy, day.earliest);
  const fullDay = openFullDay(day, day.busy, day.earliest);
  const time = (minutes: number) => formatTime(clockTime(minutes));
  const from = starts.find((option) => option.start === start);
  const wholeDayChosen = Boolean(fullDay && chosen && start === null);
  const hours = !wholeDayChosen && chosen ? (chosen.range.end - chosen.range.start) / HOUR : 1;

  function choose(range: Range) {
    const donation = corporateDonation(day, range);
    onChoose("error" in donation ? null : { range, donation });
  }

  function chooseHours(from: number, length: number) {
    setStart(from);
    choose({ start: from, end: from + length * HOUR });
  }

  if (starts.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-[var(--muted-foreground)]">
        {day.windows.length === 0
          ? "This venue is not open to companies on this day."
          : "This day is fully booked. Please choose another date."}
      </p>
    );
  }

  const hourly = [...new Set(day.windows.map((window) => window.hourly))];
  const booked = day.busy
    .filter((range) => day.windows.length > 0 && range.end > 0)
    .sort((a, b) => a.start - b.start);

  return (
    <div className="space-y-5">
      {day.fullDay !== null && (
        <button
          type="button"
          disabled={!fullDay}
          aria-pressed={wholeDayChosen}
          onClick={() => {
            if (!fullDay) return;
            setStart(null);
            if (wholeDayChosen) onChoose(null);
            else choose(fullDay);
          }}
          className={cn(
            "flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
            wholeDayChosen
              ? "border-[var(--foreground)] bg-[var(--foreground)] text-white"
              : "border-[var(--border)] bg-white hover:border-[var(--slate)]",
            !fullDay && "cursor-not-allowed opacity-60 hover:border-[var(--border)]",
          )}
        >
          <span>
            <span className="block text-sm font-semibold">Full day</span>
            <span className={cn("block text-xs", wholeDayChosen ? "text-white/70" : "text-[var(--slate)]")}>
              {fullDay ? `${time(fullDay.start)} to ${time(fullDay.end)}` : "Part of this day is already taken"}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2 text-sm font-semibold tabular-nums">
            {formatCurrency(day.fullDay)}
            {wholeDayChosen && <Check size={14} aria-hidden />}
          </span>
        </button>
      )}

      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-[var(--foreground)]">
          {day.fullDay !== null ? "Or book by the hour" : "Book by the hour"}
        </legend>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
          <div>
            <Label htmlFor={`${id}-start`} className="mb-1.5 block text-xs">Start time</Label>
            <NativeSelect
              id={`${id}-start`}
              className="w-full"
              value={start ?? ""}
              onChange={(event) => {
                const option = starts.find((o) => o.start === Number(event.target.value));
                if (event.target.value === "" || !option) {
                  setStart(null);
                  onChoose(null);
                } else {
                  chooseHours(option.start, Math.min(hours, option.maxHours));
                }
              }}
            >
              <option value="">Choose a time</option>
              {starts.map((option) => (
                <option key={option.start} value={option.start}>{time(option.start)}</option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <Label htmlFor={`${id}-hours`} className="mb-1.5 block text-xs">How long</Label>
            <NativeSelect
              id={`${id}-hours`}
              className="w-full"
              disabled={!from}
              value={from ? hours : ""}
              onChange={(event) => from && chooseHours(from.start, Number(event.target.value))}
            >
              {!from && <option value="">Choose a start time first</option>}
              {from &&
                Array.from({ length: from.maxHours }, (_, index) => index + 1).map((length) => (
                  <option key={length} value={length}>
                    {hoursText(length)}, until {time(from.start + length * HOUR)}
                  </option>
                ))}
            </NativeSelect>
          </div>
        </div>
        <p className="mt-3 text-sm text-[var(--slate)]" aria-live="polite">
          {chosen && !wholeDayChosen
            ? chosen.donation.source === "HOURLY"
              ? `${hoursText(hours)} at ${formatCurrency(chosen.donation.unit)} per hour: ${formatCurrency(chosen.donation.total)}`
              : `${hoursText(hours)} at the full day donation: ${formatCurrency(chosen.donation.total)}`
            : hourly.length === 1
              ? `${formatCurrency(hourly[0])} donation per hour, air conditioning included.`
              : `Donations from ${formatCurrency(Math.min(...hourly))} per hour, air conditioning included.`}
        </p>
      </fieldset>

      {booked.length > 0 && (
        <p className="text-xs text-[var(--muted-foreground)]">
          Already booked: {booked.map((range) => `${time(Math.max(range.start, 0))} to ${time(range.end)}`).join(", ")}
        </p>
      )}
    </div>
  );
}
