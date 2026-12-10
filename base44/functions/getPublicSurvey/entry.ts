import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// The only survey details a public page is allowed to see: its name, its web
// address and whether it is taking responses. Staff notes never leave here.
function publicSurvey(survey) {
  return {
    name: survey.name,
    slug: survey.slug,
    status: survey.status,
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const slug = String(body.slug || '').trim().toLowerCase().slice(0, 120);
    const service = base44.asServiceRole;

    // No slug means the original /community-survey link: the first open survey.
    const page = slug
      ? await service.entities.CommunitySurvey.filter({ slug }, { limit: 1 })
      : await service.entities.CommunitySurvey.filter({ status: 'open' }, { sort: 'created_date', limit: 1 });

    const survey = page.items?.[0];
    if (!survey) {
      return Response.json({ error: 'That survey could not be found.' }, { status: 404 });
    }

    return Response.json({ survey: publicSurvey(survey) });
  } catch (error) {
    console.error('getPublicSurvey failed:', error?.message || error);
    return Response.json({ error: 'The survey could not be loaded just now.' }, { status: 500 });
  }
}