import { secrets } from 'base44:runtime';
import { sendSystemEmail } from './systemMail.ts';
import { shell, paragraph } from './systemEmailHtml.ts';
import {
  loadAllPages,
  buildCriteriaCondition,
  resolveSpecialConditionIds,
} from './donorGroups.ts';
import { SYSTEM_GROUPS, systemGroupCondition } from './donorIntelligenceConfig.ts';
import { pageItems, chunkArray, clean, orgTodayString } from './donorHelpers.ts';

export const DONOR_SMS_FROM = '+15877142554';
export const DONOR_EMAIL_MAX = 200;
export const DONOR_SMS_MAX = 200;

export const PURPOSES = ['transactional', 'relationship_stewardship', 'charitable_fundraising', 'fundraising_promotional', 'other'];
export const CONSENT_STATUSES = ['express', 'implied', 'withdrawn', 'unknown'];
export const CHANNELS = ['email', 'sms'];
export const CONSENT_CHANNELS = ['all', 'email', 'sms', 'phone', 'mail'];
export const CONSENT_PURPOSES = ['all', 'transactional', 'relationship_stewardship', 'charitable_fundraising', 'fundraising_promotional', 'other'];

export function isFundraisingPurpose(purpose: string) {
  return purpose === 'charitable_fundraising' || purpose === 'fundraising_promotional';
}

function addYearsDate(dateStr: any, years: number) {
  const value = String(dateStr || '').slice(0, 10);
  if (!value) return '';
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  date.setUTCFullYear(date.getUTCFullYear() + years);
  return date.toISOString().slice(0, 10);
}

export function impliedConsentExpiry(record: any, donor: any) {
  const dates: string[] = [];
  if (record?.expires_at) dates.push(String(record.expires_at).slice(0, 10));
  if (record?.qualifying_event_date) dates.push(addYearsDate(record.qualifying_event_date, 2));
  if (donor?.recorded_last_date) dates.push(addYearsDate(donor.recorded_last_date, 2));
  return dates.filter(Boolean).sort().pop() || '';
}

export function validEmail(value: any) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

export function normalizePhone(raw: any) {
  const digits = String(raw || '').replace(/[^\d+]/g, '');
  if (!digits) return null;
  if (digits.startsWith('+')) return /^\+\d{8,15}$/.test(digits) ? digits : null;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return null;
}

export function donorDisplayName(donor: any) {
  return [donor?.first_name, donor?.last_name].filter(Boolean).join(' ') || donor?.organization || 'Donor';
}

export function validDonorId(value: any) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{6,80}$/.test(value.trim());
}

export function andQuery(base: any, condition: any) {
  if (!condition || Object.keys(condition).length === 0) return base || {};
  if (!base || Object.keys(base).length === 0) return condition;
  return { $and: [base, condition] };
}

export function notArchivedCondition() {
  return {
    $or: [
      { archived: { $exists: false } },
      { archived: { $ne: true } },
    ],
  };
}

function impossibleQuery() {
  return { id: '000000000000000000000000' };
}

function searchCondition(search: string) {
  const q = String(search || '').trim();
  if (!q) return null;
  const rx = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  return {
    $or: [
      { first_name: rx }, { last_name: rx }, { organization: rx },
      { email: rx }, { phone: rx }, { city: rx }, { tags: rx },
    ],
  };
}

export function buildFilteredDonorQuery(filters: any = {}, includeArchived = false) {
  const and: any[] = [];
  const search = searchCondition(filters?.search);
  if (search) and.push(search);
  if (filters?.level && filters.level !== 'all') and.push({ giving_level: filters.level });
  if (filters?.type && filters.type !== 'all') and.push({ donor_type: filters.type });
  const activity = filters?.activity || 'all';
  if (activity === 'active') {
    const cutoff = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
    and.push({ recorded_last_date: { $gte: cutoff } });
  } else if (activity === 'lapsed') {
    const cutoff = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
    and.push({
      $or: [
        { recorded_last_date: '' },
        { recorded_last_date: null },
        { recorded_last_date: { $exists: false } },
        { recorded_last_date: { $lt: cutoff } },
      ],
    });
  } else if (activity === 'never') {
    and.push({ $or: [{ recorded_gift_count: 0 }, { recorded_gift_count: { $exists: false } }] });
  } else if (activity === 'needs_review') {
    and.push({ needs_review: true });
  }
  const classification = filters?.classification || 'all';
  if (classification && classification !== 'all') {
    if (['prospect', 'new', 'active', 'lapsed', 'inactive'].includes(classification)) {
      and.push({ lifecycle_status: classification });
    } else if (['first_time', 'returning', 'recurring', 'major', 'historical', 'needs_review'].includes(classification)) {
      and.push({ giving_characteristics: classification });
    }
  }
  if (!includeArchived) and.push(notArchivedCondition());
  if (and.length === 0) return {};
  if (and.length === 1) return and[0];
  return { $and: and };
}

async function loadDonorsByIds(svc: any, ids: string[]) {
  const out: any[] = [];
  const unique = Array.from(new Set((ids || []).filter(validDonorId).map((id) => id.trim())));
  for (const part of chunkArray(unique, 100)) {
    const page = await svc.entities.Donor.filter({ id: { $in: part } }, { limit: 500 });
    out.push(...pageItems(page));
  }
  return out;
}

