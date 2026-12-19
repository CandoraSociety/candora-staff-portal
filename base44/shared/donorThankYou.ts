import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';
import { secrets } from 'base44:runtime';
import { sendSystemEmail } from './systemMail.ts';
import { donationThankYouHtml, annualReceiptHtml } from './systemEmailHtml.ts';
import { recordDonorCommunication, loadConsentsForDonors, communicationEligibility } from './donorCommunications.ts';
import { orgTodayString } from './donorHelpers.ts';

// A tax receipt is issued automatically for a gift of this amount or more.
// Smaller gifts still get the thank-you email and text, with a line saying
// receipts are issued from this amount up.
export const RECEIPT_MINIMUM = 20;

const SMS_FROM = '+15877142554';
const FALLBACK = {
  orgName: 'Candora Society',
  address: '#262, 3210 - 118 Avenue, Edmonton, Alberta',
  email: 'info@candorasociety.com',
  phone: '780.474.5011',
  charityNumber: '133583120RR0001',
};

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 54;

const NAVY = rgb(0.039, 0.059, 0.161);
const GOLD = rgb(0.988, 0.812, 0.012);
const INK = rgb(0.031, 0.047, 0.129);
const MUTED = rgb(0.384, 0.404, 0.518);
const HAIR = rgb(0.855, 0.863, 0.906);
const TINT = rgb(0.976, 0.98, 0.984);

export function formatMoney(value) {
  return `$${(Number(value) || 0).toFixed(2)}`;
}

function longDate(value) {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-CA', { month: 'long', day: 'numeric', year: 'numeric' });
}

function firstNameOf(name) {
  return String(name || '').trim().split(/\s+/)[0] || 'friend';
}

