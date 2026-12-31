/** What each ceremony is called on screen and in messages. */
export const CEREMONY_LABELS = {
  WEDDING: "Wedding",
  NAMING: "Baby Naming Ceremony",
} as const;

export function ceremonyLabel(type: string): string {
  return type.toUpperCase() === "WEDDING" ? CEREMONY_LABELS.WEDDING : CEREMONY_LABELS.NAMING;
}
