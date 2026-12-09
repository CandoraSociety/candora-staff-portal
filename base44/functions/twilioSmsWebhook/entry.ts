import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';

// Accepts what families actually have on file — (587) 714-2554, 587-714-2554,
// 5877142554 — and returns the form Twilio uses, so a reply always lands on the
// right family's card.
function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return `+${digits}`;
}

// What every family is told the first time they text this number each day.
const AUTO_REPLY_BODY =
  "Thanks for your message. This number is not consistently monitored, so a reply may take a while. If you have a question, please email info@candorasociety.com.";

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

// Twilio sends whatever <Message> comes back, so the auto-reply rides on this
// same answer and needs no second API call.
function twiml(message) {
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><Response>${message ? `<Message>${escapeXml(message)}</Message>` : ''}</Response>`,
    { status: 200, headers: { 'Content-Type': 'text/xml' } }
  );
}

// Twilio signs the full URL plus every posted field, sorted by name, so a post
// that did not come from Twilio is rejected instead of appearing as a reply.
async function signatureMatches(url, params, authToken, header) {
  if (!header) return false;
  let payload = url;
  Object.keys(params).sort().forEach((key) => {
    payload += key + params[key];
  });
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(authToken),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  const expected = btoa(String.fromCharCode(...new Uint8Array(signature)));
  return expected === header;
}

export default async function (req) {
  try {
    const authToken = secrets.get('TWILIO_AUTH_TOKEN');
    if (!authToken) {
      console.error('twilioSmsWebhook: TWILIO_AUTH_TOKEN is not set');
      return new Response('', { status: 500 });
    }

    const form = await req.formData();
    const params = {};
    for (const [key, value] of form.entries()) params[key] = String(value);

    const appUrl = req.headers.get('x-base44-app-url');
    if (!appUrl) {
      console.error('twilioSmsWebhook: missing X-Base44-App-Url header');
      return new Response('', { status: 400 });
    }
    const url = `${appUrl.replace(/\/$/, '')}/functions/twilioSmsWebhook`;

    const signed = await signatureMatches(
      url,
      params,
      authToken,
      req.headers.get('x-twilio-signature')
    );
    if (!signed) {
      console.error('twilioSmsWebhook: signature rejected');
      return new Response('', { status: 403 });
    }

    const phone = normalizePhone(params.From);
    const body = String(params.Body || '').trim();
    if (!phone || !body) {
      // Nothing usable — answer Twilio so it does not retry.
      return twiml('');
    }

    const base44 = createClientFromRequest(req);
    await base44.asServiceRole.entities.GiftShopText.create({
      phone,
      direction: 'in',
      body: body.slice(0, 1000),
      sent_at: new Date().toISOString(),
      twilio_sid: params.MessageSid || '',
    });

    // Answer the family once a day at most, so someone texting back and forth
    // is not told the same thing after every message.
    let autoReply = '';
    try {
      const recent = await base44.asServiceRole.entities.GiftShopText.filter(
        { phone, staff_name: 'Automatic reply' },
        { sort: '-sent_at', limit: 1 }
      );
      const last = recent?.items?.[0];
      const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
      if (!last || new Date(last.sent_at).getTime() < dayAgo) {
        autoReply = AUTO_REPLY_BODY;
        // Recorded so the conversation shows what the family was told.
        await base44.asServiceRole.entities.GiftShopText.create({
          phone,
          direction: 'out',
          body: AUTO_REPLY_BODY,
          sent_at: new Date().toISOString(),
          staff_name: 'Automatic reply',
        });
      }
    } catch (error) {
      // The message is still saved; the auto-reply is best effort.
      console.error('twilioSmsWebhook: auto-reply failed', error.message);
    }

    return twiml(autoReply);
  } catch (error) {
    console.error('twilioSmsWebhook error', error.message);
    return new Response('', { status: 500 });
  }
}