function clip(text, max) {
  const clean = String(text || '');
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

// When the supporter made their gift in someone's honour, the thank-you says
// what happens to the card: it goes out straight away, or on the day and time
// the supporter chose, read in the organization's own time zone.
function giftTimingLine(gift) {
  const name = String(gift?.recipient_name || '').trim();
  if (!name) return '';
  const at = gift?.deliver_at ? new Date(gift.deliver_at) : null;
  if (!at || Number.isNaN(at.getTime()) || at.getTime() <= Date.now() + 60000) {
    return `${name} will receive their e-card immediately.`;
  }
  const when = at.toLocaleString('en-CA', {
    timeZone: 'America/Edmonton',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${name} will receive their e-card on ${when}.`;
}

function toBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

// The receipt is drawn here rather than in the browser, so the file attached to
// the email is the same document whatever device the supporter gave from.
export async function buildReceiptPdf(gift) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([PAGE_W, PAGE_H]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);

  const rightText = (text, y, size, font, color) => {
    const width = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: PAGE_W - MARGIN - width, y, size, font, color });
  };

  // Header band with the organization's long-form logo.
  page.drawRectangle({ x: 0, y: PAGE_H - 112, width: PAGE_W, height: 112, color: NAVY });
  page.drawRectangle({ x: 0, y: PAGE_H - 116, width: PAGE_W, height: 4, color: GOLD });

  let drewLogo = false;
  if (gift.logoBytes) {
    try {
      const logo = await pdf.embedPng(gift.logoBytes);
      const width = 200;
      const height = (logo.height / logo.width) * width;
      page.drawImage(logo, {
        x: MARGIN,
        y: PAGE_H - 56 - height / 2,
        width,
        height,
      });
      drewLogo = true;
    } catch (error) {
      console.log('donorThankYou: logo could not be embedded', error.message);
    }
  }
  if (!drewLogo) {
    page.drawText('CANDORA', { x: MARGIN, y: PAGE_H - 62, size: 24, font: bold, color: GOLD });
  }

  rightText('OFFICIAL DONATION RECEIPT', PAGE_H - 52, 12, bold, rgb(1, 1, 1));
  rightText('Tax receipt for a charitable gift', PAGE_H - 70, 9, regular, rgb(0.72, 0.76, 0.85));

  let y = PAGE_H - 156;
  page.drawText('RECEIPT NUMBER', { x: MARGIN, y, size: 7.5, font: bold, color: MUTED });
  rightText('DATE ISSUED', y, 7.5, bold, MUTED);
  y -= 20;
  page.drawText(gift.receiptNumber, { x: MARGIN, y, size: 15, font: bold, color: INK });
  rightText(longDate(gift.receiptDate), y, 11, regular, INK);

  y -= 26;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 1, color: HAIR });

  y -= 30;
  page.drawText('RECEIVED WITH THANKS FROM', { x: MARGIN, y, size: 7.5, font: bold, color: MUTED });
  y -= 22;
  page.drawText(clip(gift.donorName || 'Supporter', 52), { x: MARGIN, y, size: 18, font: bold, color: INK });
  if (gift.donorEmail) {
    y -= 16;
    page.drawText(clip(gift.donorEmail, 70), { x: MARGIN, y, size: 10, font: regular, color: MUTED });
  }

  // Gift summary block.
  y -= 34;
  const boxHeight = 132;
  page.drawRectangle({
    x: MARGIN,
    y: y - boxHeight,
    width: PAGE_W - MARGIN * 2,
    height: boxHeight,
    color: TINT,
    borderColor: HAIR,
    borderWidth: 1,
  });

  let rowY = y - 26;
  const row = (label, value) => {
    page.drawText(label, { x: MARGIN + 18, y: rowY, size: 9, font: regular, color: MUTED });
    const width = regular.widthOfTextAtSize(value, 10.5);
    page.drawText(value, {
      x: PAGE_W - MARGIN - 18 - width,
      y: rowY,
      size: 10.5,
      font: regular,
      color: INK,
    });
    rowY -= 22;
  };
  row('Date of gift', longDate(gift.giftDate));
  row('Gift', clip(gift.giftLabel || 'Donation', 52));
  row('Designated to', clip(gift.campaignName || 'General fund', 52));
  row('Payment method', 'Credit card');

  page.drawLine({
    start: { x: MARGIN + 18, y: rowY + 8 },
    end: { x: PAGE_W - MARGIN - 18, y: rowY + 8 },
    thickness: 1,
    color: HAIR,
  });
  rowY -= 6;
  page.drawText('TOTAL CHARITABLE GIFT', { x: MARGIN + 18, y: rowY, size: 8.5, font: bold, color: MUTED });
  const totalWidth = bold.widthOfTextAtSize(formatMoney(gift.amount), 16);
  page.drawText(formatMoney(gift.amount), {
    x: PAGE_W - MARGIN - 18 - totalWidth,
    y: rowY - 4,
    size: 16,
    font: bold,
    color: INK,
  });

  let noteY = y - boxHeight - 34;
  page.drawText(
    'This receipt is for a charitable gift. No goods or services were provided in exchange for it.',
    { x: MARGIN, y: noteY, size: 9.5, font: regular, color: INK },
  );
  noteY -= 16;
  page.drawText(
    `Candora Society is a registered charity. Registration no. ${gift.charityNumber}`,
    { x: MARGIN, y: noteY, size: 9.5, font: regular, color: INK },
  );
  if (gift.monthly) {
    noteY -= 16;
    page.drawText(
      'This receipt covers one monthly gift. A receipt is issued for each monthly gift received.',
      { x: MARGIN, y: noteY, size: 9.5, font: regular, color: MUTED },
    );
  }

  // Footer.
  page.drawLine({ start: { x: MARGIN, y: 132 }, end: { x: PAGE_W - MARGIN, y: 132 }, thickness: 1, color: HAIR });
  page.drawText('CANDORA SOCIETY', { x: MARGIN, y: 112, size: 8, font: bold, color: MUTED });
  page.drawText(clip(gift.address, 70), { x: MARGIN, y: 98, size: 9, font: regular, color: MUTED });
  page.drawText(`${gift.orgEmail}  ·  ${gift.orgPhone}`, { x: MARGIN, y: 84, size: 9, font: regular, color: MUTED });
  rightText('Keep this receipt for your tax records', 98, 8.5, regular, MUTED);

  return pdf.save();
}

// Receipt numbers run in one sequence per calendar year, e.g. 2026-0007.
async function nextReceiptNumber(base44, giftDate) {
  const year = new Date(`${String(giftDate || new Date().toISOString().slice(0, 10))}T12:00:00`).getFullYear();
  let used = 0;
  try {
    used = await base44.asServiceRole.entities.Donation.count({
      receipt_issued: true,
      receipt_number: { $regex: `^${year}-` },
    });
  } catch (error) {
    const { items } = await base44.asServiceRole.entities.Donation.filter(
      { receipt_issued: true, receipt_number: { $regex: `^${year}-` } },
      { limit: 500 },
    );
    used = (items || []).length;
  }
  return `${year}-${String((Number(used) || 0) + 1).padStart(4, '0')}`;
}

async function loadBranding(base44) {
  let settings = null;
  try {
    const page = await base44.asServiceRole.entities.WebsiteSettings.list({ limit: 1 });
    settings = (page.items || [])[0] || null;
  } catch (error) {
    console.log('donorThankYou: site settings unavailable', error.message);
  }

  let logoBytes = null;
  const logoUrl = settings?.logo_url || 'https://base44.app/api/apps/6a249282cb496579542673b7/files/mp/public/6a249282cb496579542673b7/5625645f1_LongFormLogo.png';
  try {
    const res = await fetch(logoUrl, { signal: AbortSignal.timeout(8000) });
    if (res.ok) logoBytes = new Uint8Array(await res.arrayBuffer());
  } catch (error) {
    console.log('donorThankYou: logo unavailable', error.message);
  }

  return {
    logoBytes,
    charityNumber: settings?.charity_number || FALLBACK.charityNumber,
    address: settings?.contact_address || FALLBACK.address,
    orgEmail: settings?.contact_email || FALLBACK.email,
    orgPhone: settings?.contact_phone || FALLBACK.phone,
  };
}

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[^\d+]/g, '');
  if (!digits) return null;
  if (digits.startsWith('+')) return /^\+\d{8,15}$/.test(digits) ? digits : null;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return null;
}

async function sendText(rawPhone, body) {
  const to = normalizePhone(rawPhone);
  if (!to) return { ok: false, reason: 'no_phone' };

  try {
    const accountSid = secrets.get('TWILIO_ACCOUNT_SID');
    const authToken = secrets.get('TWILIO_AUTH_TOKEN');
    const form = new URLSearchParams({ To: to, From: SMS_FROM, Body: String(body || '').trim() });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + btoa(`${accountSid}:${authToken}`),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.log('Donor thank-you text failed:', res.status, data?.code, data?.message);
      return { ok: false, reason: data?.message || `Twilio rejected the message (${res.status})`, status: 'failed' };
    }
    const twilioStatus = String(data.status || '').toLowerCase();
    return {
      ok: true,
      sid: data.sid,
      status: twilioStatus === 'delivered' ? 'delivered' : (twilioStatus === 'sent' ? 'sent' : 'submitted'),
      provider: 'twilio',
    };
  } catch (error) {
    console.log('Donor thank-you text error:', error.message);
    return { ok: false, reason: error.message };
  }
}

// Thanks a supporter for a confirmed online gift: an email with their official
// tax receipt attached (when the gift qualifies), a text when a mobile number is
// on file, and the receipt number written back onto the donation so the donor
// portal shows it as receipted. Never throws — the payment is already recorded,
// so a thank-you that could not go out is only logged.
export async function sendDonationThankYou(base44, { donation, donorPhone, appUrl, campaignSlug, gift = null, resend = false, transport = null }) {
  if (!donation?.id) return { sent: false, reason: 'no_donation' };
  // A resend is staff sending the same thank-you again — it keeps the receipt
  // number already issued instead of receipting the gift a second time.
  if (!resend && donation.receipt_issued && donation.receipt_number) {
    return { sent: false, reason: 'already_thanked' };
  }

  const donor = donation.donor_id
    ? await base44.asServiceRole.entities.Donor.get(donation.donor_id).catch(() => null)
    : null;
  const donorConsents = donor
    ? (await loadConsentsForDonors(base44.asServiceRole, [donor.id])).get(donor.id) || []
    : [];

  const branding = await loadBranding(base44);
  const sendEmail = transport?.sendEmail || ((args) => sendSystemEmail(base44, args));
  const sendSms = transport?.sendSms || sendText;
  const amount = Number(donation.amount) || 0;
  const email = String(donation.donor_email || donor?.email || '').trim();
  const phone = String(donorPhone || donor?.phone || '').trim();
  const giftDate = donation.donation_date || new Date().toISOString().slice(0, 10);
  const giftLabel = donation.product_name || (donation.donation_type === 'recurring_monthly' ? 'Monthly gift' : 'Donation');
  const monthly = donation.donation_type === 'recurring_monthly';
  // A monthly gift is never receipted as it arrives: the supporter is thanked
  // each month, and one consolidated receipt for the whole year is issued in
  // early January (see sendAnnualDonationReceipts below).
  const receiptWanted = !monthly && (amount >= RECEIPT_MINIMUM || !!donation.receipt_number);
  const receiptPreference = donor?.receipt_preference || 'email';
  const receiptAttachmentAllowed = receiptPreference === 'email';
  // The e-card the supporter sent in someone's honour, and when it arrives.
  const giftLine = giftTimingLine(gift);

  let receiptNumber = '';
  let receiptBase64 = null;
  let receiptBytes = null;
  let receiptFileUri = donation.receipt_file_uri || '';

  if (receiptWanted) {
    receiptNumber = donation.receipt_number || await nextReceiptNumber(base44, giftDate);
    try {
      const bytes = await buildReceiptPdf({
        receiptNumber,
        receiptDate: giftDate,
        giftDate,
        donorName: donation.donor_name,
        donorEmail: email,
        amount,
        giftLabel,
        campaignName: donation.campaign_name,
        monthly,
        charityNumber: branding.charityNumber,
        address: branding.address,
        orgEmail: branding.orgEmail,
        orgPhone: branding.orgPhone,
        logoBytes: branding.logoBytes,
      });
      receiptBytes = bytes;
      receiptBase64 = toBase64(bytes);
      if (!receiptFileUri) {
        try {
          const file = new File([bytes], `Candora-Tax-Receipt-${receiptNumber}.pdf`, { type: 'application/pdf' });
          const uploaded = await base44.asServiceRole.integrations.Core.UploadPrivateFile({ file });
          receiptFileUri = uploaded?.file_uri || '';
        } catch (uploadError) {
          console.log('donorThankYou: receipt file could not be retained', uploadError.message);
        }
      }
    } catch (error) {
      console.log('donorThankYou: receipt PDF failed', error.message);
      receiptBase64 = null;
    }
  }

  const base = String(appUrl || '').replace(/\/+$/, '');
  const campaignUrl = campaignSlug && base
    ? `${base}/campaign/${campaignSlug}`
    : `${base}/donate`;

  let emailed = false;
  let emailResult: any = null;
  let emailConsentStatus = 'transactional_exemption';
  if (email) {
    const emailEligibility = donor
      ? communicationEligibility(donor, donorConsents, 'email', 'transactional', orgTodayString(), email)
      : { eligible: true, recipient: email, consent_status: 'transactional_exemption', reason: '' };
    emailConsentStatus = emailEligibility.consent_status || 'transactional_exemption';
    if (!emailEligibility.eligible) {
      emailResult = { ok: false, reason: emailEligibility.reason, blocked: true };
      console.log('donorThankYou: email blocked by contact/consent rules', emailEligibility.reason);
    } else {
      const receiptForEmail = !!(receiptBase64 && receiptAttachmentAllowed);
      const variables = {
        first_name: firstNameOf(donation.donor_name),
        amount: formatMoney(amount),
        gift_label: giftLabel,
        campaign_name: donation.campaign_name || 'the general fund',
        gift_date: longDate(giftDate),
        frequency_line: monthly
          ? 'Your monthly gift has been received and will repeat each month until you cancel.'
          : `Your gift has been received and put to work right away.${giftLine ? ` ${giftLine}` : ''}`,
        receipt_heading: monthly ? 'Your tax receipt comes once a year' : 'Your tax receipt',
        receipt_number: receiptBase64 ? receiptNumber : '',
        receipt_line: monthly
          ? 'You do not need to do anything. Monthly gifts are not receipted one at a time: one official tax receipt covering every monthly gift you make this year will be emailed to you in early January, and that is the only receipt you will receive for them.'
          : receiptForEmail
            ? `Your official tax receipt (no. ${receiptNumber}) is attached to this email. Keep it for your tax records.`
            : receiptBase64
              ? (receiptPreference === 'mail'
                ? `Your official tax receipt (no. ${receiptNumber}) has been issued and will be mailed to you.`
                : `Your official tax receipt (no. ${receiptNumber}) has been issued and retained on file.`)
              : `Receipts are issued for gifts of ${formatMoney(RECEIPT_MINIMUM)} or more. Smaller gifts are recorded on your donor file and a consolidated receipt can be issued at year end.`,
        receipt_sent: receiptForEmail ? 'yes' : 'no',
        charity_number: branding.charityNumber,
        contact_email: branding.orgEmail,
        contact_phone: branding.orgPhone,
        contact_address: branding.address,
        campaign_url: campaignUrl,
        app_url: base,
      };

      // The shared no-reply mailbox carries donor mail; the app's own sender is
      // only the fallback while no mailbox is connected.
      const result = await sendEmail({
        to: emailEligibility.recipient || email,
        subject: 'Thank you for your gift to Candora Society',
        html: donationThankYouHtml(variables),
        templateName: 'DonationThankYou',
        variables,
        fromName: 'Candora Society',
        replyTo: branding.orgEmail,
        attachment: receiptForEmail
          ? {
            filename: `Candora-Tax-Receipt-${receiptNumber}.pdf`,
            content: receiptBase64,
            content_type: 'application/pdf',
          }
          : null,
      });
      emailResult = result;
      if (!result.ok) console.log('donorThankYou: email not sent', result.reason);
      else emailed = true;
    }
  }

  let texted = false;
  let textResult: any = null;
  let textBody = '';
  let textConsentStatus = 'non_commercial_stewardship';
  const receiptEmailed = !!(receiptBase64 && receiptAttachmentAllowed && emailResult?.ok);
  // On a resend the email is the point: a text only goes out when staff gave a
  // number for it, so a family is never texted twice by accident.
  if (phone && (!resend || donorPhone)) {
    textBody = `Thank you ${firstNameOf(donation.donor_name)}! Candora received your ${formatMoney(amount)} gift to ${donation.campaign_name || 'the general fund'}.`
      + (giftLine ? ` ${giftLine}` : '')
      + (monthly
        ? ' One tax receipt covering all your monthly gifts will be emailed to you in early January.'
        : receiptEmailed
          ? ` Your tax receipt no. ${receiptNumber} was emailed to you.`
          : receiptBase64
            ? (receiptPreference === 'mail'
              ? ` Your official tax receipt no. ${receiptNumber} has been issued and will be mailed to you.`
              : ` Your official tax receipt no. ${receiptNumber} has been issued and retained.`)
            : ' Your gift is on file with Candora Society.')
      + ' Candora Society, info@candorasociety.com';
    const smsEligibility = donor
      ? communicationEligibility(donor, donorConsents, 'sms', 'relationship_stewardship', orgTodayString(), phone)
      : { eligible: true, recipient: normalizePhone(phone) || phone, consent_status: 'non_commercial_stewardship', reason: '' };
    textConsentStatus = smsEligibility.consent_status || 'non_commercial_stewardship';
    if (!smsEligibility.eligible) {
      textResult = { ok: false, reason: smsEligibility.reason, blocked: true };
      console.log('donorThankYou: text blocked by contact/consent rules', smsEligibility.reason);
    } else {
      const result = await sendSms(smsEligibility.recipient || phone, textBody);
      textResult = result;
      texted = !!result.ok;
    }
  }

  // Keep the donor's communication history in step with the thank-you. This is
  // a transactional acknowledgment, not a personal stewardship outreach.
  if (donor) {
    if (email && emailResult) {
      await recordDonorCommunication(base44.asServiceRole, {
        donor_id: donor.id,
        donor_name: [donor.first_name, donor.last_name].filter(Boolean).join(' ') || donor.organization || 'Donor',
        channel: 'email',
        direction: 'outbound',
        message_type: 'donation_acknowledgment',
        purpose: 'transactional',
        subject: 'Thank you for your gift to Candora Society',
        body: `Donation thank-you email for ${formatMoney(amount)} to ${donation.campaign_name || 'the general fund'}${receiptEmailed ? ` with tax receipt ${receiptNumber}` : ''}.`,
        body_preview: `Thank-you email for ${formatMoney(amount)} gift to ${donation.campaign_name || 'the general fund'}.`,
        staff_id: '',
        staff_name: 'Automated donation acknowledgment',
        recipient: email,
        recipient_name: donation.donor_name || [donor.first_name, donor.last_name].filter(Boolean).join(' '),
        provider: emailResult.via || 'brevo',
        provider_message_id: emailResult.messageId || '',
        status: emailResult.ok ? 'sent' : (emailResult.blocked ? 'opted_out' : 'failed'),
        failure_reason: emailResult.ok ? '' : (emailResult.reason || 'The email could not be sent.'),
        template_key: 'DonationThankYou',
        related_gift_id: donation.id,
        related_gift_date: giftDate,
        campaign_id: donation.campaign_id || '',
        campaign_name: donation.campaign_name || '',
        consent_status: emailConsentStatus,
        is_personal: false,
      }, donor).catch((error) => console.log('donorThankYou: email communication history not saved', error.message));
    }
    if (textBody && textResult) {
      await recordDonorCommunication(base44.asServiceRole, {
        donor_id: donor.id,
        donor_name: [donor.first_name, donor.last_name].filter(Boolean).join(' ') || donor.organization || 'Donor',
        channel: 'sms',
        direction: 'outbound',
        message_type: 'donation_acknowledgment',
        purpose: 'transactional',
        subject: '',
        body: textBody,
        body_preview: textBody.slice(0, 300),
        staff_id: '',
        staff_name: 'Automated donation acknowledgment',
        recipient: phone,
        recipient_name: donation.donor_name || [donor.first_name, donor.last_name].filter(Boolean).join(' '),
        provider: 'twilio',
        provider_message_id: textResult.sid || '',
        status: textResult.ok ? (textResult.status || 'submitted') : (textResult.blocked ? 'opted_out' : 'failed'),
        failure_reason: textResult.ok ? '' : (textResult.reason || 'The text could not be sent.'),
        template_key: 'DonationThankYouSms',
        related_gift_id: donation.id,
        related_gift_date: giftDate,
        campaign_id: donation.campaign_id || '',
        campaign_name: donation.campaign_name || '',
        consent_status: textConsentStatus,
        is_personal: false,
      }, donor).catch((error) => console.log('donorThankYou: text communication history not saved', error.message));
    }
  }

  // Keep the mobile number the supporter gave at checkout on their donor file.
  if (phone && donor && !donor.phone) {
    await base44.asServiceRole.entities.Donor
      .update(donor.id, { phone })
      .catch((error) => console.log('donorThankYou: donor phone not saved', error.message));
  }

  let receiptDeliveryStatus = '';
  let receiptDeliveryNote = '';
  if (receiptWanted && receiptBase64) {
    if (receiptPreference === 'mail') {
      receiptDeliveryStatus = 'mail_requested';
      receiptDeliveryNote = 'Donor receipt preference is mail. Receipt retained for mailing.';
    } else if (receiptPreference === 'none') {
      receiptDeliveryStatus = 'manual_delivery_required';
      receiptDeliveryNote = 'Donor receipt preference is none. Receipt retained for authorized staff handling.';
    } else if (!email) {
      receiptDeliveryStatus = 'manual_delivery_required';
      receiptDeliveryNote = 'No email address on file. Receipt retained for alternative delivery.';
    } else if (emailResult?.blocked) {
      receiptDeliveryStatus = 'electronic_delivery_blocked';
      receiptDeliveryNote = `Electronic delivery not permitted: ${emailResult.reason || 'channel restriction applied.'} Receipt retained for alternative delivery or authorized staff handling.`;
    } else if (emailResult?.ok && receiptAttachmentAllowed) {
      receiptDeliveryStatus = 'email_sent';
      receiptDeliveryNote = `Emailed to ${email}.`;
    } else if (emailResult && !emailResult.ok) {
      const providerBlocked = /unsubscribed|bounced|spam|opted/i.test(String(emailResult.reason || ''));
      receiptDeliveryStatus = providerBlocked ? 'electronic_delivery_blocked' : 'manual_delivery_required';
      receiptDeliveryNote = `${providerBlocked ? 'Electronic delivery blocked by provider or opt-out' : 'Email could not be sent'}: ${emailResult.reason || 'unknown error'}. Receipt retained for retry or alternative delivery.`;
    } else {
      receiptDeliveryStatus = 'manual_delivery_required';
      receiptDeliveryNote = 'Receipt retained for authorized staff handling.';
    }
  }

  if (receiptWanted && receiptBase64) {
    await base44.asServiceRole.entities.Donation
      .update(donation.id, {
        receipt_issued: true,
        receipt_number: receiptNumber,
        receipt_date: giftDate,
        receipt_delivery_status: receiptDeliveryStatus,
        receipt_delivery_note: receiptDeliveryNote,
        receipt_file_uri: receiptFileUri || '',
      })
      .catch((error) => console.log('donorThankYou: receipt fields not saved', error.message));
  }

  return {
    sent: emailed || texted,
    emailed,
    texted,
    receipt_number: receiptNumber || null,
    receipt_delivery_status: receiptDeliveryStatus || null,
    receipt_delivery_note: receiptDeliveryNote || null,
  };
}

// The same receipt a gift produces, drawn for staff to read before it goes out.
// Nothing is written: the number is the one already issued to the gift, or the
// next one in the year's sequence, so the preview reads exactly as the emailed
// attachment will.
export async function buildDonationReceiptPreview(base44, donation) {
  if (!donation?.id) return { ok: false, reason: 'no_donation' };

  const donor = donation.donor_id
    ? await base44.asServiceRole.entities.Donor.get(donation.donor_id).catch(() => null)
    : null;

  const amount = Number(donation.amount) || 0;
  const monthly = donation.donation_type === 'recurring_monthly';
  const giftDate = donation.donation_date || new Date().toISOString().slice(0, 10);
  const issued = !!(donation.receipt_issued && donation.receipt_number);
  const branding = await loadBranding(base44);
  const receiptNumber = issued ? donation.receipt_number : await nextReceiptNumber(base44, giftDate);

  const bytes = await buildReceiptPdf({
    receiptNumber,
    receiptDate: giftDate,
    giftDate,
    donorName: donation.donor_name,
    donorEmail: String(donation.donor_email || donor?.email || '').trim(),
    amount,
    giftLabel: donation.product_name || (monthly ? 'Monthly gift' : 'Donation'),
    campaignName: donation.campaign_name,
    monthly,
    charityNumber: branding.charityNumber,
    address: branding.address,
    orgEmail: branding.orgEmail,
    orgPhone: branding.orgPhone,
    logoBytes: branding.logoBytes,
  });

  return {
    ok: true,
    base64: toBase64(bytes),
    filename: `Candora-Tax-Receipt-${receiptNumber}.pdf`,
    receipt_number: receiptNumber,
    issued,
    monthly,
    // Whether this gift would actually be receipted when the thank-you goes out.
    would_issue: !monthly && (amount >= RECEIPT_MINIMUM || !!donation.receipt_number),
  };
}

// ---------------------------------------------------------------------------
// One receipt a year for monthly donors
// ---------------------------------------------------------------------------

// The highest receipt number already used in a year, so a batch of annual
// receipts continues the same sequence instead of restarting it.
async function highestReceiptSequence(base44, year) {
  let numbers = [];
  try {
    const { items } = await base44.asServiceRole.entities.Donation.filter(
      { receipt_issued: true, receipt_number: { $regex: `^${year}-` } },
      { limit: 500 },
    );
    numbers = (items || []).map((row) => Number(String(row.receipt_number || '').split('-')[1]) || 0);
  } catch (error) {
    console.log('donorThankYou: receipt sequence unavailable', error.message);
  }
  return numbers.length ? Math.max(...numbers) : 0;
}

// The consolidated receipt lists every monthly gift of the year and one total.
export async function buildAnnualReceiptPdf({
  receiptNumber,
  receiptDate,
  year,
  donorName,
  donorEmail,
  gifts = [],
  total = 0,
  charityNumber,
  address,
  orgEmail,
  orgPhone,
  logoBytes,
}) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([PAGE_W, PAGE_H]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);

  const rightText = (text, y, size, font, color) => {
    const width = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: PAGE_W - MARGIN - width, y, size, font, color });
  };

  page.drawRectangle({ x: 0, y: PAGE_H - 112, width: PAGE_W, height: 112, color: NAVY });
  page.drawRectangle({ x: 0, y: PAGE_H - 116, width: PAGE_W, height: 4, color: GOLD });

  let drewLogo = false;
  if (logoBytes) {
    try {
      const logo = await pdf.embedPng(logoBytes);
      const width = 200;
      const height = (logo.height / logo.width) * width;
      page.drawImage(logo, { x: MARGIN, y: PAGE_H - 56 - height / 2, width, height });
      drewLogo = true;
    } catch (error) {
      console.log('donorThankYou: logo could not be embedded', error.message);
    }
  }
  if (!drewLogo) {
    page.drawText('CANDORA', { x: MARGIN, y: PAGE_H - 62, size: 24, font: bold, color: GOLD });
  }

  rightText('OFFICIAL DONATION RECEIPT', PAGE_H - 52, 12, bold, rgb(1, 1, 1));
  rightText(`Monthly gifts, ${year}`, PAGE_H - 70, 9, regular, rgb(0.72, 0.76, 0.85));

  let y = PAGE_H - 156;
  page.drawText('RECEIPT NUMBER', { x: MARGIN, y, size: 7.5, font: bold, color: MUTED });
  rightText('DATE ISSUED', y, 7.5, bold, MUTED);
  y -= 20;
  page.drawText(receiptNumber, { x: MARGIN, y, size: 15, font: bold, color: INK });
  rightText(longDate(receiptDate), y, 11, regular, INK);

  y -= 26;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 1, color: HAIR });

  y -= 30;
  page.drawText('RECEIVED WITH THANKS FROM', { x: MARGIN, y, size: 7.5, font: bold, color: MUTED });
  y -= 22;
  page.drawText(clip(donorName || 'Supporter', 52), { x: MARGIN, y, size: 18, font: bold, color: INK });
  if (donorEmail) {
    y -= 16;
    page.drawText(clip(donorEmail, 70), { x: MARGIN, y, size: 10, font: regular, color: MUTED });
  }

  y -= 30;
  const boxHeight = 96;
  page.drawRectangle({
    x: MARGIN,
    y: y - boxHeight,
    width: PAGE_W - MARGIN * 2,
    height: boxHeight,
    color: TINT,
    borderColor: HAIR,
    borderWidth: 1,
  });

  let rowY = y - 26;
  const row = (label, value, size = 10.5, font = regular) => {
    page.drawText(label, { x: MARGIN + 18, y: rowY, size: 9, font: regular, color: MUTED });
    const width = font.widthOfTextAtSize(value, size);
    page.drawText(value, { x: PAGE_W - MARGIN - 18 - width, y: rowY, size, font, color: INK });
    rowY -= 22;
  };
  row('Period covered', `January 1 – December 31, ${year}`);
  row('Monthly gifts included', `${gifts.length} gift${gifts.length === 1 ? '' : 's'}`);
  row('TOTAL CHARITABLE GIFT', formatMoney(total), 16, bold);

  let listY = y - boxHeight - 26;
  page.drawText('GIFTS INCLUDED', { x: MARGIN, y: listY, size: 7.5, font: bold, color: MUTED });
  listY -= 16;
  const shown = gifts.slice(0, 10);
  for (const gift of shown) {
    page.drawText(longDate(gift.date), { x: MARGIN, y: listY, size: 9.5, font: regular, color: INK });
    page.drawText(clip(gift.label || 'Monthly gift', 34), { x: MARGIN + 150, y: listY, size: 9.5, font: regular, color: MUTED });
    const amountText = formatMoney(gift.amount);
    const width = regular.widthOfTextAtSize(amountText, 9.5);
    page.drawText(amountText, { x: PAGE_W - MARGIN - width, y: listY, size: 9.5, font: regular, color: INK });
    listY -= 13;
  }
  if (gifts.length > shown.length) {
    page.drawText(`…and ${gifts.length - shown.length} more monthly gift(s), all included in the total above.`, {
      x: MARGIN,
      y: listY - 4,
      size: 9,
      font: regular,
      color: MUTED,
    });
  }

  page.drawText(
    'This receipt covers every monthly gift received during the year shown. No goods or services were provided in exchange for these gifts.',
    { x: MARGIN, y: 190, size: 9.5, font: regular, color: INK },
  );
  page.drawText(
    `Candora Society is a registered charity. Registration no. ${charityNumber}`,
    { x: MARGIN, y: 176, size: 9.5, font: regular, color: INK },
  );

  page.drawLine({ start: { x: MARGIN, y: 132 }, end: { x: PAGE_W - MARGIN, y: 132 }, thickness: 1, color: HAIR });
  page.drawText('CANDORA SOCIETY', { x: MARGIN, y: 112, size: 8, font: bold, color: MUTED });
  page.drawText(clip(address, 70), { x: MARGIN, y: 98, size: 9, font: regular, color: MUTED });
  page.drawText(`${orgEmail}  ·  ${orgPhone}`, { x: MARGIN, y: 84, size: 9, font: regular, color: MUTED });
  rightText('Keep this receipt for your tax records', 98, 8.5, regular, MUTED);

  return pdf.save();
}

// Runs once a year (the Annual Donation Tax Receipts workflow, January 2): for
// every supporter who gave monthly during the year, one receipt covering all of
// their monthly gifts is issued and emailed, and those gifts are marked receipted
// with that number. Nothing new is ever sent — only gifts already recorded.
export async function sendAnnualDonationReceipts(base44, { year, appUrl, transport = null }) {
  const now = new Date();
  const targetYear = Number(year) || now.getFullYear() - 1;
  const issueDate = now.toISOString().slice(0, 10);

  const { items } = await base44.asServiceRole.entities.Donation.filter(
    {
      donation_type: 'recurring_monthly',
      donation_date: { $gte: `${targetYear}-01-01`, $lte: `${targetYear}-12-31` },
    },
    { limit: 500, sort: 'donation_date' },
  );

  const pending = (items || []).filter((gift) => !gift.receipt_issued && Number(gift.amount) > 0);
  const groups = new Map();
  for (const gift of pending) {
    const email = String(gift.donor_email || '').trim().toLowerCase();
    const key = gift.donor_id || (email ? `e:${email}` : `n:${String(gift.donor_name || '').trim().toLowerCase()}`);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(gift);
  }

  const branding = await loadBranding(base44);
  const base = String(appUrl || '').replace(/\/+$/, '');
  const sendEmail = transport?.sendEmail || ((args) => sendSystemEmail(base44, args));
  let sequence = await highestReceiptSequence(base44, now.getFullYear());
  const receipts = [];

  for (const [, gifts] of groups) {
    const total = gifts.reduce((sum, gift) => sum + (Number(gift.amount) || 0), 0);
    const first = gifts[0];
    const donor = first.donor_id
      ? await base44.asServiceRole.entities.Donor.get(first.donor_id).catch(() => null)
      : null;
    const email = String(first.donor_email || donor?.email || '').trim();
    const name = first.donor_name || [donor?.first_name, donor?.last_name].filter(Boolean).join(' ');
    const receiptPreference = donor?.receipt_preference || 'email';
    const receiptAttachmentAllowed = receiptPreference === 'email';

    if (total < RECEIPT_MINIMUM) {
      receipts.push({
        donor_name: name,
        donor_email: email,
        total,
        status: 'skipped',
        reason: `Under the ${formatMoney(RECEIPT_MINIMUM)} receipt minimum`,
      });
      continue;
    }

    const donorConsents = donor
      ? (await loadConsentsForDonors(base44.asServiceRole, [donor.id])).get(donor.id) || []
      : [];
    const eligibility = donor
      ? communicationEligibility(donor, donorConsents, 'email', 'transactional', orgTodayString(), email)
      : { eligible: !!email, recipient: email, consent_status: 'transactional_exemption', reason: email ? '' : 'No email address on file.' };
    const recipientEmail = eligibility.recipient || email;

    sequence += 1;
    const receiptNumber = `${now.getFullYear()}-${String(sequence).padStart(4, '0')}`;
    let attachment = null;
    let receiptFileUri = '';
    try {
      const bytes = await buildAnnualReceiptPdf({
        receiptNumber,
        receiptDate: issueDate,
        year: targetYear,
        donorName: name,
        donorEmail: email,
        gifts: gifts.map((gift) => ({
          date: gift.donation_date,
          amount: Number(gift.amount) || 0,
          label: gift.product_name || gift.campaign_name || 'Monthly gift',
        })),
        total,
        charityNumber: branding.charityNumber,
        address: branding.address,
        orgEmail: branding.orgEmail,
        orgPhone: branding.orgPhone,
        logoBytes: branding.logoBytes,
      });
      attachment = { filename: `Candora-Tax-Receipt-${receiptNumber}.pdf`, content: toBase64(bytes) };
      try {
        const file = new File([bytes], `Candora-Tax-Receipt-${receiptNumber}.pdf`, { type: 'application/pdf' });
        const uploaded = await base44.asServiceRole.integrations.Core.UploadPrivateFile({ file });
        receiptFileUri = uploaded?.file_uri || '';
      } catch (uploadError) {
        console.log('donorThankYou: annual receipt file could not be retained', uploadError.message);
      }
    } catch (error) {
      console.log('donorThankYou: annual receipt PDF failed', error.message);
      receipts.push({ donor_name: name, total, status: 'failed', reason: error.message });
      continue;
    }

    const canEmail = !!(email && recipientEmail && receiptAttachmentAllowed && eligibility.eligible);
    let emailed = false;
    let result: any = null;
    if (canEmail) {
      const variables = {
        first_name: firstNameOf(name),
        year: String(targetYear),
        gift_count: String(gifts.length),
        total: formatMoney(total),
        receipt_number: receiptNumber,
        receipt_date: longDate(issueDate),
        campaign_url: `${base}/donate`,
        charity_number: branding.charityNumber,
        contact_email: branding.orgEmail,
        contact_phone: branding.orgPhone,
        contact_address: branding.address,
      };
      result = await sendEmail({
        to: recipientEmail,
        subject: `Your ${targetYear} Candora Society tax receipt`,
        html: annualReceiptHtml(variables),
        templateName: 'DonationAnnualReceipt',
        variables,
        fromName: 'Candora Society',
        replyTo: branding.orgEmail,
        attachment: attachment ? { ...attachment, content_type: 'application/pdf' } : null,
      });
      emailed = !!result?.ok;
      if (!emailed) console.log('donorThankYou: annual receipt not sent', result?.reason);
    }

    let deliveryStatus = '';
    let deliveryNote = '';
    if (receiptPreference === 'mail') {
      deliveryStatus = 'mail_requested';
      deliveryNote = 'Donor receipt preference is mail. Receipt retained for mailing.';
    } else if (receiptPreference === 'none') {
      deliveryStatus = 'manual_delivery_required';
      deliveryNote = 'Donor receipt preference is none. Receipt retained for authorized staff handling.';
    } else if (!email) {
      deliveryStatus = 'manual_delivery_required';
      deliveryNote = 'No email address on file. Receipt retained for alternative delivery.';
    } else if (!eligibility.eligible) {
      deliveryStatus = 'electronic_delivery_blocked';
      deliveryNote = `Electronic delivery not permitted: ${eligibility.reason || 'channel restriction applied.'} Receipt retained for alternative delivery or authorized staff handling.`;
    } else if (emailed) {
      deliveryStatus = 'email_sent';
      deliveryNote = `Emailed to ${recipientEmail}.`;
    } else if (result && !result.ok) {
      const providerBlocked = /unsubscribed|bounced|spam|opted/i.test(String(result.reason || ''));
      deliveryStatus = providerBlocked ? 'electronic_delivery_blocked' : 'manual_delivery_required';
      deliveryNote = `${providerBlocked ? 'Electronic delivery blocked by provider or opt-out' : 'Email could not be sent'}: ${result.reason || 'unknown error'}. Receipt retained for retry or alternative delivery.`;
    } else {
      deliveryStatus = 'manual_delivery_required';
      deliveryNote = 'Receipt retained for authorized staff handling.';
    }

    if (donor && canEmail && result) {
      const status = emailed ? 'sent' : 'failed';
      await recordDonorCommunication(base44.asServiceRole, {
        donor_id: donor.id,
        donor_name: name || [donor.first_name, donor.last_name].filter(Boolean).join(' ') || 'Donor',
        channel: 'email',
        direction: 'outbound',
        message_type: 'annual_receipt',
        purpose: 'transactional',
        subject: `Your ${targetYear} Candora Society tax receipt`,
        body: `Annual consolidated tax receipt ${receiptNumber} for ${targetYear}.`,
        body_preview: `Annual tax receipt for ${targetYear} (${formatMoney(total)}).`,
        staff_id: '',
        staff_name: 'Automated annual receipt',
        recipient: recipientEmail,
        recipient_name: name,
        provider: result.via || 'brevo',
        provider_message_id: result.messageId || '',
        status,
        failure_reason: emailed ? '' : (result.reason || 'The annual receipt could not be sent.'),
        template_key: 'DonationAnnualReceipt',
        campaign_id: '',
        campaign_name: '',
        consent_status: eligibility.consent_status || 'transactional_exemption',
        is_personal: false,
      }, donor).catch((error) => console.log('donorThankYou: annual receipt history not saved', error.message));
    }

    // One receipt number covers every gift it lists. The receipt is issued and
    // retained even when electronic delivery is blocked or not permitted.
    await base44.asServiceRole.entities.Donation.bulkUpdate(
      gifts.map((gift) => ({
        id: gift.id,
        receipt_issued: true,
        receipt_number: receiptNumber,
        receipt_date: issueDate,
        receipt_delivery_status: deliveryStatus,
        receipt_delivery_note: deliveryNote,
        receipt_file_uri: receiptFileUri,
      })),
    ).catch((error) => console.log('donorThankYou: annual receipt not saved on gifts', error.message));

    receipts.push({
      donor_name: name,
      donor_email: email,
      total,
      receipt_number: receiptNumber,
      status: emailed ? 'sent' : 'issued',
      emailed,
      delivery_status: deliveryStatus,
      delivery_note: deliveryNote,
    });
  }

  const sent = receipts.filter((row) => row.status === 'sent').length;
  const issued = receipts.filter((row) => ['sent', 'issued'].includes(row.status)).length;
  console.log(`Annual receipts ${targetYear}: ${issued} issued, ${sent} emailed, ${receipts.length - issued} skipped or failed`);
  return { year: targetYear, groups: groups.size, issued, sent, receipts };
}