// The Community Consultation Survey — one place that defines the questionnaire
// used by the public page, the admin reports and the exports. Changing wording,
// options or limits here changes the survey everywhere it is shown.

export const SURVEY_VERSION = '2026.1';

export const SURVEY_TITLE = 'Your Community. Your Voice. Our Future.';

export const SURVEY_EYEBROW = 'Community Consultation Survey';

export const SURVEY_INTRO = [
  'Candora Society is preparing its next strategic plan, and the people who live, work and gather in our community are the most important voices in it.',
  'This short survey takes about five minutes. Your answers will help us understand what is working, what is missing, and where Candora should focus its energy and resources over the next three years.',
];

export const SURVEY_CONFIDENTIALITY = [
  'Participation is completely voluntary and you may skip any question.',
  'Your responses are confidential. They are reported only in summary, and written answers are reviewed without names attached.',
  'Taking part — or choosing not to — will never affect your access to Candora programs, services or events.',
];

// Distribution sources. Every link and QR code points at the same survey; only
// the source recorded with the response changes.
export const SURVEY_SOURCES = [
  { value: 'general-public', label: 'General Public' },
  { value: 'kids-gift-shop', label: 'Kids Gift Shop' },
  { value: 'santas-village', label: "Santa's Village" },
  { value: 'community-lunch', label: 'Community Lunch' },
  { value: 'resource-centre', label: 'Resource Centre' },
  { value: 'employment-programs', label: 'Employment Programs' },
  { value: 'adult-learning', label: 'Adult Learning' },
  { value: 'family-programs', label: 'Family Programs' },
  { value: 'community-partners', label: 'Community Partners' },
  { value: 'social-media', label: 'Social Media' },
];

export const SURVEY_SOURCE_LABELS = SURVEY_SOURCES.reduce((map, source) => {
  map[source.value] = source.label;
  return map;
}, {});

const OTHER = { value: 'other', label: 'Other (please tell us)' };
const NONE = { value: 'none', label: 'None of the above', exclusive: true };
const PREFER_NOT = { value: 'prefer-not', label: 'Prefer not to say', exclusive: true };

const NEIGHBOURHOODS = [
  { value: 'abbottsfield-beverly', label: 'Abbottsfield / Beverly' },
  { value: 'boyle-street-mccauley', label: 'Boyle Street / McCauley' },
  { value: 'castle-downs', label: 'Castle Downs' },
  { value: 'clareview', label: 'Clareview' },
  { value: 'downtown', label: 'Downtown' },
  { value: 'jasper-place', label: 'Jasper Place' },
  { value: 'mill-woods', label: 'Mill Woods' },
  { value: 'northeast', label: 'Northeast Edmonton' },
  { value: 'northwest', label: 'Northwest Edmonton' },
  { value: 'southeast', label: 'Southeast Edmonton' },
  { value: 'southwest', label: 'Southwest Edmonton' },
  { value: 'west-end', label: 'West End' },
  { value: 'outside-edmonton', label: 'Outside Edmonton' },
  OTHER,
  PREFER_NOT,
];

const FAMILIARITY = [
  { value: 'first-time', label: 'This is my first time hearing about Candora' },
  { value: 'name-only', label: 'I know the name, but not what Candora does' },
  { value: 'some', label: 'I know some of what Candora does' },
  { value: 'uses-services', label: 'I use, or have used, Candora programs or services' },
  { value: 'involved', label: 'I volunteer, work or partner with Candora' },
  PREFER_NOT,
];

const HOUSEHOLD_CHALLENGES = [
  { value: 'food', label: 'Food security' },
  { value: 'housing', label: 'Housing and rent' },
  { value: 'transportation', label: 'Transportation' },
  { value: 'childcare', label: 'Childcare' },
  { value: 'employment', label: 'Employment and income' },
  { value: 'mental-health', label: 'Mental health and wellbeing' },
  { value: 'health-access', label: 'Access to health services' },
  { value: 'isolation', label: 'Social isolation' },
  { value: 'language', label: 'Language barriers' },
  { value: 'education', label: 'Education and training' },
  { value: 'safety', label: 'Safety' },
  { value: 'finances', label: 'Debt and finances' },
  OTHER,
  NONE,
  PREFER_NOT,
];

