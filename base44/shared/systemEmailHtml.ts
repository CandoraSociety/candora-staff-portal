// Branded HTML for the emails that leave through the shared Candora mailbox.
//
// The app's own email service renders the MJML templates in base44/emails. A
// mailbox can only be handed a finished message, so the same wording is written
// out here — same gold header band, same cards, same footer as the templates —
// and the template stays as the fallback when no mailbox is connected.

const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export const paragraph = (text, { muted = false, size = 16 } = {}) => (text
  ? `<p style="margin:0 0 14px;font-size:${size}px;line-height:1.65;color:${muted ? '#626784' : '#080c21'};font-family:Arial,sans-serif;">${esc(text)}</p>`
  : '');

export const card = (label, value) => `
  <td style="padding:0 6px 14px;vertical-align:top;width:50%;">
    <div style="border:1px solid #dadce7;border-radius:10px;padding:16px 18px;background:#ffffff;">
      <p style="margin:0 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:700;color:#0a0f29;font-family:Arial,sans-serif;">${esc(label)}</p>
      <p style="margin:0;font-size:18px;line-height:1.3;font-weight:700;color:#080c21;font-family:Arial,sans-serif;">${esc(value)}</p>
    </div>
  </td>`;

export const cardRow = (...cards) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cards.filter(Boolean).join('')}</tr></table>`;

export const note = (title, text) => (text
  ? `<div style="background:#fffbeb;border-radius:10px;padding:18px 20px;margin:0 0 14px;">
      ${title ? `<p style="margin:0 0 8px;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:700;color:#0a0f29;font-family:Arial,sans-serif;">${esc(title)}</p>` : ''}
      <p style="margin:0;font-size:15px;line-height:1.6;color:#080c21;font-family:Arial,sans-serif;">${esc(text)}</p>
    </div>`
  : '');

export const button = (label, url) => (url
  ? `<p style="margin:0 0 18px;"><a href="${esc(url)}" style="display:inline-block;background:#0a0f29;color:#fccf03;font-size:15px;font-weight:700;text-decoration:none;padding:14px 30px;border-radius:10px;font-family:Arial,sans-serif;">${esc(label)}</a></p>`
  : '');

const image = (url, alt) => (url
  ? `<img src="${esc(url)}" alt="${esc(alt || '')}" style="display:block;width:100%;max-width:528px;border-radius:10px;margin:0 0 16px;" />`
  : '');

const quote = (text) => (text
  ? `<div style="border-left:4px solid #fccf03;padding:4px 0 4px 16px;margin:0 0 16px;">
      <p style="margin:0;font-size:16px;line-height:1.6;font-style:italic;color:#080c21;font-family:Arial,sans-serif;">${esc(text)}</p>
    </div>`
  : '');

export function shell({ heading, subheading = '', body = '', footerNote = '' }) {
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#f9fafb;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;">
  <tr><td align="center" style="padding:28px 12px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff;border-radius:10px;overflow:hidden;">

      <tr><td style="background:#fccf03;padding:20px 36px;text-align:center;">
        <p style="margin:0;font-size:12px;letter-spacing:4px;text-transform:uppercase;font-weight:700;color:#0a0f29;font-family:Arial,sans-serif;">Candora 360</p>
      </td></tr>

      <tr><td style="background:#fccf03;padding:34px 36px 36px;">
        <h1 style="margin:0 0 12px;font-size:30px;line-height:1.15;font-weight:800;color:#0a0f29;font-family:Arial,sans-serif;">${esc(heading)}</h1>
        ${subheading ? `<p style="margin:0;font-size:16px;line-height:1.6;color:#0a0f29;font-family:Arial,sans-serif;">${esc(subheading)}</p>` : ''}
      </td></tr>

      <tr><td style="padding:32px 30px 10px;">${body}</td></tr>

      <tr><td style="padding:0 36px 22px;">
        <p style="margin:0;font-size:13px;line-height:1.6;color:#626784;font-family:Arial,sans-serif;">${esc(footerNote)}</p>
      </td></tr>

      <tr><td style="background:#fccf03;padding:22px 36px;text-align:center;">
        <p style="margin:0;font-size:15px;font-weight:700;color:#0a0f29;font-family:Arial,sans-serif;">Candora Society</p>
      </td></tr>

    </table>
  </td></tr>
</table>
</body></html>`;
}

