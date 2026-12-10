// Server-side authority for the Community Consultation Survey. The public
// submission function trusts nothing the browser sends: every answer is matched
// against these lists, selection limits are re-applied, unknown fields are
// dropped and text is sanitized before anything is stored.

export const SURVEY_VERSION = '2026.1';

export const RATE_LIMIT_PER_HOUR = 5;

export const SOURCES = [
  'general-public',
  'kids-gift-shop',
  'santas-village',
  'community-lunch',
  'resource-centre',
  'employment-programs',
  'adult-learning',
  'family-programs',
  'community-partners',
  'social-media',
];

export const SOURCE_LABELS = {
  'general-public': 'General Public',
  'kids-gift-shop': 'Kids Gift Shop',
  'santas-village': "Santa's Village",
  'community-lunch': 'Community Lunch',
  'resource-centre': 'Resource Centre',
  'employment-programs': 'Employment Programs',
  'adult-learning': 'Adult Learning',
  'family-programs': 'Family Programs',
  'community-partners': 'Community Partners',
  'social-media': 'Social Media',
};

const NEIGHBOURHOODS = [
  'abbottsfield-beverly', 'boyle-street-mccauley', 'castle-downs', 'clareview',
  'downtown', 'jasper-place', 'mill-woods', 'northeast', 'northwest',
  'southeast', 'southwest', 'west-end', 'outside-edmonton', 'other', 'prefer-not',
];

const FAMILIARITY = ['first-time', 'name-only', 'some', 'uses-services', 'involved', 'prefer-not'];

const HOUSEHOLD_CHALLENGES = [
  'food', 'housing', 'transportation', 'childcare', 'employment', 'mental-health',
  'health-access', 'isolation', 'language', 'education', 'safety', 'finances',
  'other', 'none', 'prefer-not',
];

const PROGRAMS = [
  'employment', 'ell', 'digital', 'literacy', 'financial', 'food', 'parenting',
  'children-youth', 'mental-health', 'newcomer', 'social', 'volunteering',
  'recreation', 'other', 'none',
];

const BARRIERS = [
  'times', 'transportation', 'childcare', 'cost', 'location', 'language',
  'awareness', 'paperwork', 'waitlists', 'comfort', 'stigma', 'health',
  'work-schedule', 'other', 'none', 'prefer-not',
];

const CONNECTION = [
  'very-connected', 'somewhat-connected', 'neutral', 'somewhat-disconnected',
  'very-disconnected', 'prefer-not',
];

const PRIORITIES = [
  'housing', 'food', 'mental-health-addictions', 'employment-skills',
  'children-youth-families', 'seniors', 'newcomers', 'reconciliation', 'safety',
  'transportation', 'belonging', 'arts-culture', 'digital-access', 'other',
];

// Exclusive options clear every other choice, on the server as well as on screen.
const EXCLUSIVE = {
  household_challenges: ['none', 'prefer-not'],
  programs_requested: ['none'],
  barriers: ['none', 'prefer-not'],
  neighbourhood: ['prefer-not'],
  familiarity: ['prefer-not'],
  community_connection: ['prefer-not'],
  strategic_priorities: [],
};

export const QUESTIONS = {
  neighbourhood: { type: 'single', required: true, options: NEIGHBOURHOODS, otherKey: 'neighbourhood_other' },
  familiarity: { type: 'single', required: true, options: FAMILIARITY },
  household_challenges: { type: 'multi', required: true, max: 4, options: HOUSEHOLD_CHALLENGES, otherKey: 'household_challenges_other' },
  programs_requested: { type: 'multi', required: true, options: PROGRAMS, otherKey: 'programs_requested_other' },
  barriers: { type: 'multi', required: true, options: BARRIERS, otherKey: 'barriers_other' },
  community_connection: { type: 'single', required: true, options: CONNECTION },
  strategic_priorities: { type: 'multi', required: true, max: 3, options: PRIORITIES, otherKey: 'strategic_priorities_other' },
  candora_purpose: { type: 'text', required: false },
  unmet_needs: { type: 'text', required: false },
  community_improvements: { type: 'text', required: false },
  additional_comments: { type: 'text', required: false },
};

// Strip control characters, cap length, keep line breaks for written answers.
export function sanitizeText(value, maxLength = 2000) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\r\n/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

function cleanSingle(field, value) {
  const question = QUESTIONS[field];
  const text = typeof value === 'string' ? value.trim() : '';
  return question.options.includes(text) ? text : '';
}

function cleanMulti(field, value) {
  const question = QUESTIONS[field];
  const incoming = Array.isArray(value) ? value : [];
  const allowed = Array.from(new Set(incoming.filter(item => question.options.includes(item))));
  const exclusive = EXCLUSIVE[field] || [];
  const chosenExclusive = allowed.find(item => exclusive.includes(item));
  if (chosenExclusive) return [chosenExclusive];
  return question.max ? allowed.slice(0, question.max) : allowed;
}

// Builds the record body from the submitted answers. Returns the fields to store
// plus the list of questions that failed validation.
export function buildSurveyFields(input) {
  const answers = input && typeof input === 'object' ? input : {};
  const fields = {};
  const missing = [];

  Object.entries(QUESTIONS).forEach(([field, question]) => {
    if (question.type === 'single') {
      const value = cleanSingle(field, answers[field]);
      if (question.required && !value) missing.push(field);
      if (value) fields[field] = value;
      if (question.otherKey) {
        const other = sanitizeText(answers[question.otherKey], 200);
        if (value === 'other' && other) fields[question.otherKey] = other;
      }
      return;
    }

    if (question.type === 'multi') {
      const values = cleanMulti(field, answers[field]);
      if (question.required && values.length === 0) missing.push(field);
      if (values.length) fields[field] = values;
      if (question.otherKey) {
        const other = sanitizeText(answers[question.otherKey], 200);
        if (values.includes('other') && other) fields[question.otherKey] = other;
      }
      return;
    }

    const text = sanitizeText(answers[field], 2000);
    if (text) fields[field] = text;
  });

  return { fields, missing };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function cleanContact(input) {
  const contact = input && typeof input === 'object' ? input : {};
  const email = sanitizeText(contact.email, 160);
  const phone = sanitizeText(contact.phone, 40);
  const digits = phone.replace(/\D/g, '');

  if (email && !EMAIL_PATTERN.test(email)) {
    return { error: 'That email address does not look right.' };
  }
  if (phone && (digits.length < 7 || digits.length > 15)) {
    return { error: 'That phone number does not look right.' };
  }

  return {
    contact_email: email,
    contact_phone: phone,
    contact_consent: contact.consent === true,
  };
}

export function cleanSource(value) {
  const key = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return SOURCES.includes(key) ? key : 'general-public';
}