const PROGRAMS = [
  { value: 'employment', label: 'Employment and job search support' },
  { value: 'ell', label: 'English language learning' },
  { value: 'digital', label: 'Digital literacy and computer skills' },
  { value: 'literacy', label: 'Adult literacy and numeracy' },
  { value: 'financial', label: 'Financial literacy' },
  { value: 'food', label: 'Food and nutrition programs' },
  { value: 'parenting', label: 'Parenting and family programs' },
  { value: 'children-youth', label: 'Children and youth programs' },
  { value: 'mental-health', label: 'Mental health and wellness supports' },
  { value: 'newcomer', label: 'Newcomer and settlement supports' },
  { value: 'social', label: 'Social connection and community events' },
  { value: 'volunteering', label: 'Volunteer opportunities' },
  { value: 'recreation', label: 'Recreation and physical activity' },
  OTHER,
  NONE,
];

const BARRIERS = [
  { value: 'times', label: 'Program times do not work for me' },
  { value: 'transportation', label: 'Transportation' },
  { value: 'childcare', label: 'Childcare' },
  { value: 'cost', label: 'Cost' },
  { value: 'location', label: 'Location or accessibility' },
  { value: 'language', label: 'Language' },
  { value: 'awareness', label: 'I do not know what is available' },
  { value: 'paperwork', label: 'Application or paperwork is too complicated' },
  { value: 'waitlists', label: 'Waitlists are too long' },
  { value: 'comfort', label: 'I do not feel comfortable or welcome' },
  { value: 'stigma', label: 'Stigma' },
  { value: 'health', label: 'Health or mobility' },
  { value: 'work-schedule', label: 'Work schedule' },
  OTHER,
  { value: 'none', label: 'I do not face barriers', exclusive: true },
  PREFER_NOT,
];

const CONNECTION = [
  { value: 'very-connected', label: 'Very connected' },
  { value: 'somewhat-connected', label: 'Somewhat connected' },
  { value: 'neutral', label: 'Neither connected nor disconnected' },
  { value: 'somewhat-disconnected', label: 'Somewhat disconnected' },
  { value: 'very-disconnected', label: 'Very disconnected' },
  PREFER_NOT,
];

const PRIORITIES = [
  { value: 'housing', label: 'Affordable housing' },
  { value: 'food', label: 'Food security' },
  { value: 'mental-health-addictions', label: 'Mental health and addiction support' },
  { value: 'employment-skills', label: 'Employment and skills training' },
  { value: 'children-youth-families', label: 'Children, youth and families' },
  { value: 'seniors', label: 'Seniors and isolated residents' },
  { value: 'newcomers', label: 'Newcomer inclusion' },
  { value: 'reconciliation', label: 'Reconciliation and Indigenous relations' },
  { value: 'safety', label: 'Community safety' },
  { value: 'transportation', label: 'Transportation access' },
  { value: 'belonging', label: 'Social connection and belonging' },
  { value: 'arts-culture', label: 'Arts, culture and events' },
  { value: 'digital-access', label: 'Digital access and literacy' },
  OTHER,
];