async function resolveGroupQuery(svc: any, groupId: string) {
  const id = String(groupId || '').trim();
  if (!id) return null;
  if (id.startsWith('system:')) {
    const key = id.slice(7);
    const def = SYSTEM_GROUPS.find((g: any) => g.key === key);
    if (!def) return null;
    const cond = systemGroupCondition(key);
    if (cond) return cond;
    if (key === 'outstanding_followups') {
      const ids = await resolveSpecialConditionIds(svc, [{ field: 'open_task_count', operator: 'gte', value: '1' }]);
      return ids && ids.size ? { id: { $in: [...ids] } } : impossibleQuery();
    }
    return impossibleQuery();
  }
  if (!validDonorId(id)) return null;
  const group = await svc.entities.DonorGroup.get(id).catch(() => null);
  if (!group) return null;
  if (group.group_type === 'manual') {
    const members = await loadAllPages(svc, 'DonorGroupMember', { group_id: group.id }, '-created_date', 500);
    const ids = members.map((m: any) => m.donor_id).filter(Boolean);
    return ids.length ? { id: { $in: ids } } : impossibleQuery();
  }
  const built = buildCriteriaCondition(group.criteria);
  let query = built.query || {};
  if (built.special?.length) {
    const ids = await resolveSpecialConditionIds(svc, built.special);
    if (!ids || ids.size === 0) return impossibleQuery();
    query = andQuery(query, { id: { $in: [...ids] } });
  }
  return query && Object.keys(query).length ? query : {};
}

export async function resolveSelectionDonors(svc: any, selection: any = {}) {
  const type = clean(selection?.type || 'all', 40);
  if (type === 'selected') {
    const ids = Array.isArray(selection?.donor_ids) ? selection.donor_ids : [];
    return loadDonorsByIds(svc, ids);
  }
  if (type === 'filtered') {
    const query = buildFilteredDonorQuery(selection?.filters || {}, selection?.include_archived === true);
    return loadAllPages(svc, 'Donor', query, '-created_date', 500);
  }
  if (type === 'group') {
    const groupQuery = await resolveGroupQuery(svc, selection?.group_id);
    if (!groupQuery) return [];
    const search = searchCondition(selection?.search || '');
    let query = andQuery(groupQuery, search || {});
    if (selection?.include_archived !== true) query = andQuery(query, notArchivedCondition());
    return loadAllPages(svc, 'Donor', query, '-created_date', 500);
  }
  if (type === 'campaign') {
    const campaignId = clean(selection?.campaign_id, 80);
    if (!campaignId) return [];
    const gifts = await loadAllPages(svc, 'Donation', { campaign_id: campaignId }, '-donation_date', 500);
    const ids = Array.from(new Set(gifts.map((g: any) => g.donor_id).filter(validDonorId)));
    return loadDonorsByIds(svc, ids);
  }
  if (type === 'archived') {
    return loadAllPages(svc, 'Donor', { archived: true }, '-archived_at', 500);
  }
  if (type === 'all') {
    const query = selection?.include_archived === true ? {} : notArchivedCondition();
    return loadAllPages(svc, 'Donor', query, '-created_date', 500);
  }
  return [];
}

export async function loadConsentsForDonors(svc: any, donorIds: string[]) {
  const map = new Map<string, any[]>();
  const unique = Array.from(new Set((donorIds || []).filter(Boolean)));
  for (const part of chunkArray(unique, 100)) {
    const rows = await loadAllPages(svc, 'DonorConsent', { donor_id: { $in: part } }, '-created_date', 500);
    for (const row of rows) {
      const list = map.get(row.donor_id) || [];
      list.push(row);
      map.set(row.donor_id, list);
    }
  }
  for (const [id, list] of map.entries()) {
    list.sort((a, b) => String(b.recorded_at || b.created_date || '').localeCompare(String(a.recorded_at || a.created_date || '')));
    map.set(id, list);
  }
  return map;
}

function latestConsent(records: any[], channel: string, purpose: string) {
  const matches = (records || []).filter((r) => {
    const channelMatch = r.channel === channel || r.channel === 'all';
    const purposeMatch = r.purpose === purpose
      || r.purpose === 'all'
      || (isFundraisingPurpose(purpose) && isFundraisingPurpose(r.purpose));
    return channelMatch && purposeMatch;
  });
  return matches[0] || null;
}

