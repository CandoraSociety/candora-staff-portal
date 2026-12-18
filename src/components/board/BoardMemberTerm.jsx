import { addYears, differenceInYears, format, isAfter, isBefore, isValid, parseISO, startOfDay } from "date-fns";

const OFFICER_ROLES = ["Chair", "Vice-Chair", "Treasurer", "Secretary"];

export default function BoardMemberTerm({ member, onEdit }) {
  const badge = "mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold";
  if (member.role === "ED") {
    return <span className={`${badge} bg-muted text-muted-foreground`}>Unelected · no term</span>;
  }
  if (member.appointed) {
    return <span className={`${badge} bg-warning/15 text-foreground`}>Appointed — awaiting election</span>;
  }
  const start = member.term_start ? parseISO(member.term_start) : null;
  if (!start || !isValid(start)) {
    return onEdit
      ? <button type="button" onClick={onEdit} className={`${badge} bg-muted text-muted-foreground underline underline-offset-2`} aria-label={`Set the current term start date for ${member.full_name}`}>Term year: add start date</button>
      : <span className={`${badge} bg-muted text-muted-foreground`}>Term year: add start date</span>;
  }
  const years = OFFICER_ROLES.includes(member.role) ? 2 : 1;
  const today = startOfDay(new Date());
  const recordedEnd = member.term_end ? parseISO(member.term_end) : null;
  const hasEnd = recordedEnd && isValid(recordedEnd);
  const end = hasEnd ? recordedEnd : addYears(start, years);
  const ended = hasEnd ? isAfter(today, end) : !isBefore(today, end);
  const current = Math.min(years, differenceInYears(today, start) + 1);
  // A one-year term is always in its only year — its end date is the useful detail.
  const label = isBefore(today, start)
    ? "Term not started"
    : ended
      ? "Term ended"
      : years === 1
        ? `Term ends ${format(end, "MMM yyyy")}`
        : `Year ${current} of ${years}`;
  return <span className={`${badge} bg-accent/10 text-accent`}>{label}</span>;
}