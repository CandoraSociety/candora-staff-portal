import moment from 'moment';
import { inviteLink, inviteDisplayStatus, INVITE_STATUS_META } from '@/lib/giftShopInvites';
import {
  giftShopSlotLabel,
  giftShopAgeBandLabel,
  giftShopRecipientLabel,
  giftShopAsksGiftGender,
  giftShopGenderLabel,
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

// One row per registered child, so a family with siblings fills several rows.
export function downloadRegistrations(registrations) {
  const header = [
    'Shopping time', 'Guardian', 'Guardian phone', 'Guardian email',
    'Child', 'Age band', 'Gifts', 'Gift 1', 'Gift 2',
    'Check-in code', 'Status', 'Registered', 'Checked in',
  ];
  const rows = [...(registrations || [])]
    .sort((a, b) => (a.time_slot || '').localeCompare(b.time_slot || '')
      || String(a.parent_guardian_name || '').localeCompare(String(b.parent_guardian_name || '')))
    .map(r => [
      giftShopSlotLabel(r.time_slot),
      r.parent_guardian_name || '',
      r.parent_guardian_phone || '',
      r.parent_guardian_email || '',
      r.child_name || '',
      giftShopAgeBandLabel(r.child_age_band),
      Number(r.gift_count) === 2 ? 2 : 1,
      giftText(r.gift_1_recipient, r.gift_1_gender),
      Number(r.gift_count) === 2 ? giftText(r.gift_2_recipient, r.gift_2_gender) : '',
      r.checkin_code || '',
      r.status || '',
      dateTime(r.created_date),
      r.checked_in ? 'Yes' : 'No',
    ]);
  downloadCsv('kids-gift-shop-registrations', header, rows);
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