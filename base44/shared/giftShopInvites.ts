// Shared server-side logic for the Kids Gift Shop private pre-registration
// links. Used by getGiftShopInvite (public lookup) and submitGiftShopInvite
// (public redemption). Every check that protects an invitation — single use,
// expiry, contact match, sibling limit, slot capacity — lives here so the
// browser can never bypass it.

export const GIFT_SHOP_PROGRAM_NAME = 'Kids Gift Shop';
export const GIFT_SHOP_SLOT_CAPACITY = 25;
export const GIFT_SHOP_SLOT_TIMES = [
  '10:30', '10:45', '11:00', '11:15', '11:30', '11:45',
  '12:00', '12:15', '12:30', '12:45',
  '13:00', '13:15', '13:30', '13:45',
  '14:00', '14:15', '14:30', '14:45',
];
// Places in each shopping time held back for invited families and staff
// registrations, so the public link can never take the last of a slot's
// places. Every afternoon time keeps five; the times that still had more than
// fifteen places free keep ten. The public link sees capacity minus taken
// minus this reserve; invitations and registrar registrations use the whole
// slot.
export const GIFT_SHOP_SLOT_RESERVES = {
  '13:00': 5,
  '13:15': 10,
  '13:30': 10,
  '13:45': 10,
  '14:00': 5,
  '14:15': 10,
  '14:30': 10,
};

export const GIFT_SHOP_AGE_BANDS = ['0-5', '6-16'];
export const GIFT_SHOP_GENDERS = ['female', 'male'];
// Who each gift is for — the person the child is shopping for.
export const GIFT_SHOP_RECIPIENTS = ['mother', 'father', 'grandmother', 'grandfather', 'aunt', 'uncle', 'caregiver', 'other'];

// The general registration link is open to the public — no invitation, no
// contact match, no single use. It closes on December 9th, or as soon as every
// shopping time is full, whichever comes first.
// Mother, Grandmother, Aunt and Father, Grandfather, Uncle already say the
// gender of the gift; only Other and Caregiver ask for it.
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
  RECIPIENT_GENDERS[recipient] || (giftShopAsksGiftGender(recipient) ? String(gender || '') : '')
);

export const GIFT_SHOP_GENERAL_MAX_CHILDREN = 6;
export const GIFT_SHOP_GENERAL_CLOSES_AT = '2026-12-09T23:59:59-07:00';
export const GIFT_SHOP_GENERAL_CLOSES_LABEL = 'December 9th';

export const todayStr = () => new Date().toISOString().split('T')[0];