export function consentState(donor: any, records: any[], channel: string, purpose: string, today = orgTodayString()) {
  if (donor?.do_not_contact) {
    return {
      allowed: false,
      status: 'withdrawn',
      reason: 'General do-not-contact is set.',
      record: null,
    };
  }
  const record = latestConsent(records || [], channel, purpose);
  if (record) {
    const status = CONSENT_STATUSES.includes(record.status) ? record.status : 'unknown';
    if (status === 'withdrawn') {
      return { allowed: false, status, reason: `Consent withdrawn for ${purpose.replace(/_/g, ' ')} (${channel}).`, record };
    }
    if (status === 'express') return { allowed: true, status, reason: '', record };
    if (status === 'implied') {
      const expiry = impliedConsentExpiry(record, donor);
      if (!expiry) {
        return { allowed: false, status: 'implied', reason: 'Implied consent has no reliable expiry basis.', record };
      }
      if (expiry < today) {
        return { allowed: false, status: 'implied', reason: `Implied consent expired on ${expiry}.`, record };
      }
      if (channel === 'sms' && isFundraisingPurpose(purpose)) {
        return { allowed: false, status: 'implied', reason: 'Fundraising or promotional SMS requires express consent.', record };
      }
      return { allowed: true, status: 'implied', reason: '', record };
    }
  }
  if (purpose === 'transactional') {
    return { allowed: true, status: 'transactional_exemption', reason: '', record };
  }
  if (purpose === 'relationship_stewardship') {
    return { allowed: true, status: 'non_commercial_stewardship', reason: '', record };
  }
  if (purpose === 'charitable_fundraising') {
    if (channel === 'email') {
      return { allowed: true, status: 'charitable_fundraising_exemption', reason: '', record };
    }
    return { allowed: false, status: 'unknown', reason: 'Express SMS consent is required for charitable fundraising text messages.', record };
  }
  if (purpose === 'fundraising_promotional') {
    if (channel === 'sms') {
      return { allowed: false, status: 'unknown', reason: 'Promotional SMS requires express consent.', record };
    }
    return { allowed: false, status: 'unknown', reason: 'Consent is required for promotional communications.', record };
  }
  return { allowed: false, status: 'unknown', reason: 'Consent unknown for this communication purpose.', record };
}

export function communicationEligibility(donor: any, consents: any[], channel: string, purpose: string, today = orgTodayString(), overrideRecipient = '') {
  const name = donorDisplayName(donor);
  if (!donor) return { eligible: false, category: 'missing', reason: 'Donor record not found.', donor_name: name, recipient: '' };
  if (donor.merged_into_id) {
    return { eligible: false, category: 'archived', reason: `Merged into ${donor.merged_into_name || 'another donor record'}.`, donor_name: name, recipient: '' };
  }
  if (donor.archived) {
    return { eligible: false, category: 'archived', reason: 'Donor is archived.', donor_name: name, recipient: '' };
  }
  let recipient = String(overrideRecipient || '').trim();
  if (!recipient) recipient = channel === 'email' ? String(donor.email || '').trim() : String(donor.phone || '').trim();
  if (!recipient) {
    return { eligible: false, category: 'missing_contact', reason: channel === 'email' ? 'No email address on file.' : 'No phone number on file.', donor_name: name, recipient: '' };
  }
  if (channel === 'email' && !validEmail(recipient)) {
    return { eligible: false, category: 'invalid_contact', reason: 'Email address is not valid.', donor_name: name, recipient };
  }
  if (channel === 'sms' && !normalizePhone(recipient)) {
    return { eligible: false, category: 'invalid_contact', reason: 'Phone number is not valid.', donor_name: name, recipient };
  }
  const consent = consentState(donor, consents || [], channel, purpose, today);
  if (!consent.allowed) {
    return {
      eligible: false,
      category: consent.status === 'withdrawn' ? 'consent_withdrawn' : 'consent_restriction',
      reason: consent.reason,
      consent_status: consent.status,
      donor_name: name,
      recipient: channel === 'sms' ? normalizePhone(recipient) || recipient : recipient,
    };
  }
  return {
    eligible: true,
    category: '',
    reason: '',
    consent_status: consent.status,
    donor_name: name,
    recipient: channel === 'sms' ? normalizePhone(recipient) || recipient : recipient,
  };
}

export function renderDonorTemplate(text: any, donor: any) {
  const name = donorDisplayName(donor);
  const first = donor?.first_name || (donor?.organization ? donor.organization : 'friend');
  const last = donor?.last_name || '';
  const values: Record<string, string> = {
    first_name: first,
    last_name: last,
    full_name: [donor?.first_name, donor?.last_name].filter(Boolean).join(' ') || name,
    donor_name: name,
    organization: donor?.organization || '',
    total_giving: `$${(Number(donor?.recorded_total) || 0).toFixed(2)}`,
    last_gift_date: donor?.recorded_last_date || '',
    last_gift_amount: `$${(Number(donor?.recorded_last_amount) || 0).toFixed(2)}`,
    assigned_staff: donor?.assigned_to_name || '',
    today: orgTodayString(),
  };
  return String(text || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match;
  });
}

export function plainPreview(text: any, max = 320) {
  const cleanText = String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
  return cleanText.length > max ? `${cleanText.slice(0, max - 1)}…` : cleanText;
}

export function donorEmailHtml({ subject, message, footerNote }: any) {
  const htmlBody = String(message || '')
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => paragraph(part.replace(/\n/g, '<br/>')))
    .join('');
  return shell({
    heading: subject || '',
    body: htmlBody,
    footerNote: footerNote || 'Candora Society · candora360.ca',
  });
}

export async function ensureCommunicationToken(svc: any, donor: any) {
  if (donor?.communication_token) return donor.communication_token;
  const token = crypto.randomUUID();
  await svc.entities.Donor.update(donor.id, { communication_token: token });
  donor.communication_token = token;
  return token;
}

export function preferenceUrl(appUrl: string, token: string) {
  const base = String(appUrl || '').replace(/\/+$/, '');
  return token && base ? `${base}/donor-preferences/${token}` : '';
}

export async function sendDonorEmailMessage(base44: any, { to, subject, message, html, fromName = 'Candora Society', replyTo = null, attachment = null }: any) {
  return sendSystemEmail(base44, {
    to,
    subject,
    html: html || donorEmailHtml({ subject, message }),
    fromName,
    replyTo,
    attachment,
  });
}