const replyNote = (contactEmail) => `Please do not reply to this email — the inbox is not monitored.${
  contactEmail ? ` If you have a question, email ${contactEmail}.` : ''
}`;

// Thank-you for a confirmed online gift, with the tax receipt attached.
export function donationThankYouHtml(v) {
  return shell({
    heading: `Thank you, ${v.first_name || 'friend'}!`,
    subheading: `Your ${v.gift_label || 'gift'} to ${v.campaign_name || 'Candora Society'} was received with thanks.`,
    body: [
      cardRow(card('Amount', v.amount), card('Date', v.gift_date)),
      paragraph(v.frequency_line),
      note(v.receipt_heading, v.receipt_line),
      paragraph(`Candora Society is a registered charity. Registration no. ${v.charity_number || ''}`, { muted: true, size: 13 }),
      button('Visit Candora Society', v.campaign_url),
    ].join(''),
    footerNote: replyNote(v.contact_email),
  });
}

// One consolidated receipt a year for a monthly supporter.
export function annualReceiptHtml(v) {
  return shell({
    heading: `Your ${v.year} tax receipt, ${v.first_name || 'friend'}`,
    subheading: 'Your consolidated receipt for this year\'s monthly gifts is attached to this email.',
    body: [
      cardRow(card('Total given', v.total), card('Monthly gifts', v.gift_count)),
      cardRow(card('Receipt number', v.receipt_number), card('Date issued', v.receipt_date)),
      note('Keep this for your records', 'This one receipt covers every monthly gift you made during the year. No goods or services were provided in exchange for them.'),
      paragraph(`Candora Society is a registered charity. Registration no. ${v.charity_number || ''}`, { muted: true, size: 13 }),
      button('Visit Candora Society', v.campaign_url),
    ].join(''),
    footerNote: replyNote(v.contact_email),
  });
}

// The greeting card a supporter sent, to the person it is for.
export function giftCardHtml(v) {
  return shell({
    heading: `A gift for you, ${v.recipient_name || 'friend'}`,
    subheading: `${v.donor_line || 'Someone who cares about you'} made a gift to Candora Society in your honour.`,
    body: [
      image(v.card_image_url, v.gift_line || 'Candora Society gift card'),
      quote(v.greeting),
      paragraph(v.gift_line, { size: 17 }),
      paragraph(v.pillar_line, { muted: true, size: 14 }),
      paragraph(v.gift_description),
      v.donation_selection ? paragraph(`Gift: ${v.donation_selection}`, { muted: true, size: 14 }) : '',
      button('Open your card', v.card_link),
      paragraph('You can print the card from the link above.', { muted: true, size: 13 }),
    ].join(''),
    footerNote: 'This card was sent through Candora Society. Please do not reply to this email.',
  });
}

// The supporter's own copy of the card they sent.
export function giftCardDonorCopyHtml(v) {
  return shell({
    heading: `Your card to ${v.recipient_name || 'your recipient'}`,
    subheading: v.sent_line || 'Here is a copy of the card you sent.',
    body: [
      image(v.card_image_url, v.gift_line || 'Candora Society gift card'),
      quote(v.greeting),
      paragraph(v.gift_line, { size: 17 }),
      paragraph(v.gift_description),
      v.donation_selection ? paragraph(`Gift: ${v.donation_selection}`, { muted: true, size: 14 }) : '',
      button('Open the card', v.card_link),
      note('Keep this copy', 'If the recipient did not receive their card, this copy is yours to print or forward.'),
    ].join(''),
    footerNote: 'Please do not reply to this email. For anything about your gift, contact Candora Society directly.',
  });
}