export const SURVEY_SECTIONS = [
  {
    id: 'about-you',
    title: 'About you',
    description: 'A little about where you live and how you know Candora.',
    questions: [
      {
        key: 'neighbourhood',
        type: 'single',
        required: true,
        label: 'Which neighbourhood or area do you live in?',
        options: NEIGHBOURHOODS,
        otherKey: 'neighbourhood_other',
        otherPlaceholder: 'Which area do you live in?',
      },
      {
        key: 'familiarity',
        type: 'single',
        required: true,
        label: 'How familiar are you with Candora?',
        options: FAMILIARITY,
      },
    ],
  },
  {
    id: 'your-household',
    title: 'Your household',
    description: 'What life looks like for you right now, and what would help.',
    questions: [
      {
        key: 'household_challenges',
        type: 'multi',
        required: true,
        max: 4,
        label: 'Which challenges is your household currently facing?',
        help: 'Choose up to four.',
        options: HOUSEHOLD_CHALLENGES,
        otherKey: 'household_challenges_other',
        otherPlaceholder: 'Tell us about another challenge',
      },
      {
        key: 'programs_requested',
        type: 'multi',
        required: true,
        label: 'Which programs, services or opportunities would you like to see in your community?',
        help: 'Choose as many as apply.',
        options: PROGRAMS,
        otherKey: 'programs_requested_other',
        otherPlaceholder: 'What else would you like to see?',
      },
    ],
  },
  {
    id: 'access-and-connection',
    title: 'Access and connection',
    description: 'What gets in the way, and how connected the community feels.',
    questions: [
      {
        key: 'barriers',
        type: 'multi',
        required: true,
        label: 'What makes it hard for you or your family to access programs and services?',
        help: 'Choose as many as apply.',
        options: BARRIERS,
        otherKey: 'barriers_other',
        otherPlaceholder: 'Tell us about another barrier',
      },
      {
        key: 'community_connection',
        type: 'single',
        required: true,
        label: 'How connected do you feel to your community?',
        options: CONNECTION,
      },
    ],
  },
  {
    id: 'your-voice',
    title: 'Your voice',
    description: 'In your own words — every question here is optional.',
    questions: [
      {
        key: 'strategic_priorities',
        type: 'multi',
        required: true,
        max: 3,
        label: 'Where should Candora focus over the next three years?',
        help: 'Choose up to three.',
        options: PRIORITIES,
        otherKey: 'strategic_priorities_other',
        otherPlaceholder: 'Where else should Candora focus?',
      },
      {
        key: 'candora_purpose',
        type: 'text',
        required: false,
        label: "In your own words, what do you understand Candora's purpose to be?",
        placeholder: 'A sentence or two is plenty.',
      },
      {
        key: 'unmet_needs',
        type: 'text',
        required: false,
        label: 'What needs do you see going unmet in your community?',
        placeholder: 'What is missing, or hard to find?',
      },
      {
        key: 'community_improvements',
        type: 'text',
        required: false,
        label: 'What would you suggest to improve your community?',
        placeholder: 'Ideas, big or small.',
      },
      {
        key: 'additional_comments',
        type: 'text',
        required: false,
        label: 'Is there anything else you would like us to know?',
        placeholder: 'Anything at all.',
      },
    ],
  },
];

export const ALL_QUESTIONS = SURVEY_SECTIONS.flatMap(section => section.questions);

export const QUESTION_BY_KEY = ALL_QUESTIONS.reduce((map, question) => {
  map[question.key] = question;
  return map;
}, {});

export const OPEN_ENDED_QUESTIONS = ALL_QUESTIONS.filter(question => question.type === 'text');

export const CONTACT_STEP_INDEX = SURVEY_SECTIONS.length;

export function emptyAnswers() {
  return ALL_QUESTIONS.reduce((answers, question) => {
    answers[question.key] = question.type === 'multi' ? [] : '';
    if (question.otherKey) answers[question.otherKey] = '';
    return answers;
  }, {});
}

export function surveySourceFromUrl(search) {
  const query = new URLSearchParams(search || (typeof window !== 'undefined' ? window.location.search : ''));
  const raw = (query.get('src') || query.get('source') || '').trim().toLowerCase();
  return SURVEY_SOURCE_LABELS[raw] ? raw : 'general-public';
}

export function optionLabel(question, value) {
  const option = (question?.options || []).find(item => item.value === value);
  return option?.label || value;
}

export function validateSection(section, answers) {
  const errors = {};
  section.questions.forEach(question => {
    const value = answers[question.key];
    if (!question.required) return;
    if (question.type === 'single' && !value) {
      errors[question.key] = 'Please choose one answer.';
    }
    if (question.type === 'multi' && (!Array.isArray(value) || value.length === 0)) {
      errors[question.key] = 'Please choose at least one answer.';
    }
    if (question.type === 'multi' && question.max && value.length > question.max) {
      errors[question.key] = `Please choose no more than ${question.max}.`;
    }
  });
  return errors;
}

// Options that cannot sit beside anything else (None of the above, Prefer not to say).
export function toggleSelection(question, current, value) {
  const selected = Array.isArray(current) ? current : [];
  const option = (question.options || []).find(item => item.value === value);

  if (option?.exclusive) {
    return selected.includes(value) ? [] : [value];
  }

  const withoutExclusives = selected.filter(item => {
    const found = (question.options || []).find(candidate => candidate.value === item);
    return !found?.exclusive;
  });

  if (withoutExclusives.includes(value)) {
    return withoutExclusives.filter(item => item !== value);
  }
  if (question.max && withoutExclusives.length >= question.max) {
    return withoutExclusives;
  }
  return [...withoutExclusives, value];
}