function mapTwilioStatus(status: string) {
  const s = String(status || '').toLowerCase();
  if (s === 'delivered') return 'delivered';
  if (s === 'sent') return 'sent';
  if (s === 'failed') return 'failed';
  if (s === 'undelivered') return 'undelivered';
  return 'submitted';
}

export async function sendDonorSmsMessage({ to, body, statusCallback = '' }: any) {
  const phone = normalizePhone(to);
  if (!phone) return { ok: false, status: 'invalid', reason: 'Phone number is not valid.' };
  try {
    const accountSid = secrets.get('TWILIO_ACCOUNT_SID');
    const authToken = secrets.get('TWILIO_AUTH_TOKEN');
    const form = new URLSearchParams({ To: phone, From: DONOR_SMS_FROM, Body: String(body || '').trim() });
    if (statusCallback) form.append('StatusCallback', statusCallback);
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + btoa(`${accountSid}:${authToken}`),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, status: 'failed', reason: data?.message || `Twilio rejected the message (${res.status})`, code: data?.code || null };
    }
    return { ok: true, sid: data.sid, status: mapTwilioStatus(data.status), provider: 'twilio', to: data.to, from: data.from };
  } catch (error) {
    return { ok: false, status: 'failed', reason: error.message };
  }
}

export async function recordDonorCommunication(svc: any, payload: any, donor: any = null) {
  const sentAt = payload.sent_at || new Date().toISOString();
  const record = await svc.entities.DonorCommunication.create({
    ...payload,
    sent_at: sentAt,
    body_preview: payload.body_preview || plainPreview(payload.body || payload.subject || '', 320),
  });
  if (payload.donor_id) {
    try {
      const current = donor || await svc.entities.Donor.get(payload.donor_id).catch(() => null);
      const previous = current?.last_communication_at ? new Date(current.last_communication_at).getTime() : 0;
      if (current && new Date(sentAt).getTime() >= previous) {
        await svc.entities.Donor.update(payload.donor_id, {
          last_communication_at: sentAt,
          last_communication_channel: payload.channel === 'sms' ? 'sms' : 'email',
          last_communication_subject: payload.subject || '',
          last_communication_status: payload.status || '',
          last_communication_type: payload.message_type || '',
          last_communication_bulk_id: payload.bulk_id || '',
        });
      }
    } catch (error) {
      console.log('recordDonorCommunication: donor last communication update failed', error?.message || error);
    }
  }
  return record;
}

export async function prepareBulkCommunication(svc: any, user: any, body: any, appUrl: string) {
  const channel = body?.channel === 'sms' ? 'sms' : 'email';
  const purpose = PURPOSES.includes(body?.purpose) ? body.purpose : 'relationship_stewardship';
  const subject = clean(body?.subject, 300);
  const message = clean(body?.message, 20000);
  if (channel === 'email' && !subject) return { error: 'Add a subject line.' };
  if (!message) return { error: 'Write the message to send.' };
  const selection = body?.selection || { type: 'selected', donor_ids: Array.isArray(body?.donor_ids) ? body.donor_ids : [] };
  const donors = await resolveSelectionDonors(svc, selection);
  if (!donors.length) return { error: 'No donors match this selection.' };

  const consentMap = await loadConsentsForDonors(svc, donors.map((d) => d.id));
  const today = orgTodayString();
  const eligible: any[] = [];
  const exclusions: any[] = [];
  const seenRecipients = new Map<string, any>();
  const duplicateRecipients: any[] = [];

  for (const donor of donors) {
    const check = communicationEligibility(donor, consentMap.get(donor.id) || [], channel, purpose, today);
    if (!check.eligible) {
      exclusions.push({ donor_id: donor.id, donor_name: check.donor_name, reason: check.reason, category: check.category });
      continue;
    }
    const key = channel === 'sms' ? normalizePhone(check.recipient) || check.recipient : check.recipient.toLowerCase();
    if (seenRecipients.has(key)) {
      const first = seenRecipients.get(key);
      exclusions.push({
        donor_id: donor.id,
        donor_name: check.donor_name,
        reason: `Duplicate recipient address already included for ${first.donor_name}.`,
        category: 'duplicate_recipient',
      });
      const dup = duplicateRecipients.find((d) => d.recipient === check.recipient);
      if (dup) {
        dup.donor_ids.push(donor.id);
        dup.donor_names.push(check.donor_name);
      } else {
        duplicateRecipients.push({ recipient: check.recipient, donor_ids: [first.donor_id, donor.id], donor_names: [first.donor_name, check.donor_name] });
      }
      continue;
    }
    const entry = {
      donor_id: donor.id,
      donor_name: check.donor_name,
      recipient: check.recipient,
      contact_id: '',
      consent_status: check.consent_status || 'unknown',
    };
    seenRecipients.set(key, entry);
    eligible.push(entry);
  }

  const exclusionSummary: Record<string, number> = {};
  for (const row of exclusions) exclusionSummary[row.category] = (exclusionSummary[row.category] || 0) + 1;
  const limit = channel === 'sms' ? DONOR_SMS_MAX : DONOR_EMAIL_MAX;
  const canSend = eligible.length > 0 && eligible.length <= limit;
  const blockReason = eligible.length === 0
    ? 'No eligible recipients after applying contact and consent rules.'
    : (eligible.length > limit ? `This selection has ${eligible.length} eligible recipients; the provider limit is ${limit} per send. Narrow the selection.` : '');

  const firstDonor = donors.find((d) => d.id === eligible[0]?.donor_id) || donors[0];
  const sampleRendered = eligible.length
    ? renderDonorTemplate(message, firstDonor)
    : renderDonorTemplate(message, firstDonor);

  const bulk = await svc.entities.DonorBulkCommunication.create({
    channel,
    purpose,
    subject,
    message,
    template_key: clean(body?.template_key, 80),
    selection_type: clean(selection?.type || 'selected', 40),
    selection_description: clean(body?.selection_description || selection?.description || '', 300),
    selection,
    recipients: eligible,
    exclusions,
    duplicate_recipients: duplicateRecipients,
    total_selected: donors.length,
    eligible_count: eligible.length,
    excluded_count: exclusions.length,
    exclusion_summary: exclusionSummary,
    sample_rendered: sampleRendered,
    can_send: canSend,
    block_reason: blockReason,
    status: 'prepared',
    created_by_id: user.id || '',
    created_by_name: user.full_name || user.email || '',
    task_id: clean(body?.task_id, 80),
    recommendation_id: clean(body?.recommendation_id, 80),
    campaign_id: clean(body?.campaign_id, 80),
    campaign_name: clean(body?.campaign_name, 200),
  });

  return {
    bulk_id: bulk.id,
    channel,
    purpose,
    subject,
    message,
    total_selected: donors.length,
    eligible_count: eligible.length,
    excluded_count: exclusions.length,
    exclusions: exclusions.slice(0, 200),
    exclusion_summary: exclusionSummary,
    duplicate_recipients: duplicateRecipients,
    sample_rendered: sampleRendered,
    can_send: canSend,
    block_reason: blockReason,
    preview_url_base: appUrl,
    recipients_preview: eligible.slice(0, 20),
  };
}

