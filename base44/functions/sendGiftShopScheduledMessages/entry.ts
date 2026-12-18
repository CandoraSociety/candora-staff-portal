import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { messageFamily, loadCheckinCodeLookup, loadFamilyDetailsLookup } from '../../shared/giftShopFamilyMessage.ts';

// Sends the Kids Gift Shop messages the desk scheduled, once each one's time has
// come. The scheduled workflow calls it every few minutes. It takes no input and
// only ever touches messages staff already wrote and queued, so it cannot be used
// to send anything new.
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });
    const now = Date.now();

    const pending = await base44.asServiceRole.entities.GiftShopScheduledMessage.filter(
      { status: 'pending' },
      { sort: 'send_at', limit: 25 },
    );

    const due = (pending.items || []).filter((item: any) => new Date(item.send_at || 0).getTime() <= now);
    const results: any[] = [];
    let codeForFamily: any = null;
    let detailsForFamily: any = null;

    for (const item of due) {
      // Claim it first, so a second run never sends the same message twice.
      await base44.asServiceRole.entities.GiftShopScheduledMessage.update(item.id, { status: 'sending' });

      const families = (item.recipients || []).filter((row: any) => row?.family_key);
      const attachment = item.attachment_url
        ? { name: item.attachment_name || 'attachment', file_uri: item.attachment_url }
        : null;

      if (!codeForFamily) codeForFamily = await loadCheckinCodeLookup(base44);
      // A scheduled message keeps the choice staff made when they wrote it.
      if (item.include_details && !detailsForFamily) detailsForFamily = await loadFamilyDetailsLookup(base44);

      const rows: any[] = [];
      // Small batches keep the worker's outbound connections in hand.
      for (let index = 0; index < families.length; index += 3) {
        const batch = families.slice(index, index + 3);
        const settled = await Promise.allSettled(
          batch.map((family: any) => messageFamily(base44, family, {
            subject: item.subject,
            body: item.body,
            checkinCode: family.checkin_code || codeForFamily(family),
            familyDetails: detailsForFamily ? detailsForFamily(family) : null,
            attachment,
            sentByName: item.sent_by_name || 'Scheduled message',
          })),
        );
        settled.forEach((outcome, position) => {
          rows.push(outcome.status === 'fulfilled'
            ? outcome.value
            : { family_key: batch[position].family_key, status: 'failed' });
        });
      }

      const sent = rows.filter((row) => row.status === 'sent').length;
      const partial = rows.filter((row) => row.status === 'partial').length;
      const failed = rows.filter((row) => row.status === 'failed').length;
      const summary = `${sent} sent · ${partial} reached one channel · ${failed} failed`;

      await base44.asServiceRole.entities.GiftShopScheduledMessage.update(item.id, {
        status: sent || partial ? 'sent' : 'failed',
        sent_at: new Date().toISOString(),
        result_summary: summary,
      });

      results.push({ id: item.id, subject: item.subject, summary });
      console.log(`Gift shop scheduled message sent — ${item.subject}: ${summary}`);
    }

    return Response.json({ due: due.length, results });
  } catch (error) {
    console.log('sendGiftShopScheduledMessages failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}