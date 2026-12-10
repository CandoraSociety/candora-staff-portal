// A household is one place in the waitlist line. When the same phone number
// appears on two waiting records — a mother and a father who each signed up —
// they are one family: the earliest record keeps its place, carries both names,
// and holds each child once.

// Both timestamps represent UTC. The client stamps created_date with Z, but
// a restored joined_at can still be bare UTC: normalize it before comparing
// or displaying so the browser cannot shift the restored family's place.
export const waitlistJoinedAt = (row) => {
  const value = row?.joined_at || row?.created_date || null;
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(value)
    ? `${value}Z`
    : value;
};

export const waitlistJoinedTime = (row) => {
  const value = waitlistJoinedAt(row);
  return value ? new Date(value).getTime() : 0;
};

// Oldest first, so a family keeps the place it registered for.
export const sortByWaitlistPlace = (rows = []) => [...rows].sort(
  (a, b) => waitlistJoinedTime(a) - waitlistJoinedTime(b),
);

// The digits of a phone number, so (825) 526-2174 and 825-526-2174 match.
export const waitlistPhoneDigits = (row) => String(row?.guardian_phone || '')
  .replace(/\D/g, '')
  .slice(-10);

const familyKey = (row) => {
  const digits = waitlistPhoneDigits(row);
  if (digits) return digits;
  const email = (row.guardian_email || '').trim().toLowerCase();
  if (email) return email;
  return (row.guardian_name || '').trim().toLowerCase();
};

// The merges a waitlist needs, one per household that has more than one record.
// `primary` keeps the earliest registration and the place that goes with it;
// `patch` is what it becomes; `removeIds` are the records folded into it.
export function planWaitlistFamilyMerges(rows = []) {
  const groups = new Map();
  rows.forEach(row => {
    const key = familyKey(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  });

  return Array.from(groups.values())
    .filter(group => group.length > 1)
    .map(group => {
      // Rows arrive oldest first, so the first is the earlier registration.
      const [primary, ...others] = group;
      const names = [];
      const children = [];
      const seenChildren = new Set();

      group.forEach(row => {
        const name = (row.guardian_name || '').trim();
        if (name && !names.some(existing => existing.toLowerCase() === name.toLowerCase())) {
          names.push(name);
        }
        (row.children || []).forEach(child => {
          const childName = (child.child_name || '').trim().toLowerCase();
          if (childName && seenChildren.has(childName)) return;
          if (childName) seenChildren.add(childName);
          children.push(child);
        });
      });

      const patch = {
        guardian_name: names.join(' & ') || primary.guardian_name,
        children,
        child_count: children.length,
      };
      if (!primary.guardian_phone) {
        const phone = others.map(row => row.guardian_phone).find(Boolean);
        if (phone) patch.guardian_phone = phone;
      }
      if (!primary.guardian_email) {
        const email = others.map(row => row.guardian_email).find(Boolean);
        if (email) patch.guardian_email = email;
      }
      if (!primary.offer_token) {
        const token = others.map(row => row.offer_token).find(Boolean);
        if (token) patch.offer_token = token;
      }
      // An offer made to either parent counts for the family.
      if (primary.status !== 'contacted' && group.some(row => row.status === 'contacted')) {
        patch.status = 'contacted';
      }

      return { primary, patch, removeIds: others.map(row => row.id) };
    });
}