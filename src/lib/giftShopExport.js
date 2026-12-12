import moment from 'moment';
import { inviteLink, inviteDisplayStatus, INVITE_STATUS_META } from '@/lib/giftShopInvites';
import {
  giftShopSlotLabel,
  giftShopAgeBandLabel,
  giftShopRecipientLabel,
  giftShopAsksGiftGender,
  giftShopGenderLabel,
  giftShopChildFullName,
  groupGiftShopFamilies,
} from '@/lib/giftShopFamilies';

// CSV downloads for the Kids Gift Shop lists. One place, so every list exports
// the same way and a name with a comma or a quote still reads correctly.
const cell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export function downloadCsv(name, header, rows) {
  const csv = [header, ...rows].map(row => row.map(cell).join(',')).join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${name}-${moment().format('YYYY-MM-DD')}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

const dateTime = (value) => (value ? moment(value).format('YYYY-MM-DD h:mm a') : '');
const giftText = (recipient, gender) => {
  const who = giftShopRecipientLabel(recipient);
  if (!who) return '';
  return giftShopAsksGiftGender(recipient) ? `${who} (${giftShopGenderLabel(gender)})` : who;
};

const statusLabel = (value) => (value
  ? String(value).replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase())
  : '');

const childCountLabel = (count) => `${count} ${count === 1 ? 'child' : 'children'}`;
const familyCountLabel = (count) => `${count} ${count === 1 ? 'family' : 'families'}`;

// The registration list, laid out the way it is worked at the door: a banner for
// each shopping time, then one block per family, then one row per child. Blank
// rows keep the blocks apart so a slot or a family is never lost in the page.
export function downloadRegistrations(registrations) {
  const active = (registrations || []).filter(r => !['declined', 'withdrawn'].includes(r.status));
  const families = groupGiftShopFamilies(active);
  const slotValues = [...new Set(families.map(f => f.time_slot || ''))]
    .sort((a, b) => a.localeCompare(b));
  const childCount = (family) => (family.children || []).length;
  const slotChildren = (slot) => families
    .filter(f => (f.time_slot || '') === slot)
    .reduce((sum, f) => sum + childCount(f), 0);

  const title = ['Kids Gift Shop — Registered Children'];
  const generated = [`Downloaded ${moment().format('MMMM D, YYYY h:mm a')}`];
  const columns = [
    'Shopping Time', 'Guardian', 'Guardian Phone', 'Guardian Email',
    'Child', 'Age Group', 'Gifts Requested', 'Gift 1 For', 'Gift 2 For',
    'Check-In Code', 'Registration Status', 'Checked In', 'Registered On',
  ];

  const rows = [generated, [], columns, []];

  slotValues.forEach((slot) => {
    const slotFamilies = families
      .filter(f => (f.time_slot || '') === slot)
      .sort((a, b) => String(a.guardian_name || '').localeCompare(String(b.guardian_name || '')));
    rows.push([
      `SHOPPING TIME — ${giftShopSlotLabel(slot)}`,
      childCountLabel(slotChildren(slot)),
      familyCountLabel(slotFamilies.length),
    ]);
    rows.push([]);

    slotFamilies.forEach((family, familyIndex) => {
      const children = [...(family.children || [])]
        .sort((a, b) => giftShopChildFullName(a).localeCompare(giftShopChildFullName(b)));
      const checkedIn = children.filter(c => c.checked_in).length;
      const code = children.find(c => c.checkin_code)?.checkin_code || '';
      rows.push([
        `FAMILY ${familyIndex + 1} OF ${slotFamilies.length}`,
        family.guardian_name || '',
        family.guardian_phone || '',
        family.guardian_email || '',
        childCountLabel(children.length),
        '',
        '',
        '',
        '',
        code,
        checkedIn === children.length ? 'All checked in' : `${checkedIn} of ${children.length} checked in`,
        '',
        '',
      ]);
      children.forEach((r) => {
        rows.push([
          giftShopSlotLabel(r.time_slot),
          r.parent_guardian_name || family.guardian_name || '',
          r.parent_guardian_phone || family.guardian_phone || '',
          r.parent_guardian_email || family.guardian_email || '',
          giftShopChildFullName(r),
          giftShopAgeBandLabel(r.child_age_band),
          Number(r.gift_count) === 2 ? 2 : 1,
          giftText(r.gift_1_recipient, r.gift_1_gender),
          Number(r.gift_count) === 2 ? giftText(r.gift_2_recipient, r.gift_2_gender) : '',
          r.checkin_code || '',
          statusLabel(r.status),
          r.checked_in ? 'Yes' : 'No',
          dateTime(r.created_date),
        ]);
      });
      rows.push([]);
    });
  });

  downloadCsv('kids-gift-shop-registrations', title, rows);
}

export function downloadWaitlist(rows) {
  const header = [
    'Place in line', 'Guardian', 'Phone', 'Email', 'Came through',
    'Children', 'Child names', 'Status', 'Offer sent', 'Offer expires', 'Joined',
  ];
  const list = [...(rows || [])]
    .sort((a, b) => String(a.created_date || '').localeCompare(String(b.created_date || '')))
    .map((row, index) => [
      index + 1,
      row.guardian_name || '',
      row.guardian_phone || '',
      row.guardian_email || '',
      row.source === 'invite' ? 'Pre-registration link' : 'Public link',
      row.child_count || (row.children || []).length,
      (row.children || []).map(c => c.child_name).filter(Boolean).join('; '),
      row.status || '',
      dateTime(row.offer_sent_at),
      dateTime(row.offer_expires_at),
      dateTime(row.created_date),
    ]);
  downloadCsv('kids-gift-shop-waitlist', header, list);
}

// Every invitation, whatever its status, with the link so a printed or emailed
// copy can always be recreated.
export function downloadInvites(invites) {
  const header = [
    'Guardian', 'Email', 'Phone', 'Status', 'Link',
    'Emailed', 'Texted', 'Expires', 'Registered', 'Shopping time', 'Children registered',
  ];
  const rows = [...(invites || [])]
    .sort((a, b) => String(a.guardian_name || '').localeCompare(String(b.guardian_name || '')))
    .map(invite => [
      invite.guardian_name || '',
      invite.guardian_email || '',
      invite.guardian_phone || '',
      INVITE_STATUS_META[inviteDisplayStatus(invite)]?.label || inviteDisplayStatus(invite),
      inviteLink(invite.token),
      dateTime(invite.emailed_at),
      dateTime(invite.texted_at),
      dateTime(invite.expires_at),
      dateTime(invite.used_at),
      invite.time_slot || '',
      invite.registered_summary || '',
    ]);
  downloadCsv('kids-gift-shop-pre-registration-links', header, rows);
}