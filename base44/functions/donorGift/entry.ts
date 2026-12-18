import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { recalcDonorSummaries } from '../../shared/donorSummary.ts';
import { generateRecommendationsForDonors } from '../../shared/donorRecommendations.ts';
import { isDonorAdmin, hasModuleAccess, DONOR_MODULE, logSyncIssue } from '../../shared/donorAccess.ts';

// Authorized gift entry for donor management staff: creates, edits or deletes a
// gift record and immediately recalculates the affected donor summaries (both
// donors when a gift is reassigned). If the recalculation fails, an
// administrator-visible sync issue is recorded and the response reports
// summary_sync: 'failed' — the gift itself is never silently desynchronised.

const DONATION_TYPES = ['one_time', 'recurring_monthly', 'recurring_annual', 'in_kind', 'pledge'];
const PAYMENT_METHODS = ['cash', 'cheque', 'credit_card', 'e_transfer', 'online', 'other'];
const STATUSES = ['received', 'pending', 'failed', 'refunded'];

const clean = (v: any, max = 2000) => String(v ?? '').trim().slice(0, max);
const validId = (v: any) => typeof v === 'string' && /^[a-zA-Z0-9_-]{6,80}$/.test(v.trim());
const validDate = (v: any) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function validateDonation(input: any, existing: any) {
  const donor_id = clean(input?.donor_id || existing?.donor_id, 80);
  if (!validId(donor_id)) return { error: 'Choose the donor this gift belongs to.' };
  const amount = Number(input?.amount ?? existing?.amount);
  if (!Number.isFinite(amount) || amount <= 0) return { error: 'Enter a gift amount greater than zero.' };
  const donation_date = clean(input?.donation_date ?? existing?.donation_date, 10);
  if (!validDate(donation_date)) return { error: 'Enter a valid gift date.' };
  const donation_type = clean(input?.donation_type ?? existing?.donation_type ?? 'one_time', 40);
  if (!DONATION_TYPES.includes(donation_type)) return { error: 'Choose a valid gift type.' };
  const payment_method = clean(input?.payment_method ?? existing?.payment_method ?? 'e_transfer', 40);
  if (!PAYMENT_METHODS.includes(payment_method)) return { error: 'Choose a valid payment method.' };
  const status = clean(input?.status ?? existing?.status ?? 'received', 20);
  if (!STATUSES.includes(status)) return { error: 'Choose a valid gift status.' };

  return {
    data: {
      donor_id,
      donor_name: clean(input?.donor_name ?? existing?.donor_name, 200),
      amount: Math.round(amount * 100) / 100,
      donation_date,
      donation_type,
      status,
      payment_method,
      campaign_id: clean(input?.campaign_id ?? existing?.campaign_id, 80),
      campaign_name: clean(input?.campaign_name ?? existing?.campaign_name, 200),
      receipt_issued: !!(input?.receipt_issued ?? existing?.receipt_issued),
      receipt_number: clean(input?.receipt_number ?? existing?.receipt_number, 80),
      receipt_date: clean(input?.receipt_date ?? existing?.receipt_date, 10),
      in_kind_description: clean(input?.in_kind_description ?? existing?.in_kind_description, 1000),
      in_kind_value: input?.in_kind_value !== undefined && input?.in_kind_value !== ''
        ? Math.round((Number(input.in_kind_value) || 0) * 100) / 100
        : existing?.in_kind_value,
      notes: clean(input?.notes ?? existing?.notes, 5000),
    },
  };
}

async function recalcAndReport(svc: any, donorIds: string[], userName = '') {
  const ids = Array.from(new Set(donorIds.filter(Boolean)));
  try {
    await recalcDonorSummaries(svc.entities, ids);
    try {
      await generateRecommendationsForDonors(svc, ids, { source: 'gift_change', userName: userName || 'Gift processing' });
    } catch (intelError) {
      console.log('donorGift: recommendation refresh failed', ids, intelError?.message || intelError);
    }
    return 'ok';
  } catch (error) {
    console.log('donorGift: summary recalculation failed', ids, error?.message || error);
    for (const id of ids) {
      await logSyncIssue(svc, {
        donor_id: id,
        issue_type: 'recalc_failed',
        details: `Gift change summary update failed: ${String(error?.message || error).slice(0, 200)}`,
      });
    }
    return 'failed';
  }
}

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
      return Response.json({ error: 'You do not have permission to change gift records.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    if (action === 'create' || action === 'update') {
      const existing = action === 'update'
        ? await svc.entities.Donation.get(clean(body?.donation_id, 80)).catch(() => null)
        : null;
      if (action === 'update' && !existing) {
        return Response.json({ error: 'This gift could not be found.' }, { status: 404 });
      }
      const checked = validateDonation(body?.donation || {}, existing);
      if (checked.error) return Response.json({ error: checked.error }, { status: 400 });

      // A donor record must exist before a gift can be attached to it.
      const donor = await svc.entities.Donor.get(checked.data.donor_id).catch(() => null);
      if (!donor) return Response.json({ error: 'Choose a valid donor.' }, { status: 400 });

      let donation;
      if (action === 'create') {
        donation = await svc.entities.Donation.create({
          ...checked.data,
          source: 'manual',
          recorded_by: user.id || '',
          recorded_by_name: user.full_name || user.email || '',
        });
      } else {
        // Source and payment reference are never rewritten by staff edits.
        donation = await svc.entities.Donation.update(existing.id, checked.data);
      }

      const affected = [checked.data.donor_id];
      if (existing?.donor_id && existing.donor_id !== checked.data.donor_id) affected.push(existing.donor_id);
      const summary_sync = await recalcAndReport(svc, affected, user.full_name || user.email || '');
      return Response.json({ ok: true, donation, summary_sync });
    }

    if (action === 'delete') {
      if (!validId(body?.donation_id)) {
        return Response.json({ error: 'Choose a valid gift.' }, { status: 400 });
      }
      const existing = await svc.entities.Donation.get(body.donation_id.trim()).catch(() => null);
      if (!existing) return Response.json({ error: 'This gift could not be found.' }, { status: 404 });
      await svc.entities.Donation.delete(existing.id);
      const summary_sync = await recalcAndReport(svc, [existing.donor_id], user.full_name || user.email || '');
      return Response.json({ ok: true, summary_sync });
    }

    return Response.json({ error: 'Choose what to do with this gift.' }, { status: 400 });
  } catch (error) {
    console.log('donorGift failed:', error?.message || error);
    return Response.json({ error: 'The gift could not be saved.' }, { status: 500 });
  }
}