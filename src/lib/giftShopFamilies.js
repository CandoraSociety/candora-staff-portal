import { KIDS_GIFT_SHOP_TIME_SLOTS } from '@/lib/centralRegConstants';
import { familyMessageKey } from '@/lib/giftShopInvites';

export const giftShopSlotLabel = (value) => KIDS_GIFT_SHOP_TIME_SLOTS.find(s => s.value === value)?.label || value || 'No slot';
export const giftShopGenderLabel = (value) => (value === 'female' ? 'F' : value === 'male' ? 'M' : '—');

// The age category a child was registered under, as it reads on a name tag.
export const giftShopAgeBandLabel = (value) => (
  value === '0-5' ? 'Ages 0–5' : value === '6-16' ? 'Ages 6–16' : ''
);

const RECIPIENT_LABELS = {
  mother: 'Mother',
  father: 'Father',
  grandmother: 'Grandmother',
  grandfather: 'Grandfather',
  aunt: 'Aunt',
  uncle: 'Uncle',
  caregiver: 'Caregiver',
  other: 'Other',
};
export const giftShopRecipientLabel = (value) => RECIPIENT_LABELS[value] || '';

// Mother, Grandmother, Aunt and Father, Grandfather, Uncle already say the
// gender of the gift. Only Other and Caregiver ask for it.
const RECIPIENT_GENDERS = {
  mother: 'female',
  grandmother: 'female',
  aunt: 'female',
  father: 'male',
  grandfather: 'male',
  uncle: 'male',
};
export const giftShopAsksGiftGender = (recipient) => recipient === 'other' || recipient === 'caregiver';
export const giftShopGiftGender = (recipient, gender) => (
  RECIPIENT_GENDERS[recipient] || (giftShopAsksGiftGender(recipient) ? (gender || '') : '')
);

// The person a gift is for. A named relative already says the gender, so only
// Other and Caregiver keep it: "Caregiver (F)". With no recipient the gender stands alone.
const describeGift = (gender, recipient) => {
  const label = giftShopGenderLabel(gender);
  const who = giftShopRecipientLabel(recipient);
  if (!who) return label;
  return giftShopAsksGiftGender(recipient) ? `${who} (${label})` : who;
};

// How many gifts are requested for each gender, and who they are for — so the
// team can plan how many male and female gifts to have ready.
export const giftShopGiftTally = (registrations) => {
  const tally = { total: 0, female: 0, male: 0, recipients: {} };
  (registrations || [])
    .filter(r => !['declined', 'withdrawn'].includes(r.status))
    .forEach(reg => {
      const count = Number(reg.gift_count) === 2 ? 2 : 1;
      const gifts = [[reg.gift_1_recipient, reg.gift_1_gender]];
      if (count === 2) gifts.push([reg.gift_2_recipient, reg.gift_2_gender]);
      gifts.forEach(([recipient, gender]) => {
        if (!recipient) return;
        tally.total += 1;
        const value = giftShopGiftGender(recipient, gender);
        if (value === 'female') tally.female += 1;
        if (value === 'male') tally.male += 1;
        tally.recipients[recipient] = (tally.recipients[recipient] || 0) + 1;
      });
    });
  return tally;
};

// How many places each shopping slot has taken. Every live registration counts,
// whichever way it came in — a pre-registration link or the front desk.
export const giftShopSlotCounts = (registrations) => (registrations || [])
  .filter(r => !['declined', 'withdrawn'].includes(r.status))
  .reduce((acc, r) => {
    if (r.time_slot) acc[r.time_slot] = (acc[r.time_slot] || 0) + 1;
    return acc;
  }, {});

export const giftShopChildFullName = (reg) => (reg.child_name || reg.participant_name || 'Unnamed child').trim();

// How many registered children fall into each age band, so the dashboard shows
// the split at a glance. Children with no band recorded are not counted.
export const giftShopAgeBandCounts = (registrations) => (registrations || [])
  .reduce((acc, r) => {
    if (r.child_age_band === '0-5' || r.child_age_band === '6-16') {
      acc[r.child_age_band] = (acc[r.child_age_band] || 0) + 1;
    }
    return acc;
  }, { '0-5': 0, '6-16': 0 });

// Every child on a family's registration, in the order they were registered —
// used on the parent or guardian's own tag.
export const giftShopFamilyChildNames = (family) =>
  (family?.children || []).map(giftShopChildFullName);

// The parent or guardian the child belongs to. At sign-in the adult who brings
// the child can give their own name, which replaces the registered one.
export const giftShopGuardianName = (reg) => (reg?.parent_guardian_name || reg?.participant_name || '').trim();
export const giftShopChildFirstName = (reg) => giftShopChildFullName(reg).split(/\s+/)[0] || 'Child';

// The gifts a child is shopping for, one row each — the same rows the volunteer's
// tag form shows, so a printed form can ask for the same thing by hand.
export const giftShopGiftRows = (reg) => {
  const count = Number(reg?.gift_count) === 2 ? 2 : 1;
  const row = (index, recipient, gender) => ({
    index,
    who: giftShopRecipientLabel(recipient) || 'Someone special',
    gender: giftShopAsksGiftGender(recipient) && gender ? giftShopGenderLabel(gender) : '',
  });
  const rows = [row(1, reg?.gift_1_recipient, reg?.gift_1_gender)];
  if (count === 2) rows.push(row(2, reg?.gift_2_recipient, reg?.gift_2_gender));
  return rows;
};

