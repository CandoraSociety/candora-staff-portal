// North American phone numbers read as (XXX) XXX-XXXX.
// Anything that is not a 10-digit (or 1 + 10-digit) number is left as entered.
export function formatPhone(value) {
  if (!value) return "";
  const raw = String(value).trim();
  const digits = raw.replace(/\D/g, "");
  const local = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (local.length !== 10) return raw;
  return `(${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6)}`;
}