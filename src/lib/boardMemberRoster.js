import { addYears, differenceInYears, format, isAfter, isBefore, isValid, parseISO, startOfDay } from "date-fns";
import { formatPhone } from "@/lib/formatPhone";

const OFFICER_ROLES = ["Chair", "Vice-Chair", "Treasurer", "Secretary"];

const monthYear = (value) => {
  const date = value ? parseISO(value) : null;
  return date && isValid(date) ? format(date, "MMM yyyy") : "";
};

// The term as it should read on a printed roster.
export function rosterTermLabel(member) {
  if (member.role === "ED") {
    const hired = monthYear(member.hire_date || member.term_start);
    return hired ? `Executive Director since ${hired} (unelected)` : "Executive Director (unelected)";
  }
  if (member.appointed) {
    const appointed = monthYear(member.appointed_date);
    return appointed ? `Appointed ${appointed} — awaiting election` : "Appointed — awaiting election";
  }
  const start = member.term_start ? parseISO(member.term_start) : null;
  if (!start || !isValid(start)) return "Term dates not recorded";
  const years = OFFICER_ROLES.includes(member.role) ? 2 : 1;
  const today = startOfDay(new Date());
  const end = member.term_end && isValid(parseISO(member.term_end)) ? parseISO(member.term_end) : addYears(start, years);
  const range = `${monthYear(member.term_start)} – ${monthYear(member.term_end) || format(end, "MMM yyyy")}`;
  if (isBefore(today, start)) return `Term begins ${monthYear(member.term_start)} (${range})`;
  if (isAfter(today, end)) return `Term ended ${format(end, "MMM yyyy")} (${range})`;
  if (years === 1) return `Term ends ${format(end, "MMM yyyy")} (${range})`;
  return `Year ${Math.min(years, differenceInYears(today, start) + 1)} of ${years} (${range})`;
}

export function rosterDetails(member, { includeBoardSince = true, includeTerm = true } = {}) {
  return [
    ["Occupation", member.occupation || "—"],
    ["Contact", [member.email, formatPhone(member.phone)].filter(Boolean).join("  ·  ") || "—"],
    ...(includeBoardSince && member.board_start_date ? [["On board since", monthYear(member.board_start_date)]] : []),
    ...(includeTerm ? [["Term", rosterTermLabel(member)]] : []),
    ...(member.committee ? [["Committee", member.committee]] : []),
  ];
}