// "2 gifts (F, M)" — the count plus who each gift is for.
export const giftShopTagGifts = (reg) => {
  const count = reg.gift_count || 1;
  const gifts = [
    [reg.gift_1_gender, reg.gift_1_recipient],
    count > 1 ? [reg.gift_2_gender, reg.gift_2_recipient] : null,
  ]
    .filter(gift => gift && (gift[0] || gift[1]))
    .map(([gender, recipient]) => describeGift(gender, recipient));
  return `${count} gift${count > 1 ? 's' : ''}${gifts.length ? ` (${gifts.join(', ')})` : ''}`;
};

// A child is shopping once an elf pressed Begin shopping on their tag form and
// has not yet returned them to their parent or guardian.
export const giftShopIsShopping = (reg) => Boolean(reg?.shopping_started_at) && !reg?.completed;
export const giftShopFamilyShopping = (family) =>
  (family?.children || []).some(giftShopIsShopping);

// A child is completed once an elf closes them out on the tag form: they have
// finished shopping and gone back to their parent or guardian.
export const giftShopIsCompleted = (reg) => Boolean(reg?.completed);
export const giftShopFamilyCompleted = (family) =>
  (family?.children || []).length > 0 && family.children.every(giftShopIsCompleted);
// The elf who took the child shopping, kept on the card after they are returned.
export const giftShopElfName = (reg) => (reg?.assigned_elf || reg?.completed_by_elf || '').trim();

// The stages a family moves through at the door, in the order they happen —
// the same sections the check-in board shows.
export const GIFT_SHOP_FAMILY_STATUSES = [
  { value: 'waiting', label: 'Not signed in yet' },
  { value: 'checked_in', label: 'Checked In' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'completed', label: 'Completed' },
];

// Where a family stands, taken across all of its children, so a message can go
// to every family in one stage.
export const giftShopFamilyStatus = (children = []) => {
  if (children.length && children.every(giftShopIsCompleted)) return 'completed';
  if (children.some(giftShopIsShopping)) return 'shopping';
  if (children.length && children.every(c => c.checked_in)) return 'checked_in';
  return 'waiting';
};

// The families the Registration and Check-In tabs show, as the message dialog
// knows them — one row per card on the board, with the stage that card is in, so
// staff can write to everyone, one status, or chosen families. `id` is the row's
// own identity (a guardian can hold more than one card) and `family_key` is the
// phone or email the message history is kept on.
export function giftShopMessageFamilies(registrations = []) {
  return groupGiftShopFamilies(registrations)
    .map(family => {
      const status = giftShopFamilyStatus(family.children);
      return {
        id: family.key,
        family_key: familyMessageKey(family),
        guardian_name: family.guardian_name,
        guardian_email: family.guardian_email,
        guardian_phone: family.guardian_phone,
        group: status,
        label: GIFT_SHOP_FAMILY_STATUSES.find(s => s.value === status)?.label || status,
      };
    })
    .filter(row => row.family_key)
    .sort((a, b) => GIFT_SHOP_FAMILY_STATUSES.findIndex(s => s.value === a.group)
      - GIFT_SHOP_FAMILY_STATUSES.findIndex(s => s.value === b.group)
      || a.guardian_name.localeCompare(b.guardian_name));
}

// The digits of a phone number, so (780) 555-0123 and 780-555-0123 are the same
// family. Empty when no usable number was recorded.
const familyPhoneDigits = (r) => String(r.parent_guardian_phone || r.participant_phone || '')
  .replace(/\D/g, '')
  .slice(-10);

// One household in one shopping time. The phone number is what identifies a
// family: when a second parent signs the same children up under their own name,
// they still belong on the one card. With no number, the guardian's name stands in.
const familyKey = (r) => {
  const phone = familyPhoneDigits(r);
  const name = (r.parent_guardian_name || r.participant_name || '').trim().toLowerCase();
  return [phone || name, r.time_slot || ''].join('|');
};

// Children registered by the same household into the same slot are one family,
// so siblings sit together on a single registration card — and a child signed up
// twice, once by each parent, is listed once.
export function groupGiftShopFamilies(registrations) {
  const map = new Map();
  registrations.forEach(reg => {
    const key = familyKey(reg);
    if (!map.has(key)) {
      map.set(key, {
        key,
        guardian_names: [],
        guardian_name: 'No guardian recorded',
        guardian_phone: '',
        guardian_email: '',
        time_slot: reg.time_slot || '',
        children: [],
        seenChildren: new Set(),
      });
    }
    const family = map.get(key);

    // Both parents who registered children in this slot are named on the card.
    const name = (reg.parent_guardian_name || reg.participant_name || '').trim();
    if (name && !family.guardian_names.some(existing => existing.toLowerCase() === name.toLowerCase())) {
      family.guardian_names.push(name);
      family.guardian_name = family.guardian_names.join(' & ');
    }

    // A family's contact details can sit on any of its children's rows — the
    // first row registered may carry only one of them, so take whichever row has each.
    if (!family.guardian_phone) family.guardian_phone = reg.parent_guardian_phone || reg.participant_phone || '';
    if (!family.guardian_email) family.guardian_email = reg.parent_guardian_email || reg.participant_email || '';

    // The same child registered twice stays one child on the card.
    const childName = (reg.child_name || reg.participant_name || '').trim().toLowerCase();
    if (childName && family.seenChildren.has(childName)) return;
    if (childName) family.seenChildren.add(childName);
    family.children.push(reg);
  });
  return Array.from(map.values()).map(({ seenChildren, ...family }) => family);
}

export const giftShopGiftSummary = (reg) => {
  const count = reg.gift_count || 1;
  const first = describeGift(reg.gift_1_gender, reg.gift_1_recipient);
  const second = count > 1 ? `, ${describeGift(reg.gift_2_gender, reg.gift_2_recipient)}` : '';
  return `${count} gift${count > 1 ? 's' : ''} — ${first}${second}`;
};