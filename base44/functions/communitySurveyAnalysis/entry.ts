import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { sanitizeText } from '../../shared/communitySurveySchema.ts';

const ADMIN_ROLES = ['super_admin', 'executive_director', 'admin'];

const QUESTIONS = {
  candora_purpose: {
    label: "Community perception of Candora's purpose",
    focus: 'how residents understand and describe what Candora is for, and any misconceptions they hold',
  },
  unmet_needs: {
    label: 'Unmet community needs',
    focus: 'needs residents see going unmet in their community, and how urgent each one sounds',
  },
  community_improvements: {
    label: 'Suggestions for improving the community',
    focus: 'the concrete improvements residents suggest for their community',
  },
  additional_comments: {
    label: 'Additional comments and ideas',
    focus: 'anything else residents wanted to share, including ideas, concerns and praise',
  },
};

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    themes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          theme: { type: 'string' },
          respondents: { type: 'number' },
          detail: { type: 'string' },
          quotes: { type: 'array', items: { type: 'string' } },
        },
        required: ['theme', 'respondents', 'detail'],
      },
    },
    gaps: { type: 'array', items: { type: 'string' } },
    needs: { type: 'array', items: { type: 'string' } },
    perceptions: { type: 'array', items: { type: 'string' } },
    misconceptions: { type: 'array', items: { type: 'string' } },
    opportunities: { type: 'array', items: { type: 'string' } },
    considerations: { type: 'array', items: { type: 'string' } },
  },
  required: ['summary', 'themes', 'gaps', 'considerations'],
};

// Remove anything that could identify a person before the text leaves the app.
function anonymize(text) {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email removed]')
    .replace(/\+?\d[\d\s().-]{7,}\d/g, '[number removed]');
}

function describeFilters(filters) {
  const parts = [];
  if (filters.from || filters.to) {
    parts.push(`submitted ${filters.from || 'the beginning'} to ${filters.to || 'today'}`);
  }
  const named = {
    neighbourhood: 'neighbourhood',
    familiarity: 'familiarity with Candora',
    community_connection: 'community connection',
    challenge: 'household challenge',
    program: 'requested program',
    priority: 'strategic priority',
    source: 'response source',
  };
  Object.entries(named).forEach(([key, label]) => {
    if (filters[key]) parts.push(`${label}: ${filters[key]}`);
  });
  return parts.length ? parts.join('; ') : 'all responses';
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!ADMIN_ROLES.includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const key = sanitizeText(body.question_key, 60);
    const question = QUESTIONS[key];
    if (!question) {
      return Response.json({ error: 'That question cannot be analysed.' }, { status: 400 });
    }

    const filters = body.filters && typeof body.filters === 'object' ? body.filters : {};
    // Analyses are kept per survey, so one round of consultation never reads
    // another's answers.
    const surveyId = sanitizeText(body.survey_id, 60);
    const surveyName = sanitizeText(body.survey_name, 160);
    const query = { status: 'new' };
    if (surveyId) query.survey_id = surveyId;
    if (filters.source) query.source = filters.source;
    if (filters.neighbourhood) query.neighbourhood = filters.neighbourhood;
    if (filters.familiarity) query.familiarity = filters.familiarity;
    if (filters.community_connection) query.community_connection = filters.community_connection;
    if (filters.challenge) query.household_challenges = filters.challenge;
    if (filters.program) query.programs_requested = filters.program;
    if (filters.priority) query.strategic_priorities = filters.priority;
    if (filters.from || filters.to) {
      query.submitted_at = {};
      if (filters.from) query.submitted_at.$gte = new Date(`${filters.from}T00:00:00.000Z`).toISOString();
      if (filters.to) query.submitted_at.$lte = new Date(`${filters.to}T23:59:59.999Z`).toISOString();
    }

    const page = await base44.asServiceRole.entities.CommunitySurveyResponse.filter(query, {
      sort: '-submitted_at',
      limit: 400,
    });
    const rows = page.items || [];

    // Only the written answer for this one question is read — never a name,
    // email, phone number, reference code or consent flag.
    const texts = rows
      .map(row => anonymize(sanitizeText(row[key], 2000)))
      .filter(Boolean);

    if (texts.length === 0) {
      return Response.json(
        { error: 'There are no written answers for these filters yet.' },
        { status: 400 },
      );
    }

    const numbered = texts
      .map((text, index) => `${index + 1}. ${text}`)
      .join('\n')
      .slice(0, 45000);

    const prompt = `You are analysing written answers from a community consultation survey run by Candora Society, a neighbourhood non-profit in Edmonton, Alberta.

The question respondents answered was: "${question.label}"

Focus your reading on ${question.focus}.

There are ${texts.length} written answers, numbered below. Read every one.

Rules you must follow:
- Base every finding only on the text below. Never invent a theme, statistic, need or quotation.
- Representative quotes must be copied word for word from the answers, trimmed to one or two sentences, and must not contain names, email addresses or phone numbers.
- "respondents" is an approximate count of how many answers clearly support that theme. Be conservative.
- If the answers are too few or too varied to support a theme, return fewer themes rather than padding the list.
- Write in plain, neutral language suitable for a board report. Do not use em dashes.
- Fill only the sections the answers actually support: "needs" for commonly identified needs, "perceptions" for how residents describe Candora, "misconceptions" for misunderstandings about Candora, "opportunities" for frequently suggested opportunities. Use an empty array for any section the answers do not support.

Answers:
${numbered}`;

    const analysis = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: ANALYSIS_SCHEMA,
    });

    const saved = await base44.asServiceRole.entities.CommunitySurveyAiAnalysis.create({
      survey_id: surveyId || undefined,
      survey_name: surveyName || undefined,
      question_key: key,
      question_label: question.label,
      response_count: texts.length,
      filters_summary: describeFilters(filters),
      analysis,
      model_note: 'Generated with the platform default model from anonymized written answers',
      created_by_name: user.full_name || user.email,
    });

    return Response.json({ ok: true, analysis: saved });
  } catch (error) {
    console.error('communitySurveyAnalysis failed:', error?.message || error);
    return Response.json(
      { error: 'The analysis could not be generated just now. Please try again.' },
      { status: 500 },
    );
  }
}