export async function sendPreparedBulkCommunication(svc: any, base44: any, user: any, bulkId: string, appUrl: string, confirm: boolean, transport: any = {}) {
  if (!confirm) return { error: 'Explicit confirmation is required before sending.' };
  if (!validDonorId(bulkId)) return { error: 'Choose a valid bulk communication.' };
  const bulk = await svc.entities.DonorBulkCommunication.get(bulkId).catch(() => null);
  if (!bulk) return { error: 'This bulk communication could not be found.', status: 404 };
  if (bulk.status === 'completed') {
    return { bulk, already_processed: true, sent: bulk.sent_count || 0, failed: bulk.failed_count || 0 };
  }
  if (!bulk.can_send) return { error: bulk.block_reason || 'This bulk communication cannot be sent.' };
  if (bulk.status === 'sending') {
    // Continue from the existing snapshot; already-recorded recipients are skipped below.
  } else {
    await svc.entities.DonorBulkCommunication.update(bulk.id, { status: 'sending', started_at: new Date().toISOString() });
  }

  const existingComms = await loadAllPages(svc, 'DonorCommunication', { bulk_id: bulk.id }, '-sent_at', 500);
  const successStatuses = new Set(['queued', 'submitted', 'sent', 'delivered']);
  const alreadyHandled = new Set(
    existingComms
      .filter((c: any) => successStatuses.has(c.status))
      .map((c: any) => c.donor_id)
  );
  const recipients = Array.isArray(bulk.recipients) ? bulk.recipients : [];
  let sent = alreadyHandled.size;
  let failed = 0;
  const results: any[] = [];
  const today = orgTodayString();
  const sendEmail = transport?.sendEmail || sendDonorEmailMessage;
  const sendSms = transport?.sendSms || sendDonorSmsMessage;

  for (const recipient of recipients) {
    if (alreadyHandled.has(recipient.donor_id)) {
      results.push({ donor_id: recipient.donor_id, donor_name: recipient.donor_name, ok: true, skipped: true });
      continue;
    }
    const donor = await svc.entities.Donor.get(recipient.donor_id).catch(() => null);
    if (!donor) {
      failed += 1;
      results.push({ donor_id: recipient.donor_id, donor_name: recipient.donor_name, ok: false, reason: 'Donor record not found.' });
      await recordDonorCommunication(svc, {
        donor_id: recipient.donor_id,
        donor_name: recipient.donor_name,
        channel: bulk.channel,
        direction: 'outbound',
        message_type: 'bulk',
        purpose: bulk.purpose,
        subject: bulk.subject || '',
        body: bulk.message || '',
        body_preview: plainPreview(renderDonorTemplate(bulk.message, donor), 320),
        staff_id: user.id || '',
        staff_name: user.full_name || user.email || '',
        recipient: recipient.recipient,
        recipient_name: recipient.donor_name,
        provider: bulk.channel === 'sms' ? 'twilio' : 'brevo',
        status: 'failed',
        failure_reason: 'Donor record not found.',
        template_key: bulk.template_key || '',
        bulk_id: bulk.id,
        task_id: bulk.task_id || '',
        recommendation_id: bulk.recommendation_id || '',
        campaign_id: bulk.campaign_id || '',
        campaign_name: bulk.campaign_name || '',
        consent_status: recipient.consent_status || 'unknown',
        is_personal: false,
      });
      continue;
    }

    // Re-check current donor state, do-not-contact and consent immediately before
    // sending so a change made after the review step is always enforced.
    const freshConsents = await loadConsentsForDonors(svc, [donor.id]);
    const eligibility = communicationEligibility(
      donor,
      freshConsents.get(donor.id) || [],
      bulk.channel,
      bulk.purpose,
      today,
      recipient.recipient
    );
    if (!eligibility.eligible) {
      failed += 1;
      const blockedStatus = eligibility.category === 'consent_withdrawn' || eligibility.category === 'consent_restriction'
        ? 'opted_out'
        : 'failed';
      results.push({
        donor_id: donor.id,
        donor_name: recipient.donor_name || eligibility.donor_name,
        ok: false,
        skipped: true,
        status: blockedStatus,
        reason: eligibility.reason,
      });
      await recordDonorCommunication(svc, {
        donor_id: donor.id,
        donor_name: recipient.donor_name || eligibility.donor_name || donorDisplayName(donor),
        channel: bulk.channel,
        direction: 'outbound',
        message_type: 'bulk',
        purpose: bulk.purpose,
        subject: bulk.subject || '',
        body: bulk.message || '',
        body_preview: plainPreview(renderDonorTemplate(bulk.message, donor), 320),
        staff_id: user.id || '',
        staff_name: user.full_name || user.email || '',
        recipient: recipient.recipient || eligibility.recipient || '',
        recipient_name: recipient.donor_name,
        provider: bulk.channel === 'sms' ? 'twilio' : 'brevo',
        status: blockedStatus,
        failure_reason: eligibility.reason,
        template_key: bulk.template_key || '',
        bulk_id: bulk.id,
        task_id: bulk.task_id || '',
        recommendation_id: bulk.recommendation_id || '',
        campaign_id: bulk.campaign_id || '',
        campaign_name: bulk.campaign_name || '',
        related_gift_id: bulk.purpose === 'relationship_stewardship' ? (donor.recorded_last_gift_id || '') : '',
        related_gift_date: bulk.purpose === 'relationship_stewardship' ? (donor.recorded_last_date || '') : '',
        consent_status: eligibility.consent_status || recipient.consent_status || 'unknown',
        is_personal: false,
      }, donor);
      continue;
    }

    const recipientForSend = eligibility.recipient || recipient.recipient;
    const renderedSubject = renderDonorTemplate(bulk.subject || '', donor);
    const renderedMessage = renderDonorTemplate(bulk.message || '', donor);
    let result: any;
    if (bulk.channel === 'sms') {
      const optOut = bulk.purpose === 'transactional' ? '' : ' Reply STOP to opt out.';
      const smsBody = `${renderedMessage}${optOut}`;
      result = await sendSms({
        to: recipientForSend,
        body: smsBody,
        statusCallback: appUrl ? `${appUrl.replace(/\/+$/, '')}/functions/twilioSmsWebhook` : '',
      });
    } else {
      const token = await ensureCommunicationToken(svc, donor);
      const pref = preferenceUrl(appUrl, token);
      const footer = pref
        ? `Candora Society · candora360.ca · Manage communication preferences: ${pref}`
        : 'Candora Society · candora360.ca';
      const html = donorEmailHtml({ subject: renderedSubject, message: renderedMessage, footerNote: footer });
      result = await sendEmail(base44, { to: recipientForSend, subject: renderedSubject, message: renderedMessage, html });
      if (result?.ok) result = { ...result, status: 'sent', provider: result.via || 'brevo' };
      else result = { ...result, status: 'failed', provider: 'brevo' };
    }
    const ok = !!result?.ok;
    if (ok) sent += 1; else failed += 1;
    await recordDonorCommunication(svc, {
      donor_id: donor.id,
      donor_name: recipient.donor_name || donorDisplayName(donor),
      channel: bulk.channel,
      direction: 'outbound',
      message_type: 'bulk',
      purpose: bulk.purpose,
      subject: renderedSubject,
      body: bulk.channel === 'sms' ? `${renderedMessage}${bulk.purpose === 'transactional' ? '' : ' Reply STOP to opt out.'}` : renderedMessage,
      body_preview: plainPreview(renderedMessage, 320),
      staff_id: user.id || '',
      staff_name: user.full_name || user.email || '',
      recipient: recipientForSend,
      recipient_name: recipient.donor_name,
      provider: result?.provider || (bulk.channel === 'sms' ? 'twilio' : 'brevo'),
      provider_message_id: result?.sid || result?.messageId || '',
      status: result?.status || (ok ? 'sent' : 'failed'),
      failure_reason: ok ? '' : (result?.reason || 'Could not send.'),
      template_key: bulk.template_key || '',
      bulk_id: bulk.id,
      task_id: bulk.task_id || '',
      recommendation_id: bulk.recommendation_id || '',
      campaign_id: bulk.campaign_id || '',
      campaign_name: bulk.campaign_name || '',
      related_gift_id: bulk.purpose === 'relationship_stewardship' ? (donor.recorded_last_gift_id || '') : '',
      related_gift_date: bulk.purpose === 'relationship_stewardship' ? (donor.recorded_last_date || '') : '',
      consent_status: eligibility.consent_status || recipient.consent_status || 'unknown',
      is_personal: false,
    }, donor);
    results.push({
      donor_id: donor.id,
      donor_name: recipient.donor_name || donorDisplayName(donor),
      ok,
      status: result?.status || (ok ? 'sent' : 'failed'),
      reason: ok ? null : (result?.reason || 'Could not send.'),
      provider_message_id: result?.sid || result?.messageId || '',
    });
  }

  const finalStatus = failed === 0 ? 'completed' : (sent > 0 ? 'partial' : 'failed');
  const updated = await svc.entities.DonorBulkCommunication.update(bulk.id, {
    status: finalStatus,
    sent_count: sent,
    failed_count: failed,
    completed_at: new Date().toISOString(),
  });
  return { bulk: updated, sent, failed, results, already_processed: false };
}

