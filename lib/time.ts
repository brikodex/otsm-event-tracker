export const MADAGASCAR_TIMEZONE = "Indian/Antananarivo";

export const FAIR_DATES = [
  { date: "2026-11-27", label: "27 novembre 2026", shortLabel: "27 nov." },
  { date: "2026-11-28", label: "28 novembre 2026", shortLabel: "28 nov." },
  { date: "2026-11-29", label: "29 novembre 2026", shortLabel: "29 nov." },
] as const;

/**
 * Generates an ISO-8601 timestamp string locked to Madagascar time (UTC+03:00),
 * independent of the host OS local timezone setting.
 */
export function nowMadagascarIso(date: Date = new Date()): string {
  const parts = getMadagascarParts(date);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}+03:00`;
}

export function getMadagascarDate(date: Date = new Date()): string {
  const parts = getMadagascarParts(date);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function getMadagascarParts(date: Date = new Date()): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
} {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: MADAGASCAR_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }

  return {
    year: map.year ?? "2026",
    month: map.month ?? "11",
    day: map.day ?? "27",
    hour: map.hour === "24" ? "00" : (map.hour ?? "00"),
    minute: map.minute ?? "00",
    second: map.second ?? "00",
  };
}

export function formatMadagascarDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: MADAGASCAR_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export function formatMadagascarTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: MADAGASCAR_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export function formatMadagascarDate(isoOrDate: string): string {
  const target =
    isoOrDate.length === 10 ? new Date(`${isoOrDate}T12:00:00+03:00`) : new Date(isoOrDate);
  if (Number.isNaN(target.getTime())) {
    return isoOrDate;
  }
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: MADAGASCAR_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(target);
}
