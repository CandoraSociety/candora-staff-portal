import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isDonorAdmin, hasModuleAccess, DONOR_MODULE } from '../../shared/donorAccess.ts';
import { recalcDonorSummaries } from '../../shared/donorSummary.ts';
import { generateRecommendationsForDonors } from '../../shared/donorRecommendations.ts';

// Records a staff reconciliation decision for imported historical giving.
// Original imported values (imported_*) are never modified. Each decision is
// appended to the audit history, and a record only becomes 'reconciled' when a
// definite overlap answer is recorded; 'unknown' leaves it unreconciled.
//
// overlap:
//   none    -> historical giving is a separate period from recorded gifts
//              (confirmed amount defaults to the full imported total)
//   full    -> all historical giving is already among the recorded gifts
//              (confirmed amount is 0)
//   partial -> some historical giving is separate; staff enter the confirmed
//              non-overlapping amount
//   unknown -> relationship not yet established; record stays unreconciled

const OVERLAPS = ['unknown', 'none', 'full', 'partial'];
const clean = (v: any, max = 2000) => String(v ?? '').trim().slice(0, max);
const round2 = (n: any) => Math.round((Number(n) || 0) * 100) / 100;

export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    if (!isDonorAdmin(user) && !(await hasModuleAccess(svc, user, DONOR_MODULE))) {
      return Response.json({ error: 'You do not have permission to reconcile donor history.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const donorId = clean(body?.donor_id, 80);
    if (!/^[a-zA-Z0-9_-]{6,80}$/.test(donorId)) {
      return Response.json({ error: 'Choose a valid donor.' }, { status: 400 });
    }
    const overlap = clean(body?.overlap, 20);
    if (!OVERLAPS.includes(overlap)) {
      return Response.json({ error: 'Choose how the historical giving relates to the recorded gifts.' }, { status: 400 });
    }
    const note = clean(body?.note, 2000);
    if (note.length < 5) {
      return Response.json({ error: 'Add a short explanation or evidence for this decision.' }, { status: 400 });
    }

    const donor = await svc.entities.Donor.get(donorId).catch(() => null);
    if (!donor) return Response.json({ error: 'This donor could not be found.' }, { status: 404 });

    const importedTotal = round2(donor.imported_total ?? donor.historical_total ?? 0);
    const estimated = round2(donor.historical_estimated_total || 0);
    const recorded = round2(donor.recorded_total || 0);

    let confirmed = 0;
    if (overlap === 'none') {
      confirmed = body?.confirmed_amount !== undefined && body?.confirmed_amount !== ''
        ? round2(body.confirmed_amount)
        : importedTotal;
    } else if (overlap === 'partial') {
      if (body?.confirmed_amount === undefined || body?.confirmed_amount === '') {
        return Response.json({ error: 'Enter the confirmed non-overlapping historical amount.' }, { status: 400 });
      }
      confirmed = round2(body.confirmed_amount);
    } else if (overlap === 'full') {
      confirmed = 0;
    } else {
      confirmed = 0;
    }

    if (confirmed < 0) {
      return Response.json({ error: 'The confirmed amount cannot be negative.' }, { status: 400 });
    }
    if (confirmed > importedTotal + 0.005) {
      return Response.json({ error: 'The confirmed amount cannot be more than the imported historical total.' }, { status: 400 });
    }
    if (overlap === 'partial' && confirmed <= 0) {
      return Response.json({ error: 'For a partial overlap, enter the confirmed separate amount greater than zero.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const byName = user.full_name || user.email || '';
    const history = Array.isArray(donor.historical_reconciliation_history)
      ? donor.historical_reconciliation_history
      : [];
    const entry = {
      overlap,
      confirmed_amount: confirmed,
      note,
      by_name: byName,
      at: now,
    };
    const status = overlap === 'unknown' ? 'unreconciled' : 'reconciled';

    const patch: any = {
      historical_overlap: overlap,
      confirmed_historical_total: confirmed,
      historical_reconciliation_note: note,
      historical_reconciled_by_name: byName,
      historical_reconciled_at: now,
      historical_status: status,
      historical_note: note,
      historical_reconciliation_history: [...history, entry].slice(-50),
    };
    if (status === 'reconciled' && importedTotal > 0 && !(Number(donor.historical_total) > 0)) {
      patch.historical_total = importedTotal;
    }

    const updated = await svc.entities.Donor.update(donor.id, patch);
    try {
      await recalcDonorSummaries(svc.entities, [donor.id]);
      await generateRecommendationsForDonors(svc, [donor.id], { source: 'manual', userName: byName });
    } catch (intelError) {
      console.log('donorReconcile: intelligence refresh failed', donor.id, intelError?.message || intelError);
    }
    return Response.json({
      ok: true,
      donor: {
        id: donor.id,
        historical_status: status,
        historical_overlap: overlap,
        confirmed_historical_total: confirmed,
        recorded_total: recorded,
        historical_estimated_total: estimated,
        imported_total: importedTotal,
      },
    });
  } catch (error) {
    console.log('donorReconcile failed:', error?.message || error);
    return Response.json({ error: 'The reconciliation decision could not be saved.' }, { status: 500 });
  }
}