import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { recalcDonorSummaries } from '../../shared/donorSummary.ts';

// Recalculates the stored giving summary on donor records from their complete
// gift history. Called after a gift is saved or deleted, and with { all: true }
// to backfill every donor. Safe to run repeatedly.
export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const entities = base44.asServiceRole.entities;

    let ids: string[] = [];
    if (body.all) {
      let cursor: string | undefined;
      for (let i = 0; i < 100; i++) {
        const page = await entities.Donor.filter({}, { limit: 500, ...(cursor ? { cursor } : {}) });
        const items = Array.isArray(page) ? page : (page.items || []);
        ids.push(...items.map((d) => d.id));
        cursor = page.next_cursor;
        if (!cursor || !page.has_more) break;
      }
    } else if (body.donor_id) {
      ids = [String(body.donor_id)];
    } else if (Array.isArray(body.donor_ids)) {
      ids = body.donor_ids.map(String);
    }

    if (!ids.length) {
      return Response.json({ error: 'Choose a donor to recalculate.' }, { status: 400 });
    }

    const updated = await recalcDonorSummaries(entities, ids);
    return Response.json({ updated });
  } catch (error) {
    console.log('recalcDonorSummaries failed:', error?.message || error);
    return Response.json({ error: 'The donor summary could not be recalculated.' }, { status: 500 });
  }
}