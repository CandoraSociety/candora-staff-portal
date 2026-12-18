import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { sendSystemEmail } from '../../shared/systemMail.ts';
import { shell, paragraph } from '../../shared/systemEmailHtml.ts';
import { isDonorAdmin, hasModuleAccess, DONOR_MODULE } from '../../shared/donorAccess.ts';

// Staff writing to donors from the Donor Management portal. Each donor gets
// their own copy of the same message, sent through the organization's own
// sending service (see shared/systemMail.ts), so one bad address never stops
// the rest of the list.
export default async function (req) {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isDonorAdmin(user) && !(await hasModuleAccess(base44.asServiceRole, user, DONOR_MODULE))) {
      return Response.json({ error: 'You do not have permission to email donors.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const subject = String(body.subject || '').trim();
    const message = String(body.message || '').trim();
    const rawRecipients = Array.isArray(body.recipients) ? body.recipients : [];

    if (!subject) return Response.json({ error: 'A subject line is required.' }, { status: 400 });
    if (!message) return Response.json({ error: 'The message cannot be empty.' }, { status: 400 });

    const recipients = [];
    const seen = new Set();
    for (const r of rawRecipients) {
      const email = String(r?.email || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
      const key = email.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      recipients.push({ email, name: String(r?.name || '').trim() });
    }
    if (!recipients.length) {
      return Response.json({ error: 'No email addresses to send to.' }, { status: 400 });
    }
    if (recipients.length > 200) {
      return Response.json({ error: 'Send to 200 donors or fewer at a time.' }, { status: 400 });
    }

    const htmlBody = message
      .split(/\n{2,}/)
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => paragraph(part))
      .join('');
    const html = shell({
      heading: subject,
      body: htmlBody,
      footerNote: 'Candora Society · candora360.ca',
    });

    const results = [];
    for (const r of recipients) {
      const res = await sendSystemEmail(base44, {
        to: r.email,
        subject,
        html,
        fromName: 'Candora Society',
      });
      results.push({
        email: r.email,
        name: r.name,
        ok: !!res.ok,
        reason: res.ok ? null : (res.reason || 'The email could not be sent.'),
      });
    }

    const sent = results.filter((r) => r.ok).length;
    return Response.json({
      ok: sent === results.length,
      sent,
      failed: results.length - sent,
      results,
    });
  } catch (error) {
    console.log('sendDonorEmail failed:', error?.message || error);
    return Response.json({ error: 'The email could not be sent.' }, { status: 500 });
  }
}