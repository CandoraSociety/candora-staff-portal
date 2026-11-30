// One place that decides which mailbox carries an automated email.
//
// The app's own email service and a connected Outlook mailbox are two different
// senders. Anything the public receives on the organization's behalf — Kids Gift
// Shop family mail, donation thank-yous and receipts, gift cards — should leave
// from the one shared Candora mailbox (the no-reply address), so a bounce lands
// on that mailbox instead of on the app's ability to reach everyone else.
//
// The shared mailbox is the app's shared Outlook connection. Until it is
// connected, the app's own email service carries the message, so nothing stops
// going out in the meantime.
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