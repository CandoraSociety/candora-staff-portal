import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isDonorAdmin, hasModuleAccess, DONOR_MODULE } from '../../shared/donorAccess.ts';
import { clean, validId } from '../../shared/donorHelpers.ts';
import {
  scanDuplicateDonors,
  listDuplicateReviews,
  dismissDuplicateReview,
  mergeDonors,
  archiveDonor,
  restoreDonor,
  donorDataQuality,
} from '../../shared/donorAdministration.ts';
import { setDoNotContactState } from '../../shared/donorCommunications.ts';

export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const svc = base44.asServiceRole;
    if (!isDonorAdmin(user) && !(await hasModuleAccess(svc, user, DONOR_MODULE))) {
      return Response.json({ error: 'You do not have permission to administer donor records.' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const action = clean(body?.action, 50);

    if (action === 'scanDuplicates') {
      return Response.json(await scanDuplicateDonors(svc, user));
    }
    if (action === 'listDuplicates') {
      return Response.json({ reviews: await listDuplicateReviews(svc) });
    }
    if (action === 'dismissDuplicate') {
      const reviewId = clean(body?.review_id, 80);
      if (!validId(reviewId)) return Response.json({ error: 'Choose a valid duplicate review.' }, { status: 400 });
      const result = await dismissDuplicateReview(svc, user, reviewId, body?.reason || '');
      if (result?.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'merge') {
      if (!isDonorAdmin(user)) return Response.json({ error: 'Only an administrator can merge donor records.' }, { status: 403 });
      const result = await mergeDonors(svc, user, body);
      if (result?.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'archive') {
      const donorId = clean(body?.donor_id, 80);
      if (!validId(donorId)) return Response.json({ error: 'Choose a valid donor.' }, { status: 400 });
      const result = await archiveDonor(svc, user, donorId, body?.reason || '');
      if (result?.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'restore') {
      const donorId = clean(body?.donor_id, 80);
      if (!validId(donorId)) return Response.json({ error: 'Choose a valid donor.' }, { status: 400 });
      const result = await restoreDonor(svc, user, donorId, body?.reason || '');
      if (result?.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'setDoNotContact') {
      const result = await setDoNotContactState(svc, user, clean(body?.donor_id, 80), body?.do_not_contact === true, body?.reason || '');
      if (result?.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'quality') {
      return Response.json(await donorDataQuality(svc));
    }
    return Response.json({ error: 'Choose a donor administration action.' }, { status: 400 });
  } catch (error) {
    console.log('donorAdmin failed:', error?.message || error);
    return Response.json({ error: 'The donor administration operation could not be completed.' }, { status: 500 });
  }
}