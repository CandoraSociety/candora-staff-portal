import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  buildSurveyFields,
  cleanContact,
  cleanSource,
  sanitizeText,
  SURVEY_VERSION,
  RATE_LIMIT_PER_HOUR,
} from '../../shared/communitySurveySchema.ts';

// A short reference the respondent can quote if they get in touch.
function responseCode() {
  const hex = crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase();
  return `CS-${hex}`;
}

// The address is only ever kept as a salted hash, for rate limiting and
// duplicate protection — never as an address anyone can read back.
async function hashAddress(address, salt) {
  const data = new TextEncoder().encode(`${salt}:${address}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}

export default async function (req) {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));

    // Answers are rebuilt from the server's own question lists: anything else
    // the browser sent is ignored, limits are re-applied, text is sanitized.
    const { fields, missing } = buildSurveyFields(body.answers);
    if (missing.length > 0) {
      return Response.json(
        { error: 'Please answer the required questions before submitting.', missing },
        { status: 400 },
      );
    }

    const contact = cleanContact(body.contact);
    if (contact.error) {
      return Response.json({ error: contact.error }, { status: 400 });
    }

    const service = base44.asServiceRole;

    // Which stored survey this answer belongs to. An empty slug means the
    // original /community-survey link, which opens the first open survey.
    const requestedSlug = sanitizeText(body.survey_slug, 120).toLowerCase();
    const surveyPage = requestedSlug
      ? await service.entities.CommunitySurvey.filter({ slug: requestedSlug }, { limit: 1 })
      : await service.entities.CommunitySurvey.filter({ status: 'open' }, { sort: 'created_date', limit: 1 });
    const survey = surveyPage.items?.[0];
    if (!survey) {
      return Response.json({ error: 'This survey is no longer available.' }, { status: 404 });
    }
    if (survey.status !== 'open') {
      return Response.json(
        { error: 'This survey is closed and is no longer accepting responses.' },
        { status: 409 },
      );
    }

    const forwarded = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || '';
    const address = forwarded.split(',')[0].trim();
    const ipHash = address ? await hashAddress(address, Deno.env.get('BASE44_APP_ID') || 'community-survey') : '';

    if (ipHash) {
      const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const recent = await service.entities.CommunitySurveyResponse.count({
        ip_hash: ipHash,
        submitted_at: { $gte: hourAgo },
      });
      if (recent >= RATE_LIMIT_PER_HOUR) {
        return Response.json(
          { error: 'Several responses have already been sent from this device. Please try again later.' },
          { status: 429 },
        );
      }
    }

    // The browser keeps a random token for the completed survey, so pressing
    // submit twice returns the first response instead of storing a duplicate.
    const submissionToken = sanitizeText(body.submission_token, 80);
    if (submissionToken) {
      const existing = await service.entities.CommunitySurveyResponse.filter(
        { submission_token: submissionToken, survey_id: survey.id },
        { limit: 1 },
      );
      if (existing.items?.length) {
        return Response.json({
          ok: true,
          duplicate: true,
          response_code: existing.items[0].response_code,
        });
      }
    }

    const record = await service.entities.CommunitySurveyResponse.create({
      ...fields,
      ...contact,
      survey_id: survey.id,
      survey_name: survey.name,
      survey_slug: survey.slug,
      survey_version: SURVEY_VERSION,
      submitted_at: new Date().toISOString(),
      source: cleanSource(body.source),
      referrer: sanitizeText(body.referrer, 300),
      response_code: responseCode(),
      submission_token: submissionToken || undefined,
      ip_hash: ipHash || undefined,
      status: 'new',
    });

    return Response.json({ ok: true, response_code: record.response_code });
  } catch (error) {
    console.error('communitySurveySubmit failed:', error?.message || error);
    return Response.json(
      { error: 'Your response could not be saved just now. Please try again.' },
      { status: 500 },
    );
  }
}