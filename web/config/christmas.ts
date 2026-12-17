/* Christmas touches: a snow cap on the footer globe, a red-and-green
   wordmark face and a greeting in the header pill.
   "auto" follows the skyline's own Christmas (public/sky.js): Nov 15 to Dec 26,
   Toronto time, so the whole page changes on the same day. "on" and "off" force
   it either way (for testing, or to skip a year). */
export const christmasConfig = {
  mode: "auto" as "auto" | "on" | "off",
  /** [month, day], 1-based, inclusive, in Toronto */
  from: [11, 15] as const,
  to: [12, 26] as const,
  greeting: "merry christmas",
};

const toronto = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  month: "numeric",
  day: "numeric",
});

export function isChristmasSeason(now: Date = new Date()): boolean {
  if (christmasConfig.mode !== "auto") return christmasConfig.mode === "on";
  const parts = toronto.formatToParts(now);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const day = part("month") * 100 + part("day");
  const [fm, fd] = christmasConfig.from;
  const [tm, td] = christmasConfig.to;
  return day >= fm * 100 + fd && day <= tm * 100 + td;
}