export async function sendIndividualCommunication(svc: any, base44: any, user: any, body: any, appUrl: string, transport: any = {}) {
  const donorId = clean(body?.donor_id, 80);
  if (!validDonorId(donorId)) return { error: 'Choose a valid donor.', status: 400 };
  const donor = await svc.entities.Donor.get(donorId).catch(() => null);
  if (!donor) return { error: 'This donor could not be found.', status: 404 };
  const channel = body?.channel === 'sms' ? 'sms' : 'email';
  const purpose = PURPOSES.includes(body?.purpose) ? body.purpose : 'relationship_stewardship';
  const subject = clean(body?.subject, 300);
  const message = clean(body?.message, 20000);
  if (channel === 'email' && !subject) return { error: 'Add a subject line.', status: 400 };
  if (!message) return { error: 'Write the message to send.', status: 400 };

  let recipient = '';
  let contactId = '';
  let recipientName = donorDisplayName(donor);
  const contact_id = clean(body?.contact_id, 80);
  if (contact_id) {
    if (!validDonorId(contact_id)) return { error: 'Choose a valid contact.', status: 400 };
    const contact = await svc.entities.DonorContact.get(contact_id).catch(() => null);
    if (!contact || contact.donor_id !== donor.id) return { error: 'This contact does not belong to the selected donor.', status: 400 };
    recipient = channel === 'email' ? String(contact.email || '').trim() : String(contact.phone || '').trim();
    contactId = contact.id;
    recipientName = contact.full_name || recipientName;
  } else {
    recipient = channel === 'email' ? String(donor.email || '').trim() : String(donor.phone || '').trim();
  }

  const consentMap = await loadConsentsForDonors(svc, [donor.id]);
  const check = communicationEligibility(donor, consentMap.get(donor.id) || [], channel, purpose, orgTodayString(), recipient);
  if (!check.eligible) return { error: check.reason, status: 400 };
  recipient = check.recipient;

  const renderedSubject = renderDonorTemplate(subject, donor);
  const renderedMessage = renderDonorTemplate(message, donor);
  const sendEmail = transport?.sendEmail || sendDonorEmailMessage;
  const sendSms = transport?.sendSms || sendDonorSmsMessage;
  let result: any;
  if (channel === 'sms') {
    const optOut = purpose === 'transactional' ? '' : ' Reply STOP to opt out.';
    result = await sendSms({
      to: recipient,
      body: `${renderedMessage}${optOut}`,
      statusCallback: appUrl ? `${appUrl.replace(/\/+$/, '')}/functions/twilioSmsWebhook` : '',
    });
  } else {
    const token = await ensureCommunicationToken(svc, donor);
    const pref = preferenceUrl(appUrl, token);
    const footer = pref
      ? `Candora Society · candora360.ca · Manage communication preferences: ${pref}`
      : 'Candora Society · candora360.ca';
    const html = donorEmailHtml({ subject: renderedSubject, message: renderedMessage, footerNote: footer });
    result = await sendEmail(base44, { to: recipient, subject: renderedSubject, message: renderedMessage, html });
    if (result?.ok) result = { ...result, status: 'sent', provider: result.via || 'brevo' };
    else result = { ...result, status: 'failed', provider: 'brevo' };
  }

  const ok = !!result?.ok;
  const record = await recordDonorCommunication(svc, {
    donor_id: donor.id,
    donor_name: donorDisplayName(donor),
    channel,
    direction: 'outbound',
    message_type: clean(body?.message_type, 40) || 'individual',
    purpose,
    subject: renderedSubject,
    body: renderedMessage,
    body_preview: plainPreview(renderedMessage, 320),
    staff_id: user.id || '',
    staff_name: user.full_name || user.email || '',
    recipient,
    recipient_name: recipientName,
    contact_id: contactId,
    provider: result?.provider || (channel === 'sms' ? 'twilio' : 'brevo'),
    provider_message_id: result?.sid || result?.messageId || '',
    status: result?.status || (ok ? 'sent' : 'failed'),
    failure_reason: ok ? '' : (result?.reason || 'Could not send.'),
    template_key: clean(body?.template_key, 80),
    task_id: clean(body?.task_id, 80),
    recommendation_id: clean(body?.recommendation_id, 80),
    consent_status: check.consent_status || 'unknown',
    is_personal: purpose !== 'transactional',
  }, donor);

  let taskCompleted = false;
  if (ok && body?.mark_task_complete === true && clean(body?.task_id, 80)) {
    const task = await svc.entities.DonorTask.get(clean(body.task_id, 80)).catch(() => null);
    if (task && task.donor_id === donor.id && task.status === 'open') {
      await svc.entities.DonorTask.update(task.id, {
        status: 'completed',
        completed_at: new Date().toISOString(),
        completed_by_name: user.full_name || user.email || '',
      });
      taskCompleted = true;
    }
  }

  return { ok, record, task_completed: taskCompleted, status: record.status, provider_message_id: record.provider_message_id || '' };
}

