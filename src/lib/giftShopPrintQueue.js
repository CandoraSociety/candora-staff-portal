import { base44 } from '@/api/base44Client';
import printDymoTags, { dymoBlockedReason } from '@/lib/dymoPrint';

// Recover the one waiting arrival created by older versions, without reprinting
// a completed job or making a new job on every poll. Called under the desk lock.
export async function recoverGiftShopArrival(desk) {
  if (!desk.arrival_at || desk.printed_at) return;
  const { items } = await base44.entities.GiftShopPrintJob.filter(
    { desk_session_id: desk.id, arrival_at: desk.arrival_at }, { limit: 1 },
  );
  if (!items.length) await base44.entities.GiftShopPrintJob.create({
    desk_session_id: desk.id, desk_owner_id: desk.created_by_id,
    arrival_at: desk.arrival_at, guardian_name: desk.arrival_guardian_name || '',
    registration_ids: desk.arrival_registration_ids || [], status: 'pending', sent_label_keys: [],
  });
}

const accepted = new Map();

// All QR images are prepared before sending. Only preparation/connection errors
// are retried automatically; an uncertain printer submission needs staff review.
export async function sendGiftShopPrintJob(job, target, onArrival, force = false) {
  const sent = accepted.get(job.id) || new Set(job.sent_label_keys || []);
  accepted.set(job.id, sent);
  const inFlight = job.in_flight_label_key;
  if (inFlight && sent.has(inFlight)) {
    await base44.entities.GiftShopPrintJob.update(job.id, {
      sent_label_keys: [...sent], in_flight_label_key: '', status: 'pending', last_error: '',
    });
  }
  const { items: rows } = await base44.entities.ProgramRegistration.filter(
    { id: { $in: job.registration_ids } }, { limit: Math.max(job.registration_ids.length, 1) },
  );
  if (rows.length !== job.registration_ids.length || !rows.length) {
    throw new Error('The checked-in family could not be loaded completely. Their print job is still saved.');
  }
  rows.sort((a, b) => (a.check_in_sequence || 0) - (b.check_in_sequence || 0));
  const family = { guardian_name: job.guardian_name, time_slot: rows[0].time_slot || '', children: rows };
  onArrival(family);
  if (!force && ((inFlight && !sent.has(inFlight)) || job.status === 'blocked')) {
    return { state: 'error', error: job.last_error || 'A label was sent, but DYMO did not confirm the result. Check the printer, then retry the remaining labels.' };
  }
  if (!target) {
    const error = `Check-in saved. ${await dymoBlockedReason()}`;
    // Keep the actual connection result with the already-private pending job.
    // This never marks a label as submitted and writes only when it changes.
    if (job.last_error !== error) await base44.entities.GiftShopPrintJob.update(job.id, { last_error: error });
    return { state: 'needs_print', error };
  }
  let submitting = false;
  let currentLabel = '';
  try {
    await printDymoTags(rows, target, [family], {
      sentLabelKeys: sent,
      beforeLabel: async key => {
        currentLabel = key;
        await base44.entities.GiftShopPrintJob.update(job.id, {
          status: 'sending', in_flight_label_key: key, last_error: '',
        });
        submitting = true;
      },
      afterLabel: async key => {
        sent.add(key);
        submitting = false;
        await base44.entities.GiftShopPrintJob.update(job.id, {
          sent_label_keys: [...sent], in_flight_label_key: '', status: 'pending',
        });
      },
    });
  } catch (error) {
    if (!submitting) throw error;
    const message = `${error.message} Check the printer before retrying; labels already accepted will be skipped.`;
    await base44.entities.GiftShopPrintJob.update(job.id, {
      status: 'blocked', in_flight_label_key: currentLabel, last_error: message,
    });
    return { state: 'error', error: message };
  }
  const printedAt = new Date().toISOString();
  await base44.entities.GiftShopPrintJob.update(job.id, {
    status: 'printed', printed_at: printedAt, in_flight_label_key: '', last_error: '', sent_label_keys: [...sent],
  });
  // The job is the print receipt. Failure to update the desk's legacy summary
  // must not turn a successfully completed job into another printer submission.
  await base44.entities.GiftShopDeskSession.updateMany(
    { id: job.desk_session_id, arrival_at: job.arrival_at, printed_at: null },
    { $set: { printed_at: printedAt, printer_name: target.printer } },
  ).catch(error => console.warn('Labels accepted; desk summary update failed:', error.message));
  accepted.delete(job.id);
  return { state: 'printed', error: '', again: true };
}