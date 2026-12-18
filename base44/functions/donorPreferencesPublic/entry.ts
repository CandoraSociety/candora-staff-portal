import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { clean } from '../../shared/donorHelpers.ts';
import { loadConsentsForDonors, consentState } from '../../shared/donorCommunications.ts';

const CHANNEL_PURPOSES = [
  { key: 'email_relationship', channel: 'email', purpose: 'relationship_stewardship', label: 'Email — relationship and stewardship updates' },
  { key: 'email_fundraising', channel: 'email', purpose: 'fundraising_promotional', label: 'Email — fundraising and campaign appeals' },
  { key: 'sms_relationship', channel: 'sms', purpose: 'relationship_stewardship', label: 'Text message — relationship and stewardship updates' },
  { key: 'sms_fundraising', channel: 'sms', purpose: 'fundraising_promotional', label: 'Text message — fundraising and campaign appeals' },
];

function displayName(donor: any) {
  return [donor?.first_name, donor?.last_name].filter(Boolean).join(' ') || donor?.organization || 'Supporter';
}

async function findDonorByToken(svc: any, token: string) {
  if (!token || token.length < 16) return null;
  const found = await svc.entities.Donor.filter({ communication_token: token }, { limit: 1 });
  let donor = Array.isArray(found) ? found[0] : (found?.items || [])[0];
  if (!donor) return null;
  if (donor.merged_into_id) {
    donor = await svc.entities.Donor.get(donor.merged_into_id).catch(() => null);
  }
  return donor;
}

function summaryFor(donor: any, consents: any[]) {
  const today = new Date().toISOString().slice(0, 10);
  const preferences: Record<string, boolean> = {};
  for (const item of CHANNEL_PURPOSES) {
    const state = consentState(donor, consents, item.channel, item.purpose, today);
    preferences[item.key] = state.allowed;
  }
  return {
    donor: {
      first_name: donor.first_name || '',
      last_name: donor.last_name || '',
      organization: donor.organization || '',
      name: displayName(donor),
      email: donor.email || '',
      phone: donor.phone || '',
      do_not_contact: !!donor.do_not_contact,
    },
    preferences,
    purposes: CHANNEL_PURPOSES,
  };
}

export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const body = await req.json().catch(() => ({}));
    const token = clean(body?.token, 120);
    const donor = await findDonorByToken(svc, token);
    if (!donor) return Response.json({ error: 'This preference link is not valid or has expired.' }, { status: 404 });

    if (body?.action === 'update') {
      const incoming = body?.preferences || {};
      const now = new Date().toISOString();
      const consents = await loadConsentsForDonors(svc, [donor.id]);
      const current = summaryFor(donor, consents.get(donor.id) || []);
      const changes: any[] = [];
      for (const item of CHANNEL_PURPOSES) {
        if (typeof incoming[item.key] !== 'boolean') continue;
        if (incoming[item.key] === current.preferences[item.key]) continue;
        changes.push({
          donor_id: donor.id,
          donor_name: displayName(donor),
          channel: item.channel,
          purpose: item.purpose,
          status: incoming[item.key] ? 'express' : 'withdrawn',
          recorded_at: now,
          source: 'Public donor preference page',
          withdrawn_at: incoming[item.key] ? '' : now,
          evidence: 'Updated by the donor through their scoped preference link.',
          notes: item.label,
          recorded_by_name: 'Donor self-service',
        });
      }
      if (typeof incoming.do_not_contact === 'boolean' && incoming.do_not_contact !== !!donor.do_not_contact) {
        await svc.entities.Donor.update(donor.id, { do_not_contact: incoming.do_not_contact });
        changes.push({
          donor_id: donor.id,
          donor_name: displayName(donor),
          channel: 'all',
          purpose: 'all',
          status: incoming.do_not_contact ? 'withdrawn' : 'unknown',
          recorded_at: now,
          source: 'Public donor preference page',
          withdrawn_at: incoming.do_not_contact ? now : '',
          evidence: 'Updated by the donor through their scoped preference link.',
          notes: incoming.do_not_contact ? 'Donor asked not to be contacted.' : 'Donor cleared general do-not-contact; consent remains unknown unless separately recorded.',
          recorded_by_name: 'Donor self-service',
        });
      }
      for (const change of changes) await svc.entities.DonorConsent.create(change);
      const fresh = await svc.entities.Donor.get(donor.id);
      const freshConsents = await loadConsentsForDonors(svc, [donor.id]);
      return Response.json({ ok: true, updated: changes.length, ...summaryFor(fresh, freshConsents.get(donor.id) || []) });
    }

    const consents = await loadConsentsForDonors(svc, [donor.id]);
    return Response.json(summaryFor(donor, consents.get(donor.id) || []));
  } catch (error) {
    console.log('donorPreferencesPublic failed:', error?.message || error);
    return Response.json({ error: 'The donor preference page could not be loaded.' }, { status: 500 });
  }
}