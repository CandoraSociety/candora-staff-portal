import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isDonorAdmin, hasModuleAccess, DONOR_MODULE } from '../../shared/donorAccess.ts';
import { clean, validId } from '../../shared/donorHelpers.ts';
import {
  prepareBulkCommunication,
  sendPreparedBulkCommunication,
  sendIndividualCommunication,
  recordManualCommunication,
  recordConsent,
  setDoNotContactState,
  ensureCommunicationToken,
  preferenceUrl,
} from '../../shared/donorCommunications.ts';

export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const svc = base44.asServiceRole;
    if (!isDonorAdmin(user) && !(await hasModuleAccess(svc, user, DONOR_MODULE))) {
      return Response.json({ error: 'You do not have permission to manage donor communications.' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const action = clean(body?.action, 50);
    const appUrl = req.headers.get('X-Base44-App-Url') || 'https://candora360.ca';

    if (action === 'prepareBulk') {
      const result = await prepareBulkCommunication(svc, user, body, appUrl);
      if (result?.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'sendBulk') {
      const result = await sendPreparedBulkCommunication(svc, base44, user, clean(body?.bulk_id, 80), appUrl, body?.confirm === true);
      if (result?.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'sendIndividual') {
      const result = await sendIndividualCommunication(svc, base44, user, body, appUrl);
      if (result?.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'record') {
      const result = await recordManualCommunication(svc, user, body);
      if (result?.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'recordConsent') {
      const result = await recordConsent(svc, user, body);
      if (result?.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'setDoNotContact') {
      const result = await setDoNotContactState(svc, user, clean(body?.donor_id, 80), body?.do_not_contact === true, clean(body?.reason, 2000));
      if (result?.error) return Response.json({ error: result.error }, { status: result.status || 400 });
      return Response.json(result);
    }
    if (action === 'preferenceLink') {
      const donorId = clean(body?.donor_id, 80);
      if (!validId(donorId)) return Response.json({ error: 'Choose a valid donor.' }, { status: 400 });
      const donor = await svc.entities.Donor.get(donorId).catch(() => null);
      if (!donor) return Response.json({ error: 'This donor could not be found.' }, { status: 404 });
      const token = await ensureCommunicationToken(svc, donor);
      return Response.json({ url: preferenceUrl(appUrl, token), token });
    }
    return Response.json({ error: 'Choose a donor communication action.' }, { status: 400 });
  } catch (error) {
    console.log('donorCommunication failed:', error?.message || error);
    return Response.json({ error: 'The donor communication operation could not be completed.' }, { status: 500 });
  }
}