export function slotLabel(value) {
  const [hour, minute] = String(value || '').split(':').map(Number);
  if (!hour && hour !== 0) return value || '';
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${String(minute).padStart(2, '0')} ${suffix}`;
}

export const normalizeEmail = (value) => String(value || '').trim().toLowerCase();
// Compare phone numbers on their last ten digits so formatting never matters.
export const normalizePhone = (value) => String(value || '').replace(/\D/g, '').slice(-10);

// missing | revoked | registered | expired | open
export function inviteState(invite, now) {
  if (!invite) return 'missing';
  if (invite.status === 'revoked') return 'revoked';
  if (invite.status === 'registered') return 'registered';
  if (invite.expires_at && new Date(invite.expires_at).getTime() < (now || new Date()).getTime()) return 'expired';
  return 'open';
}

function countsBySlot(registrations) {
  return (registrations || [])
    .filter(r => !['declined', 'withdrawn'].includes(r.status))
    .reduce((acc, r) => {
      if (r.time_slot) acc[r.time_slot] = (acc[r.time_slot] || 0) + 1;
      return acc;
    }, {});
}

// publicOnly = what the general public link may offer: the slot's places minus
// the reserve held for invited families and staff registrations.
export function buildSlotAvailability(registrations, { publicOnly = false } = {}) {
  const counts = countsBySlot(registrations);
  return GIFT_SHOP_SLOT_TIMES.map(value => {
    const taken = counts[value] || 0;
    const held = publicOnly ? (GIFT_SHOP_SLOT_RESERVES[value] || 0) : 0;
    return {
      value,
      label: slotLabel(value),
      remaining: Math.max(0, GIFT_SHOP_SLOT_CAPACITY - taken - held),
      held,
    };
  });
}

// Only the gift shop's own rows, asked for by name — so places already taken
// (from another invitation or from the registrar) always count against the slot.
async function loadRegistrations(base44) {
  const rows = await base44.entities.ProgramRegistration.filter({ program_name: GIFT_SHOP_PROGRAM_NAME });
  return (rows || []).filter(r => r.program_name === GIFT_SHOP_PROGRAM_NAME);
}

export async function findInviteByToken(base44, token) {
  const matches = await base44.entities.GiftShopInvite.filter({ token });
  return (matches || [])[0] || null;
}

// What the public page is allowed to see. Contact details are never returned —
// the invited family has to type the one they were contacted at.
export async function buildPublicInvite(base44, token) {
  const invite = await findInviteByToken(base44, token);
  if (!invite) return null;
  const slots = inviteState(invite) === 'open'
    ? buildSlotAvailability(await loadRegistrations(base44))
    : [];
  // An invitation counts every place in the event, the ones held back for
  // invited families and the registrar included, so it is full only when the
  // whole event is.
  const full = slots.length > 0 && slots.every(slot => slot.remaining === 0);
  return {
    state: full ? 'full' : inviteState(invite),
    invite: {
      guardian_name: invite.guardian_name || '',
      expires_at: invite.expires_at || null,
      time_slot: invite.time_slot || null,
      registered_summary: invite.registered_summary || null,
    },
    slots: full ? [] : slots,
  };
}

const fail = (status, message) => ({ ok: false, status, message });

// Every child on any Kids Gift Shop form is checked the same way, whichever
// link the family came through.
export function parseChildren(rawChildren, max = Infinity, overMessage) {
  const list = Array.isArray(rawChildren) ? rawChildren : [];
  if (!list.length) return fail(400, 'Add at least one child.');
  if (Number.isFinite(max) && list.length > max) return fail(400, overMessage || `This form covers up to ${max} children.`);

  const children = [];
  for (let index = 0; index < list.length; index += 1) {
    const child = list[index] || {};
    const label = `child ${Number(child.child_number) || index + 1}`;
    const name = String(child.child_name || '').trim();
    if (!name) return fail(400, `Enter the name for ${label}.`);
    const ageBand = String(child.age_band || '');
    if (!GIFT_SHOP_AGE_BANDS.includes(ageBand)) return fail(400, `Select the age for ${name}.`);
    const giftCount = Number(child.gift_count) === 2 ? 2 : 1;
    const recipient1 = String(child.gift_1_recipient || '');
    if (!GIFT_SHOP_RECIPIENTS.includes(recipient1)) return fail(400, `Select who the first gift is for (for example Mother or Uncle), for ${name}.`);
    const gift1 = giftShopGiftGender(recipient1, child.gift_1_gender);
    if (!GIFT_SHOP_GENDERS.includes(gift1)) return fail(400, `Select the gender of the first gift, for ${name}.`);
    const recipient2 = String(child.gift_2_recipient || '');
    if (giftCount === 2 && !GIFT_SHOP_RECIPIENTS.includes(recipient2)) return fail(400, `Select who the second gift is for (for example Mother or Uncle), for ${name}.`);
    const gift2 = giftCount === 2 ? giftShopGiftGender(recipient2, child.gift_2_gender) : '';
    if (giftCount === 2 && !GIFT_SHOP_GENDERS.includes(gift2)) return fail(400, `Select the gender of the second gift, for ${name}.`);
    children.push({
      child_name: name,
      age_band: ageBand,
      gift_count: giftCount,
      gift_1_gender: gift1,
      gift_2_gender: giftCount === 2 ? gift2 : null,
      gift_1_recipient: recipient1,
      gift_2_recipient: giftCount === 2 ? recipient2 : null,
    });
  }
  return { ok: true, children };
}

function registrationRecords({ guardianName, guardianPhone, guardianEmail, children, timeSlot, notes }) {
  const guardianParts = guardianName.split(/\s+/);
  const guardianLast = guardianParts.length > 1 ? guardianParts[guardianParts.length - 1] : '';

  return children.map(child => {
    const childParts = child.child_name.split(/\s+/);
    const childLast = childParts.slice(1).join(' ') || guardianLast;
    return {
      participant_first_name: childParts[0],
      participant_last_name: childLast,
      participant_name: child.child_name,
      participant_phone: guardianPhone,
      participant_email: guardianEmail || null,
      program_portal: 'other',
      program_name: GIFT_SHOP_PROGRAM_NAME,
      registration_date: todayStr(),
      status: 'approved',
      parent_guardian_name: guardianName,
      parent_guardian_phone: guardianPhone,
      parent_guardian_email: guardianEmail || null,
      child_name: child.child_name,
      child_age_band: child.age_band,
      gift_count: child.gift_count,
      gift_1_gender: child.gift_1_gender,
      ...(child.gift_2_gender ? { gift_2_gender: child.gift_2_gender } : {}),
      gift_1_recipient: child.gift_1_recipient,
      ...(child.gift_2_recipient ? { gift_2_recipient: child.gift_2_recipient } : {}),
      time_slot: timeSlot,
      notes,
    };
  });
}

export async function redeemGiftShopInvite(base44, token, payload) {
  const invite = await findInviteByToken(base44, token);
  if (!invite) return fail(404, 'This invitation link was not recognised. Please call the office.');

  const state = inviteState(invite);
  if (state === 'registered') return fail(409, 'This invitation has already been used. Please call the office if you need to change anything.');
  if (state === 'revoked') return fail(403, 'This invitation has been cancelled. Please call the office.');
  if (state === 'expired') return fail(410, 'This invitation has expired. Please call the office.');

  const guardianName = String(payload?.guardian_name || '').trim();
  if (!guardianName) return fail(400, 'Enter the parent or guardian’s name.');

  const guardianPhone = String(payload?.guardian_phone || '').trim();
  if (!guardianPhone) return fail(400, 'Enter the parent or guardian’s phone number.');

  const contact = String(payload?.contact || '').trim();
  if (!contact) return fail(400, 'Enter the email address or phone number this invitation was sent to.');

  // The contact check is what makes a forwarded link useless to anyone else.
  const inviteEmail = normalizeEmail(invite.guardian_email);
  const invitePhone = normalizePhone(invite.guardian_phone);
  const typedEmail = normalizeEmail(contact);
  const typedPhone = normalizePhone(contact);
  const contactMatches =
    (inviteEmail && typedEmail === inviteEmail) ||
    (invitePhone && typedPhone.length === 10 && typedPhone === invitePhone);
  if (!contactMatches) {
    return fail(403, 'That email or phone number does not match this invitation. Please use the contact details the invitation was sent to, or call the office.');
  }

  // An invitation never limits how many of the family's children are registered.
  const parsed = parseChildren(payload?.children);
  if (!parsed.ok) return parsed;
  const children = parsed.children;

  const timeSlot = String(payload?.time_slot || '');
  if (!GIFT_SHOP_SLOT_TIMES.includes(timeSlot)) return fail(400, 'Choose a shopping time.');

  const registrations = await loadRegistrations(base44);
  const taken = countsBySlot(registrations)[timeSlot] || 0;
  if (taken + children.length > GIFT_SHOP_SLOT_CAPACITY) {
    return fail(409, `That time no longer has enough places left (${Math.max(0, GIFT_SHOP_SLOT_CAPACITY - taken)} remaining). Please choose another time.`);
  }

  const records = registrationRecords({
    guardianName,
    guardianPhone,
    guardianEmail: invite.guardian_email || null,
    children,
    timeSlot,
    notes: 'Pre-registration invitation',
  });

  const created = await base44.entities.ProgramRegistration.bulkCreate(records);

  await base44.entities.GiftShopInvite.update(invite.id, {
    status: 'registered',
    used_at: new Date().toISOString(),
    time_slot: timeSlot,
    registered_summary: children.map(c => c.child_name).join(', '),
    registration_ids: (created || []).map(r => r.id).filter(Boolean),
  });

  return {
    ok: true,
    state: 'registered',
    children: children.map(c => c.child_name),
    time_slot: timeSlot,
    time_label: slotLabel(timeSlot),
    registration_ids: (created || []).map(r => r.id).filter(Boolean),
  };
}

// ---- General public registration ----

// What the general form is allowed to see: whether it is still open, and the
// places left in each shopping time. It closes on December 9th, or as soon as
// every shopping time is full.
export async function buildPublicGeneral(base44, now) {
  const at = now || new Date();
  const slots = buildSlotAvailability(await loadRegistrations(base44), { publicOnly: true });
  const closed = at.getTime() > new Date(GIFT_SHOP_GENERAL_CLOSES_AT).getTime();
  const full = slots.every(slot => slot.remaining === 0);
  return {
    state: closed ? 'expired' : full ? 'full' : 'open',
    slots: closed || full ? [] : slots,
    max_children: GIFT_SHOP_GENERAL_MAX_CHILDREN,
    closes_at: GIFT_SHOP_GENERAL_CLOSES_AT,
    closes_label: GIFT_SHOP_GENERAL_CLOSES_LABEL,
  };
}

// The general form has no invitation to check: anyone may use it, as often as
// their family needs. Only the closing date and the slot capacity limit it.
export async function redeemGeneralRegistration(base44, payload) {
  if (Date.now() > new Date(GIFT_SHOP_GENERAL_CLOSES_AT).getTime()) {
    return fail(410, 'Registration for the Kids Gift Shop has closed. Please email the office.');
  }

  const guardianName = String(payload?.guardian_name || '').trim();
  if (!guardianName) return fail(400, 'Enter the parent or guardian’s name.');

  const guardianPhone = String(payload?.guardian_phone || '').trim();
  if (!guardianPhone) return fail(400, 'Enter the parent or guardian’s phone number.');

  const guardianEmail = String(payload?.guardian_email || '').trim();

  const parsed = parseChildren(payload?.children, GIFT_SHOP_GENERAL_MAX_CHILDREN);
  if (!parsed.ok) return parsed;
  const children = parsed.children;

  const timeSlot = String(payload?.time_slot || '');
  if (!GIFT_SHOP_SLOT_TIMES.includes(timeSlot)) return fail(400, 'Choose a shopping time.');

  const registrations = await loadRegistrations(base44);
  const availability = buildSlotAvailability(registrations, { publicOnly: true });
  if (availability.every(slot => slot.remaining === 0)) {
    return fail(409, 'Every shopping time is now full. Please email the office and we will let you know if a place opens up.');
  }

  const taken = countsBySlot(registrations)[timeSlot] || 0;
  const held = GIFT_SHOP_SLOT_RESERVES[timeSlot] || 0;
  const openPlaces = Math.max(0, GIFT_SHOP_SLOT_CAPACITY - taken - held);
  if (children.length > openPlaces) {
    return fail(409, `That time no longer has enough places left (${openPlaces} remaining). Please choose another time.`);
  }

  const records = registrationRecords({
    guardianName,
    guardianPhone,
    guardianEmail,
    children,
    timeSlot,
    notes: 'General registration',
  });

  const created = await base44.entities.ProgramRegistration.bulkCreate(records);

  return {
    ok: true,
    state: 'registered',
    children: children.map(c => c.child_name),
    time_slot: timeSlot,
    time_label: slotLabel(timeSlot),
    registration_ids: (created || []).map(r => r.id).filter(Boolean),
  };
}

// ---- Wait list ----
// Taken only once every place the family's link can offer is gone: the general
// link counts just the places it may give out, an invitation counts the whole
// event including the places held for invited families and the registrar.
// The order the records are created in is the order families are contacted.

function waitlistChildren(children) {
  return children.map(child => ({
    child_name: child.child_name,
    age_band: child.age_band,
    gift_count: child.gift_count,
    gift_1_recipient: child.gift_1_recipient,
    gift_1_gender: child.gift_1_gender,
    gift_2_recipient: child.gift_2_recipient || null,
    gift_2_gender: child.gift_2_gender || null,
  }));
}

async function alreadyWaiting(base44, phone, email) {
  const rows = await base44.entities.GiftShopWaitlist.filter({ status: { $in: ['waiting', 'contacted'] } });
  return (rows || []).some(row =>
    (phone && normalizePhone(row.guardian_phone) === phone) ||
    (email && normalizeEmail(row.guardian_email) === email)
  );
}

const noPlacesLeft = 'There are still places available — please choose a shopping time and register.';

export async function submitGiftShopWaitlist(base44, { source = 'general', token = '', payload = {}, preview = false } = {}) {
  const guardianName = String(payload?.guardian_name || '').trim();
  if (!guardianName) return fail(400, 'Enter the parent or guardian’s name.');

  const guardianPhone = String(payload?.guardian_phone || '').trim();
  if (!guardianPhone) return fail(400, 'Enter the parent or guardian’s phone number.');

  let invite = null;
  let guardianEmail = String(payload?.guardian_email || '').trim();

  if (source === 'invite') {
    invite = await findInviteByToken(base44, token);
    if (!invite) return fail(404, 'This invitation link was not recognised. Please call the office.');

    const state = inviteState(invite);
    if (state === 'registered') return fail(409, 'This invitation has already been used. Please call the office if you need to change anything.');
    if (state === 'revoked') return fail(403, 'This invitation has been cancelled. Please call the office.');
    if (state === 'expired') return fail(410, 'This invitation has expired. Please call the office.');

    const contact = String(payload?.contact || '').trim();
    if (!contact) return fail(400, 'Enter the email address or phone number this invitation was sent to.');

    const inviteEmail = normalizeEmail(invite.guardian_email);
    const invitePhone = normalizePhone(invite.guardian_phone);
    const typedEmail = normalizeEmail(contact);
    const typedPhone = normalizePhone(contact);
    const contactMatches =
      (inviteEmail && typedEmail === inviteEmail) ||
      (invitePhone && typedPhone.length === 10 && typedPhone === invitePhone);
    if (!contactMatches) {
      return fail(403, 'That email or phone number does not match this invitation. Please use the contact details the invitation was sent to, or call the office.');
    }

    guardianEmail = invite.guardian_email || guardianEmail;

    const slots = buildSlotAvailability(await loadRegistrations(base44));
    if (!slots.every(slot => slot.remaining === 0)) return fail(409, noPlacesLeft);
  } else if (!preview) {
    // The staff test run in the portal preview walks the flow while places
    // remain, so only the real public form is held to this check.
    if (Date.now() > new Date(GIFT_SHOP_GENERAL_CLOSES_AT).getTime()) {
      return fail(410, 'Registration for the Kids Gift Shop has closed. Please email the office.');
    }
    const slots = buildSlotAvailability(await loadRegistrations(base44), { publicOnly: true });
    if (!slots.every(slot => slot.remaining === 0)) return fail(409, noPlacesLeft);
  }

  const parsed = parseChildren(payload?.children, source === 'general' ? GIFT_SHOP_GENERAL_MAX_CHILDREN : Infinity);
  if (!parsed.ok) return parsed;

  if (!preview && await alreadyWaiting(base44, normalizePhone(guardianPhone), normalizeEmail(guardianEmail))) {
    return { ok: true, already: true, children: parsed.children.map(child => child.child_name) };
  }

  await base44.entities.GiftShopWaitlist.create({
    guardian_name: guardianName,
    guardian_phone: guardianPhone,
    guardian_email: guardianEmail || null,
    contact: String(payload?.contact || '').trim() || null,
    source,
    invite_id: invite?.id || null,
    children: waitlistChildren(parsed.children),
    child_count: parsed.children.length,
    status: 'waiting',
    notes: preview
      ? 'Preview test waitlist entry'
      : source === 'invite' ? 'Pre-registration wait list' : 'General registration wait list',
  });

  return { ok: true, already: false, children: parsed.children.map(child => child.child_name) };
}

// ---- Waitlist offers ----
// A place opening up is offered to one waiting family through its own link.
// The link carries the children already filled in on the waitlist, so choosing
// a shopping time registers them exactly as the public form would — the same
// records, the same confirmation email and text, the same check-in code. The
// offer stops working at the moment staff chose when they sent it.

export async function findWaitlistByOfferToken(base44, token) {
  const code = String(token || '').trim();
  if (!code) return null;
  const matches = await base44.entities.GiftShopWaitlist.filter({ offer_token: code });
  return (matches || [])[0] || null;
}

// missing | registered | removed | expired | open
export function waitlistOfferState(row, now) {
  if (!row) return 'missing';
  if (row.status === 'placed') return 'registered';
  if (row.status === 'removed') return 'removed';
  if (!row.offer_token) return 'missing';
  if (row.offer_expires_at && new Date(row.offer_expires_at).getTime() < (now || new Date()).getTime()) return 'expired';
  return 'open';
}

// What the family's own page may see: their children, the deadline, and the
// shopping times that still have room in the whole event.
export async function buildWaitlistOffer(base44, token, now) {
  const row = await findWaitlistByOfferToken(base44, token);
  const state = waitlistOfferState(row, now);
  const slots = state === 'open' ? buildSlotAvailability(await loadRegistrations(base44)) : [];
  const full = slots.length > 0 && slots.every(slot => slot.remaining === 0);
  return {
    state: full ? 'full' : state,
    guardian_name: row?.guardian_name || '',
    expires_at: row?.offer_expires_at || null,
    time_slot: row?.offer_time_slot || '',
    children: (row?.children || []).map(child => ({
      name: child.child_name || '',
      age_band: child.age_band || '',
      gift_count: Number(child.gift_count) === 2 ? 2 : 1,
    })),
    slots: full ? [] : slots,
  };
}

export async function redeemWaitlistOffer(base44, token, payload) {
  const row = await findWaitlistByOfferToken(base44, token);
  if (!row) return fail(404, 'This link was not recognised. Please email the office.');

  const state = waitlistOfferState(row);
  if (state === 'registered') return fail(409, 'Your family is already registered. Please email the office if you need to change anything.');
  if (state === 'removed') return fail(410, 'Your family has been taken off the waitlist. Please email the office if that was a mistake.');
  if (state === 'expired') return fail(410, 'This offer has expired. Please email the office and we will let you know what is still available.');

  const children = (row.children || []).map(child => ({ ...child }));
  if (!children.length) return fail(409, 'There are no children on this waitlist entry. Please email the office.');

  const timeSlot = String(payload?.time_slot || '');
  if (!GIFT_SHOP_SLOT_TIMES.includes(timeSlot)) return fail(400, 'Choose a shopping time.');

  const registrations = await loadRegistrations(base44);
  const taken = countsBySlot(registrations)[timeSlot] || 0;
  if (taken + children.length > GIFT_SHOP_SLOT_CAPACITY) {
    return fail(409, `That time no longer has enough places left (${Math.max(0, GIFT_SHOP_SLOT_CAPACITY - taken)} remaining). Please choose another time.`);
  }

  const records = registrationRecords({
    guardianName: String(row.guardian_name || '').trim(),
    guardianPhone: String(row.guardian_phone || '').trim(),
    guardianEmail: row.guardian_email || null,
    children,
    timeSlot,
    notes: 'Waitlist offer',
  });

  const created = await base44.entities.ProgramRegistration.bulkCreate(records);
  const registrationIds = (created || []).map(r => r.id).filter(Boolean);

  await base44.entities.GiftShopWaitlist.update(row.id, {
    status: 'placed',
    offer_time_slot: timeSlot,
    offer_used_at: new Date().toISOString(),
    registration_ids: registrationIds,
  });

  return {
    ok: true,
    state: 'registered',
    children: children.map(c => c.child_name),
    time_slot: timeSlot,
    time_label: slotLabel(timeSlot),
    registration_ids: registrationIds,
  };
}

// "Remove me from waitlist" — the place goes to the next family in line.
export async function removeWaitlistOffer(base44, token) {
  const row = await findWaitlistByOfferToken(base44, token);
  if (!row) return fail(404, 'This link was not recognised. Please email the office.');
  if (row.status === 'placed') return fail(409, 'Your family is already registered. Please email the office if you need to change anything.');

  await base44.entities.GiftShopWaitlist.update(row.id, {
    status: 'removed',
    offer_removed_at: new Date().toISOString(),
  });

  return { ok: true, guardian_name: row.guardian_name || '' };
}