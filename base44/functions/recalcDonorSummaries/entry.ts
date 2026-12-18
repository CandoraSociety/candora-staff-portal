import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { recalcDonorSummaries } from '../../shared/donorSummary.ts';
import { isDonorAdmin, hasModuleAccess, DONOR_MODULE, logSyncIssue } from '../../shared/donorAccess.ts';

// Recalculates the stored recorded giving summary on donor records from their
// complete gift history.
//
// Authorization:
//   - one donor (donor_id) or a short list (donor_ids, up to 50): donor
//     management staff (donor module permission) or administrators.
//   - every donor (all: true): administrators only. Never triggered by page
//     loads; the scheduled integrity check runs automatically instead.
// Inputs are validated and errors never reveal donor information.
export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    const admin = isDonorAdmin(user);
    if (!admin && !(await hasModuleAccess(svc, user, DONOR_MODULE))) {
      return Response.json({ error: 'You do not have permission to recalculate donor summaries.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const validId = (v: any) => typeof v === 'string' && /^[a-zA-Z0-9_-]{6,80}$/.test(v.trim());
    let ids: string[] = [];

    if (body?.all === true) {
      if (!admin) {
        return Response.json({ error: 'Only an administrator can recalculate every donor.' }, { status: 403 });
      }
      let cursor: string | undefined;
      for (let i = 0; i < 200; i++) {
        const page = await svc.entities.Donor.filter({}, { limit: 500, ...(cursor ? { cursor } : {}) });
        const items = Array.isArray(page) ? page : (page?.items || []);
        ids.push(...items.map((d: any) => d.id));
        cursor = page?.next_cursor;
        if (!cursor || !page?.has_more) break;
      }
    } else if (body?.donor_id !== undefined) {
      if (!validId(body.donor_id)) {
        return Response.json({ error: 'Choose a valid donor.' }, { status: 400 });
      }
      ids = [body.donor_id.trim()];
    } else if (Array.isArray(body?.donor_ids)) {
      const raw = body.donor_ids;
      if (raw.length > 50 && !admin) {
        return Response.json({ error: 'Choose fewer donors at a time.' }, { status: 403 });
      }
      const cleaned = raw.filter(validId).map((v: string) => v.trim());
      if (cleaned.length !== raw.length) {
        return Response.json({ error: 'Choose valid donors.' }, { status: 400 });
      }
      ids = Array.from(new Set(cleaned)).slice(0, 5000);
    } else {
      return Response.json({ error: 'Choose a donor to recalculate.' }, { status: 400 });
    }

    if (!ids.length) {
      return Response.json({ error: 'Choose a donor to recalculate.' }, { status: 400 });
    }

    try {
      const updated = await recalcDonorSummaries(svc.entities, ids);
      return Response.json({ updated });
    } catch (error) {
      console.log('recalcDonorSummaries failed:', error?.message || error);
      for (const id of ids.slice(0, 100)) {
        await logSyncIssue(svc, {
          donor_id: id,
          issue_type: 'recalc_failed',
          details: `Summary recalculation failed: ${String(error?.message || error).slice(0, 200)}`,
        });
      }
      return Response.json({ error: 'The donor summary could not be recalculated.' }, { status: 500 });
    }
  } catch (error) {
    console.log('recalcDonorSummaries error:', error?.message || error);
    return Response.json({ error: 'The donor summary could not be recalculated.' }, { status: 500 });
  }
}