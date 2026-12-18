// One place that decides which mailbox carries an automated email.
//
// The app's own email service and a connected Outlook mailbox are two different
// senders. Anything the public receives on the organization's behalf — Kids Gift
// Shop family mail, donation thank-yous and receipts, gift cards — should leave
// from the one shared Candora mailbox (the no-reply address), so a bounce lands
// on that mailbox instead of on the app's ability to reach everyone else.
//
// Order: Brevo (our own sending service, used as soon as BREVO_API_KEY is set),
// then the shared mailbox, then the app's own email service — so nothing stops
// going out while a sender is being set up.
import { graphRequest } from './outlookMail.ts';

// The shared connection's own mailbox. Null when no shared mailbox is connected.
export async function systemMailboxToken(base44) {
  try {
    const connection = await base44.asServiceRole.connectors.getConnection('outlook');
    return connection?.accessToken || null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Brevo — the organization's own sending service
// ---------------------------------------------------------------------------
// This is the sender of record: our own verified domain, our own reputation and
// our own quota, so nothing another app does can pause our mail. It takes over
// the moment BREVO_API_KEY is set; until then everything keeps working exactly
// as before (shared mailbox, then the app's email service).
const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

function brevoKey() {
  try {
    return Deno.env.get('BREVO_API_KEY') || null;
  } catch {
    return null;
  }
}

// Brevo only accepts a sender that has been validated in the Brevo account.
// candora360.ca is authenticated there and noreply@candora360.ca is the
// organization's own sending address, so it carries all mail. A validated
// sender named in BREVO_SENDER_EMAIL still takes precedence.
const BREVO_VALIDATED_SENDER = 'noreply@candora360.ca';

function brevoSenderEmail() {
  try {
    return Deno.env.get('BREVO_SENDER_EMAIL') || BREVO_VALIDATED_SENDER;
  } catch {
    return BREVO_VALIDATED_SENDER;
  }
}

// Receiving servers score a message better when it carries a plain-text part
// alongside the HTML, so one is built from the HTML for every Brevo send.
function htmlToText(html: string) {
  return String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|h1|h2|h3|h4|li|table)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// One message through Brevo. Attachments travel as base64, so a stored file
// (file_uri) still has to go through the app service instead.
async function sendViaBrevo({ to, subject, html, fromName, replyTo, attachment }: any) {
  const key = brevoKey();
  if (!key) return { ok: false, reason: 'no_brevo_key' };
  const sender = brevoSenderEmail();
  if (!sender) return { ok: false, reason: 'no_brevo_sender' };

  const body: any = {
    sender: { name: fromName || 'Candora Society', email: sender },
    to: [{ email: to }],
    subject: subject || '',
    htmlContent: html,
    textContent: htmlToText(html),
  };
  if (replyTo) body.replyTo = { email: replyTo };
  if (attachment?.content) {
    body.attachment = [{ name: attachment.filename || 'attachment', content: attachment.content }];
  }

  try {
    const res = await fetch(BREVO_ENDPOINT, {
      method: 'POST',
      headers: {
        'api-key': key,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, reason: data?.message || `Brevo refused the message (${res.status})` };
    }
    return { ok: true, via: 'brevo', messageId: data?.messageId || '' };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

// Sends one email through the shared mailbox when it can, otherwise through the
// app's email service. Returns { ok, via } — via is 'outlook' or 'app'.
//
// attachment is either { filename, content } with base64 bytes (the mailbox can
// carry those) or { filename, file_uri } with a stored file (only the app
// service can take a file straight from storage).
export async function sendSystemEmail(base44, {
  to,
  subject = '',
  html = '',
  templateName = null,
  variables = null,
  fromName = 'Candora Society',
  replyTo = null,
  attachment = null,
}: any) {
  const storedFile = !!attachment?.file_uri;

  if (to && html && !storedFile) {
    const brevo = await sendViaBrevo({ to, subject, html, fromName, replyTo, attachment });
    if (brevo.ok) return brevo;
    if (brevo.reason !== 'no_brevo_key' && brevo.reason !== 'no_brevo_sender') {
      console.log(`Brevo send failed for ${to}, trying the shared mailbox:`, brevo.reason);
    }

    const accessToken = await systemMailboxToken(base44);
    if (accessToken) {
      try {
        const message: any = {
          subject: subject || '',
          body: { contentType: 'HTML', content: html },
          toRecipients: [{ emailAddress: { address: to } }],
          ...(replyTo ? { replyTo: [{ emailAddress: { address: replyTo } }] } : {}),
        };
        if (attachment?.content) {
          message.attachments = [{
            '@odata.type': '#microsoft.graph.fileAttachment',
            name: attachment.filename || 'attachment',
            contentType: attachment.content_type || 'application/pdf',
            contentBytes: attachment.content,
          }];
        }
        await graphRequest(accessToken, '/me/sendMail', {
          method: 'POST',
          body: JSON.stringify({ message, saveToSentItems: true }),
        });
        return { ok: true, via: 'outlook' };
      } catch (error) {
        console.log(`Shared mailbox send failed for ${to}, falling back to app email:`, error.message);
      }
    }
  }

  try {
    const sent = await base44.asServiceRole.integrations.Core.SendEmail({
      to,
      ...(templateName ? { template_name: templateName, variables } : { subject, html }),
      category: 'transactional',
      from_name: fromName,
      ...(attachment
        ? {
          attachments: [{
            filename: attachment.filename || 'attachment',
            ...(attachment.file_uri ? { file_url: attachment.file_uri } : { content: attachment.content }),
          }],
        }
        : {}),
    });
    if (sent && sent.success === false) {
      return { ok: false, reason: sent.message || `The email could not be sent (${sent.reason || 'refused'}).` };
    }
    return { ok: true, via: 'app' };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}