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
import { downloadStyledXlsx, XLSX_STYLE } from '@/lib/xlsxWriter';

// Downloads for the Kids Gift Shop lists. One place, so every list exports the
// same way and a name with a comma or a quote still reads correctly.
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

const REGISTRATION_COLUMNS = [
  'Guardian', 'Guardian Phone', 'Guardian Email', 'Child', 'Age Group',
  'Gifts Requested', 'Gift 1 For', 'Gift 2 For', 'Check-In Code',
  'Registration Status', 'Checked In', 'Registered On',
];

const REGISTRATION_WIDTHS = [26, 16, 30, 24, 12, 9, 16, 16, 15, 14, 11, 19];

const blank = (style) => ({ value: '', style });
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

// The registration list as a formatted spreadsheet: a shopping-time band, then
// every family under it — the guardian's own heading row, its children beneath,
// and a green tick on the families already signed in.
export async function downloadRegistrations(registrations) {
  const active = (registrations || []).filter(r => !['declined', 'withdrawn'].includes(r.status));
  const families = groupGiftShopFamilies(active);
  const slotValues = [...new Set(families.map(f => f.time_slot || ''))]
    .sort((a, b) => a.localeCompare(b));

  const rows = [];
  const merges = [];
  const push = (row) => {
    rows.push(row);
    return rows.length;
  };

  const titleRow = push({
    height: 30,
    cells: [{ value: 'Kids Gift Shop — Registered Children', style: XLSX_STYLE.TITLE }],
  });
  merges.push(`A${titleRow}:L${titleRow}`);

  push({
    height: 18,
    cells: [{
      value: `Downloaded ${moment().format('MMMM D, YYYY h:mm a')}  ·  ${plural(active.length, 'child', 'children')} in ${plural(families.length, 'family', 'families')} across ${plural(slotValues.length, 'shopping time', 'shopping times')}`,
      style: XLSX_STYLE.SUBTITLE,
    }],
  });
  push({ height: 8, cells: [] });

  slotValues.forEach((slot, slotIndex) => {
    const slotFamilies = families
      .filter(f => (f.time_slot || '') === slot)
      .sort((a, b) => String(a.guardian_name || '').localeCompare(String(b.guardian_name || '')));
    const slotChildren = slotFamilies.reduce((sum, f) => sum + (f.children || []).length, 0);

    if (slotIndex > 0) push({ height: 14, cells: [] });

    const bandRow = push({
      height: 26,
      cells: [{
        value: `${giftShopSlotLabel(slot)}      ${plural(slotChildren, 'child', 'children')} · ${plural(slotFamilies.length, 'family', 'families')}`,
        style: XLSX_STYLE.SLOT_BAND,
      }],
    });
    merges.push(`A${bandRow}:L${bandRow}`);

    push({
      height: 28,
      cells: REGISTRATION_COLUMNS.map(label => ({ value: label, style: XLSX_STYLE.COLUMN_HEADER })),
    });

    slotFamilies.forEach((family) => {
      const children = [...(family.children || [])]
        .sort((a, b) => giftShopChildFullName(a).localeCompare(giftShopChildFullName(b)));
      const checkedIn = children.filter(c => c.checked_in).length;
      const allIn = children.length > 0 && checkedIn === children.length;

      push({
        height: 20,
        cells: [
          { value: family.guardian_name || '', style: XLSX_STYLE.FAMILY_HEADING },
          { value: family.guardian_phone || '', style: XLSX_STYLE.FAMILY_CELL },
          { value: family.guardian_email || '', style: XLSX_STYLE.FAMILY_CELL },
          { value: plural(children.length, 'child', 'children'), style: XLSX_STYLE.FAMILY_CELL },
          blank(XLSX_STYLE.FAMILY_CELL),
          blank(XLSX_STYLE.FAMILY_CELL),
          blank(XLSX_STYLE.FAMILY_CELL),
          blank(XLSX_STYLE.FAMILY_CELL),
          blank(XLSX_STYLE.FAMILY_CELL),
          blank(XLSX_STYLE.FAMILY_CELL),
          {
            value: allIn ? 'All checked in' : `${checkedIn} of ${children.length} checked in`,
            style: allIn ? XLSX_STYLE.FAMILY_DONE : XLSX_STYLE.FAMILY_CELL,
          },
          blank(XLSX_STYLE.FAMILY_CELL),
        ],
      });

      children.forEach((r) => {
        push({
          height: 18,
          cells: [
            blank(XLSX_STYLE.CELL),
            blank(XLSX_STYLE.CELL),
            blank(XLSX_STYLE.CELL),
            { value: giftShopChildFullName(r), style: XLSX_STYLE.CELL_STRONG },
            { value: giftShopAgeBandLabel(r.child_age_band), style: XLSX_STYLE.CELL_CENTER },
            { value: Number(r.gift_count) === 2 ? 2 : 1, style: XLSX_STYLE.CELL_CENTER },
            { value: giftText(r.gift_1_recipient, r.gift_1_gender), style: XLSX_STYLE.CELL },
            {
              value: Number(r.gift_count) === 2 ? giftText(r.gift_2_recipient, r.gift_2_gender) : '',
              style: XLSX_STYLE.CELL,
            },
            { value: r.checkin_code || '', style: XLSX_STYLE.CELL_CENTER },
            { value: statusLabel(r.status), style: XLSX_STYLE.CELL_CENTER },
            {
              value: r.checked_in ? 'Yes' : 'No',
              style: r.checked_in ? XLSX_STYLE.CELL_YES : XLSX_STYLE.CELL_MUTED,
            },
            { value: dateTime(r.created_date), style: XLSX_STYLE.CELL_CENTER },
          ],
        });
      });

      push({ height: 6, cells: [] });
    });
  });

  await downloadStyledXlsx({
    fileName: `kids-gift-shop-registrations-${moment().format('YYYY-MM-DD')}.xlsx`,
    sheetName: 'Registrations',
    columns: REGISTRATION_WIDTHS,
    rows,
    merges,
  });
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