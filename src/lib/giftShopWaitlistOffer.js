import moment from 'moment';

// The message staff send a waiting family when a place opens up. The link is
// added by the app when the text goes out, so it can never be mistyped or left
// out of the message.

// The deadline as it reads in the text: Sunday, December 7 at 5:00 PM.
export const offerExpiryLabel = (value) =>
  value ? moment(value).format('dddd, MMMM D [at] h:mm A') : '';

// A day from now, on the hour — the starting point staff adjust before sending.
export const defaultOfferExpiry = () =>
  moment().add(24, 'hours').startOf('hour').format('YYYY-MM-DDTHH:mm');

export const waitlistOfferMessage = ({ guardian_name, expires_at }) => {
  const first = String(guardian_name || '').trim().split(/\s+/)[0];
  const deadline = offerExpiryLabel(expires_at);
  return `Hi ${first || 'there'}, spaces have become available for the Kids Gift Shop. If you would like to register for these spaces, please select from the available time slot(s) in the link below. If you are no longer interested, please select "remove me from waitlist". Due to the waitlist volume, you will have until ${deadline} to register.`;
};

// The same text with the family's own link on the end, exactly as it is sent.
export const waitlistOfferText = ({ body, link }) => `${String(body || '').trim()}\n\n${link}`;