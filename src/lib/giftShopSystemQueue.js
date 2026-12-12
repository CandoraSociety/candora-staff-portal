import { base44 } from '@/api/base44Client';

const locked = (id, work) => navigator.locks?.request
  ? navigator.locks.request(`kgs-queue-${id}`, { ifAvailable: true }, lock => {
    if (!lock) throw new Error('The desk is processing a label. Wait a moment, then try again.');
    return work();
  }) : work();

export async function prepareGiftShopSystemJob(sessionId) {
  return locked(sessionId, async () => {
    const { items } = await base44.entities.GiftShopPrintJob.filter({
      desk_session_id: sessionId, status: { $in: ['pending', 'blocked', 'sending'] },
    }, { sort: 'created_date', limit: 1 });
    const job = items[0];
    if (!job) throw new Error('There are no waiting name tags for this desk.');
    if (job.in_flight_label_key && !(job.sent_label_keys || []).includes(job.in_flight_label_key)
      && !window.confirm('An earlier label was not confirmed by DYMO. Check the printer first. Continue only if that label needs printing again.')) {
      throw new Error('No labels resent. The print job is still saved.');
    }
    const { items: records } = await base44.entities.ProgramRegistration.filter(
      { id: { $in: job.registration_ids } }, { limit: Math.max(job.registration_ids.length, 1) },
    );
    if (!records.length || records.length !== job.registration_ids.length) throw new Error('The complete family could not be loaded. No labels were sent.');
    records.sort((a, b) => (a.check_in_sequence || 0) - (b.check_in_sequence || 0));
    const marker = `System printing opened ${new Date().toISOString()}. Confirm printed labels in that window. If cancelled, use Print waiting labels with system dialog again, or Retry sending name tags for automatic printing.`;
    await base44.entities.GiftShopPrintJob.update(job.id, { status: 'blocked', last_error: marker });
    return { job, marker, records, families: [{ guardian_name: job.guardian_name, time_slot: records[0].time_slot || '', children: records }] };
  });
}

export async function confirmGiftShopSystemJob(ticket, labelKeys) {
  return locked(ticket.job.desk_session_id, async () => {
    const job = await base44.entities.GiftShopPrintJob.get(ticket.job.id);
    if (job.status === 'printed') return;
    if (job.status !== 'blocked' || job.last_error !== ticket.marker) throw new Error('This job changed in another window. Review the desk before confirming.');
    const printedAt = new Date().toISOString();
    await base44.entities.GiftShopPrintJob.update(job.id, {
      status: 'printed', printed_at: printedAt, in_flight_label_key: '', last_error: '',
      sent_label_keys: [...new Set([...(job.sent_label_keys || []), ...labelKeys])],
    });
    await base44.entities.GiftShopDeskSession.updateMany(
      { id: job.desk_session_id, arrival_at: job.arrival_at, printed_at: null },
      { $set: { printed_at: printedAt } },
    ).catch(error => console.warn('System printing confirmed; desk summary update failed:', error.message));
  });
}