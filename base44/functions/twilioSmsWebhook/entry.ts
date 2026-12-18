import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';
import { recordDonorCommunication } from '../../shared/donorCommunications.ts';

function statusFromTwilio(value: string) {
  const s = String(value || '').toLowerCase();
  if (s === 'delivered') return 'delivered';
  if (s === 'sent') return 'sent';
  if (s === 'failed') return 'failed';
  if (s === 'undelivered') return 'undelivered';
  return 'submitted';
}

async function findDonorsByPhone(svc: any, phone: string) {
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  if (digits.length < 10) return [];
  const found = await svc.entities.Donor.filter(
    { phone: { $regex: digits.slice(-4) } },
    { limit: 100 }
  );
  const rows = Array.isArray(found) ? found : (found?.items || []);
  return rows.filter((d: any) => String(d.phone || '').replace(/\D/g, '').slice(-10) === digits);
}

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
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;

    // Twilio delivery/status callbacks carry MessageStatus and MessageSid, not
    // an inbound message body. Update the recorded donor communication status
    // when the message is one we recorded.
    if (params.MessageStatus || params.SmsStatus) {
      const sid = String(params.MessageSid || params.SmsSid || '').trim();
      const status = statusFromTwilio(params.MessageStatus || params.SmsStatus);
      if (sid) {
        const found = await svc.entities.DonorCommunication.filter({ provider_message_id: sid }, { limit: 5 });
        const rows = Array.isArray(found) ? found : (found?.items || []);
        for (const comm of rows) {
          const patch: any = {
            status,
            failure_reason: status === 'failed' || status === 'undelivered' ? String(params.ErrorMessage || 'The message was not delivered.') : '',
          };
          await svc.entities.DonorCommunication.update(comm.id, patch);
          if (comm.donor_id) {
            const donor = await svc.entities.Donor.get(comm.donor_id).catch(() => null);
            if (donor && (!donor.last_communication_at || String(comm.sent_at || '') >= String(donor.last_communication_at))) {
              await svc.entities.Donor.update(donor.id, { last_communication_status: status }).catch(() => null);
            }
          }
        }
      }
      return twiml('');
    }

    if (!phone || !body) {
      // Nothing usable — answer Twilio so it does not retry.
      return twiml('');
    }

    const matchedDonors = await findDonorsByPhone(svc, phone);
    for (const donor of matchedDonors) {
      await recordDonorCommunication(svc, {
        donor_id: donor.id,
        donor_name: [donor.first_name, donor.last_name].filter(Boolean).join(' ') || donor.organization || 'Donor',
        channel: 'sms',
        direction: 'inbound',
        message_type: 'other',
        purpose: 'relationship_stewardship',
        subject: 'Inbound text message',
        body: body.slice(0, 1000),
        body_preview: body.slice(0, 320),
        sent_at: new Date().toISOString(),
        staff_id: '',
        staff_name: 'Donor reply',
        recipient: phone,
        recipient_name: [donor.first_name, donor.last_name].filter(Boolean).join(' ') || donor.organization || 'Donor',
        provider: 'twilio',
        provider_message_id: params.MessageSid || '',
        status: 'delivered',
        failure_reason: '',
        template_key: '',
        consent_status: 'unknown',
        is_personal: true,
      }, donor).catch((error) => console.log('twilioSmsWebhook: donor inbound record failed', error?.message || error));
    }

    // STOP and equivalent keywords are handled by Twilio for SMS delivery, but
    // the donor's consent record and communication history must reflect it too.
    if (/^(stop|stopall|unsubscribe|cancel|end|quit)$/i.test(body)) {
      for (const donor of matchedDonors) {
        await svc.entities.DonorConsent.create({
          donor_id: donor.id,
          donor_name: [donor.first_name, donor.last_name].filter(Boolean).join(' ') || donor.organization || 'Donor',
          channel: 'sms',
          purpose: 'all',
          status: 'withdrawn',
          recorded_at: new Date().toISOString(),
          source: 'SMS STOP reply',
          withdrawn_at: new Date().toISOString(),
          evidence: `Donor replied: ${body}`,
          notes: 'SMS opt-out received through the Twilio number.',
          recorded_by_name: 'Donor reply',
        }).catch((error) => console.log('twilioSmsWebhook: donor STOP consent record failed', error?.message || error));
      }
      return twiml('');
    }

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