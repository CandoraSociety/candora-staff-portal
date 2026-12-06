// Client-side helpers for the Kids Gift Shop private pre-registration links.

// 32 hex characters — unguessable enough that a link cannot be found by
// guessing, and short enough to survive being copied out of a text message.
export const newInviteToken = () => {
  const raw = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}${Math.random()}${Math.random()}`;
  return raw.replace(/[^a-zA-Z0-9]/g, '');
};

// The form lives on its own standalone page, served outside the portal, so the
// link never opens Candora 360 itself.
export const PUBLIC_APP_ORIGIN = 'https://candora-360.base44.app';

export const inviteLink = (token) => `${PUBLIC_APP_ORIGIN}/functions/giftShopInviteForm?token=${token}`;

// The general registration form — the same page with no invitation attached.
// Anyone can open it, as often as their family needs, until December 9th or
// until every shopping time is full.
export const generalRegistrationLink = (origin) =>
  `${origin || PUBLIC_APP_ORIGIN}/functions/giftShopRegistration`;

// A waiting family's own offer page — the link staff text them when a place
// opens up. It only works until the deadline staff chose.
export const waitlistOfferLink = (token) =>
  `${PUBLIC_APP_ORIGIN}/functions/giftShopWaitlistOffer?token=${token}`;

// How a family is identified for its message history — its phone number when
// it has one, otherwise its email address. The same key is used on the
// Registration, Check-In and Pre-registration tabs, so one family keeps one
// history wherever the desk messages it from.
export const familyMessageKey = ({ guardian_phone, guardian_email } = {}) => {
  const phone = String(guardian_phone || '').replace(/\D/g, '').slice(-10);
  if (phone.length === 10) return `p:${phone}`;
  const email = String(guardian_email || '').trim().toLowerCase();
  return email ? `e:${email}` : '';
};

export const INVITE_STATUS_META = {
  invited: { label: 'Link open', className: 'bg-amber-100 text-amber-800' },
  registered: { label: 'Registered', className: 'bg-green-100 text-green-800' },
  revoked: { label: 'Cancelled', className: 'bg-muted text-muted-foreground' },
  expired: { label: 'Expired', className: 'bg-muted text-muted-foreground' },
};

export const inviteDisplayStatus = (invite) => {
  if (invite?.status === 'invited' && invite?.expires_at && new Date(invite.expires_at) < new Date()) {
    return 'expired';
  }
  return invite?.status || 'invited';
};

// Whether the family has already been sent its invitation, on either channel.
// The invitation is only ever sent once: staff can add more families and press
// Send invitations again without anyone receiving it twice.
export const inviteWasSent = (invite) => Boolean(invite?.emailed_at || invite?.texted_at);

// Pre-registration closes on December 7, when registration opens to everyone
// else. Once that date has passed, the next December 7 is used.
export const defaultExpiryDate = () => {
  const now = new Date();
  const year = now.getMonth() === 11 && now.getDate() > 7 ? now.getFullYear() + 1 : now.getFullYear();
  return `${year}-12-07`;
};

// Bulk paste: one family per line — name, email, phone.
// Accepts commas, tabs or pipes, and skips a header row.
export function parseInviteLines(text) {
  return String(text || '')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const separator = line.includes('\t') ? '\t' : line.includes('|') ? '|' : ',';
      return line.split(separator).map(part => part.trim());
    })
    .filter(cells => !/^name$/i.test(cells[0] || ''))
    .map(cells => ({
      guardian_name: cells[0] || '',
      guardian_email: cells[1] || '',
      guardian_phone: cells[2] || '',
    }))
    .filter(row => row.guardian_name && (row.guardian_email || row.guardian_phone));
}