export async function recordManualCommunication(svc: any, user: any, body: any) {
  const donorId = clean(body?.donor_id, 80);
  if (!validDonorId(donorId)) return { error: 'Choose a valid donor.', status: 400 };
  const donor = await svc.entities.Donor.get(donorId).catch(() => null);
  if (!donor) return { error: 'This donor could not be found.', status: 404 };
  const channel = ['email', 'sms', 'phone', 'mail', 'in_person', 'other'].includes(body?.channel) ? body.channel : 'other';
  const direction = body?.direction === 'inbound' ? 'inbound' : 'outbound';
  const subject = clean(body?.subject, 300);
  const bodyText = clean(body?.body, 20000);
  if (!subject && !bodyText) return { error: 'Add a subject or a description of the communication.', status: 400 };
  const sentAt = body?.sent_at && !Number.isNaN(new Date(body.sent_at).getTime()) ? new Date(body.sent_at).toISOString() : new Date().toISOString();
  const record = await recordDonorCommunication(svc, {
    donor_id: donor.id,
    donor_name: donorDisplayName(donor),
    channel,
    direction,
    message_type: 'manual_log',
    purpose: PURPOSES.includes(body?.purpose) ? body.purpose : 'relationship_stewardship',
    subject,
    body: bodyText,
    body_preview: plainPreview(bodyText || subject, 320),
    sent_at: sentAt,
    staff_id: user.id || '',
    staff_name: user.full_name || user.email || '',
    recipient: clean(body?.recipient, 300) || (channel === 'email' ? donor.email || '' : channel === 'sms' ? donor.phone || '' : ''),
    recipient_name: donorDisplayName(donor),
    provider: 'manual',
    status: 'logged',
    template_key: '',
    task_id: clean(body?.task_id, 80),
    recommendation_id: clean(body?.recommendation_id, 80),
    consent_status: 'unknown',
    is_personal: body?.is_personal !== false,
  }, donor);
  return { ok: true, record };
}

