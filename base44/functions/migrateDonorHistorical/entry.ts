import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isDonorAdmin } from '../../shared/donorAccess.ts';

// One-time historical preservation migration. Separate from routine summary
// recalculation so gift processing can never trigger or repeat it.
//
// For every donor whose original imported values have not yet been recorded
// (imported_total unset):
//   - the legacy stored aggregate (total_donated) and dates are preserved as
//     the original imported values (imported_*), with source
//     'legacy_donor_record';
//   - if the legacy aggregate is larger than recorded gifts, the difference is
//     stored only as an unverified ESTIMATE (historical_estimated_total) and
//     the donor is flagged for review. It is never treated as verified and
//     never added to recorded totals.
// Idempotent: donors that already carry imported_total are skipped. Admins only.
const round2 = (n: any) => Math.round((Number(n) || 0) * 100) / 100;

export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isDonorAdmin(user)) {
      return Response.json({ error: 'Only an administrator can run the historical migration.' }, { status: 403 });
    }

    const svc = base44.asServiceRole;
    const donors: any[] = [];
    let cursor: string | undefined;
    for (let i = 0; i < 200; i++) {
      const page = await svc.entities.Donor.filter({}, { limit: 500, ...(cursor ? { cursor } : {}) });
      const items = Array.isArray(page) ? page : (page?.items || []);
      donors.push(...items);
      cursor = page?.next_cursor;
      if (!cursor || !page?.has_more) break;
    }

    const now = new Date().toISOString();
    const patches: any[] = [];
    let flagged = 0;

    for (const donor of donors) {
      if (donor.imported_total !== undefined && donor.imported_total !== null) continue;
      const legacy = round2(donor.total_donated || 0);
      const recorded = round2(donor.recorded_total || 0);
      const patch: any = {
        id: donor.id,
        imported_total: 0,
        imported_first_date: '',
        imported_last_date: '',
        imported_source: 'none',
        imported_at: now,
      };
      // The legacy stored total was overwritten with the recorded total by the
      // earlier recalculation for donors who have recorded gifts, so it can only
      // be treated as an original imported aggregate when it is genuinely larger
      // than the recorded gifts, or when the donor has no recorded gifts at all.
      const legacyIsOriginal = legacy > recorded + 0.005 || (recorded === 0 && legacy > 0);
      if (legacyIsOriginal) {
        patch.imported_total = legacy;
        patch.imported_first_date = donor.first_donation_date || '';
        patch.imported_last_date = donor.last_donation_date || '';
        patch.imported_source = 'legacy_donor_record';
        patch.historical_total = legacy;
        patch.historical_first_date = donor.first_donation_date || '';
        patch.historical_last_date = donor.last_donation_date || '';
        patch.historical_overlap = 'unknown';
        patch.historical_status = 'unreconciled';
        if (recorded > 0) {
          patch.historical_estimated_total = round2(legacy - recorded);
          patch.historical_note = 'Unverified estimate: legacy stored total minus recorded gifts. The original imported total is kept in imported_total; confirm the overlap with recorded gifts before treating any part as separate historical giving.';
          flagged += 1;
        } else {
          patch.historical_note = 'Legacy stored total preserved as the original imported aggregate. Confirm with the source list whether it is separate from the recorded gifts.';
        }
      } else {
        patch.imported_source = 'not_available';
        patch.historical_total = 0;
        patch.historical_first_date = '';
        patch.historical_last_date = '';
        patch.historical_estimated_total = 0;
        patch.historical_overlap = 'unknown';
        patch.historical_status = 'none';
      }
      patches.push(patch);
    }

    for (let i = 0; i < patches.length; i += 100) {
      await svc.entities.Donor.bulkUpdate(patches.slice(i, i + 100));
    }

    return Response.json({
      checked: donors.length,
      migrated: patches.length,
      flagged_for_review: flagged,
    });
  } catch (error) {
    console.log('migrateDonorHistorical failed:', error?.message || error);
    return Response.json({ error: 'The historical migration could not be completed.' }, { status: 500 });
  }
}