export async function recordConsent(svc: any, user: any, body: any) {
  const donorId = clean(body?.donor_id, 80);
  if (!validDonorId(donorId)) return { error: 'Choose a valid donor.', status: 400 };
  const donor = await svc.entities.Donor.get(donorId).catch(() => null);
  if (!donor) return { error: 'This donor could not be found.', status: 404 };
  const channel = CONSENT_CHANNELS.includes(body?.channel) ? body.channel : 'all';
  const purpose = CONSENT_PURPOSES.includes(body?.purpose) ? body.purpose : 'all';
  const status = CONSENT_STATUSES.includes(body?.status) ? body.status : 'unknown';
  const recordedAt = body?.recorded_at && !Number.isNaN(new Date(body.recorded_at).getTime()) ? new Date(body.recorded_at).toISOString() : new Date().toISOString();
  const qualifyingEventDate = body?.qualifying_event_date && !Number.isNaN(new Date(body.qualifying_event_date).getTime())
    ? String(body.qualifying_event_date).slice(0, 10)
    : '';
  let expiresAt = body?.expires_at && !Number.isNaN(new Date(body.expires_at).getTime()) ? new Date(body.expires_at).toISOString() : '';
  if (status === 'implied') {
    const derivedExpiry = impliedConsentExpiry({ expires_at: expiresAt, qualifying_event_date: qualifyingEventDate }, donor);
    if (!derivedExpiry) {
      return { error: 'Record the qualifying event date or expiry date for implied consent.', status: 400 };
    }
    if (!expiresAt) expiresAt = new Date(`${derivedExpiry}T23:59:59.000Z`).toISOString();
  }
  const record = await svc.entities.DonorConsent.create({
    donor_id: donor.id,
    donor_name: donorDisplayName(donor),
    channel,
    purpose,
    status,
    recorded_at: recordedAt,
    qualifying_event_date: qualifyingEventDate,
    source: clean(body?.source, 300),
    expires_at: expiresAt,
    withdrawn_at: status === 'withdrawn' ? recordedAt : '',
    evidence: clean(body?.evidence, 2000),
    notes: clean(body?.notes, 2000),
    recorded_by_name: user.full_name || user.email || '',
  });
  return { ok: true, consent: record };
}

export async function setDoNotContactState(svc: any, user: any, donorId: string, value: boolean, reason = '') {
  if (!validDonorId(donorId)) return { error: 'Choose a valid donor.', status: 400 };
  const donor = await svc.entities.Donor.get(donorId).catch(() => null);
  if (!donor) return { error: 'This donor could not be found.', status: 404 };
  // Do-not-contact is a donor-level suppression flag. It is deliberately kept
  // separate from consent records so clearing it restores the donor's recorded
  // channel/purpose consents instead of overwriting them.
  const updated = await svc.entities.Donor.update(donor.id, { do_not_contact: !!value });
  return { ok: true, donor: updated, reason: clean(reason, 2000) };
}