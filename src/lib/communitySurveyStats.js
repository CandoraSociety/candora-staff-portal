// Calculations behind the Community Consultation reporting. Every percentage is
// a share of the respondents who answered that question, never of the total
// number of selections, so multiple-selection answers can add past 100%.

import { format } from 'date-fns';
import {
  ALL_QUESTIONS,
  QUESTION_BY_KEY,
  SURVEY_SOURCE_LABELS,
  optionLabel,
} from '@/lib/communitySurvey';

export const EMPTY_FILTERS = {
  from: '',
  to: '',
  neighbourhood: '',
  familiarity: '',
  community_connection: '',
  challenge: '',
  program: '',
  priority: '',
  source: '',
};

export function applyFilters(rows = [], filters = {}) {
  return rows.filter(row => {
    const day = (row.submitted_at || '').slice(0, 10);
    if (filters.from && day && day < filters.from) return false;
    if (filters.to && day && day > filters.to) return false;
    if (filters.neighbourhood && row.neighbourhood !== filters.neighbourhood) return false;
    if (filters.familiarity && row.familiarity !== filters.familiarity) return false;
    if (filters.community_connection && row.community_connection !== filters.community_connection) return false;
    if (filters.source && row.source !== filters.source) return false;
    if (filters.challenge && !(row.household_challenges || []).includes(filters.challenge)) return false;
    if (filters.program && !(row.programs_requested || []).includes(filters.program)) return false;
    if (filters.priority && !(row.strategic_priorities || []).includes(filters.priority)) return false;
    return true;
  });
}

export function answeredRows(rows, question) {
  if (question.type === 'multi') {
    return rows.filter(row => Array.isArray(row[question.key]) && row[question.key].length > 0);
  }
  return rows.filter(row => Boolean(row[question.key]));
}

// Counts for one question, sorted by count. `pct` is out of respondents who
// answered, and `base` is that number.
export function optionCounts(rows, question) {
  const answered = answeredRows(rows, question);
  const base = answered.length;
  const tally = new Map();

  answered.forEach(row => {
    const value = row[question.key];
    const values = Array.isArray(value) ? value : [value];
    values.filter(Boolean).forEach(item => {
      tally.set(item, (tally.get(item) || 0) + 1);
    });
  });

  const data = (question.options || []).map(option => {
    const count = tally.get(option.value) || 0;
    return {
      value: option.value,
      label: option.label,
      count,
      pct: base ? Math.round((count / base) * 100) : 0,
    };
  });

  // Anything stored that is not in the current option list (an older version)
  // still shows up, labelled by its raw value.
  Array.from(tally.keys())
    .filter(value => !data.some(item => item.value === value))
    .forEach(value => {
      const count = tally.get(value);
      data.push({ value, label: value, count, pct: base ? Math.round((count / base) * 100) : 0 });
    });

  return {
    base,
    data: data.sort((a, b) => b.count - a.count),
  };
}

export function sourceCounts(rows) {
  const base = rows.length;
  const tally = new Map();
  rows.forEach(row => {
    const key = row.source || 'general-public';
    tally.set(key, (tally.get(key) || 0) + 1);
  });
  return Array.from(tally.entries())
    .map(([value, count]) => ({
      value,
      label: SURVEY_SOURCE_LABELS[value] || value,
      count,
      pct: base ? Math.round((count / base) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

export function responsesOverTime(rows) {
  const tally = new Map();
  rows.forEach(row => {
    const day = (row.submitted_at || '').slice(0, 10);
    if (!day) return;
    tally.set(day, (tally.get(day) || 0) + 1);
  });
  return Array.from(tally.entries())
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([day, count]) => ({
      day,
      label: format(new Date(`${day}T12:00:00`), 'MMM d'),
      count,
    }));
}

export function consentStats(rows) {
  const withContact = rows.filter(row => row.contact_email || row.contact_phone).length;
  const consented = rows.filter(row => row.contact_consent === true).length;
  return {
    total: rows.length,
    withContact,
    consented,
    contactPct: rows.length ? Math.round((withContact / rows.length) * 100) : 0,
    consentPct: rows.length ? Math.round((consented / rows.length) * 100) : 0,
  };
}

export function latestSubmission(rows) {
  const dates = rows.map(row => row.submitted_at).filter(Boolean).sort();
  return dates.length ? dates[dates.length - 1] : null;
}

export function recentCount(rows, days = 7) {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return rows.filter(row => row.submitted_at && new Date(row.submitted_at).getTime() >= cutoff).length;
}

export function filterOptions(rows) {
  const collect = (question) => {
    const seen = new Map();
    rows.forEach(row => {
      const value = row[question.key];
      const values = Array.isArray(value) ? value : [value];
      values.filter(Boolean).forEach(item => {
        if (!seen.has(item)) seen.set(item, optionLabel(question, item));
      });
    });
    return Array.from(seen.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  };

  return {
    neighbourhood: collect(QUESTION_BY_KEY.neighbourhood),
    familiarity: collect(QUESTION_BY_KEY.familiarity),
    community_connection: collect(QUESTION_BY_KEY.community_connection),
    challenge: collect(QUESTION_BY_KEY.household_challenges),
    program: collect(QUESTION_BY_KEY.programs_requested),
    priority: collect(QUESTION_BY_KEY.strategic_priorities),
    source: SURVEY_SOURCE_LABELS && rows.length
      ? Array.from(new Set(rows.map(row => row.source || 'general-public')))
        .map(value => ({ value, label: SURVEY_SOURCE_LABELS[value] || value }))
        .sort((a, b) => a.label.localeCompare(b.label))
      : [],
  };
}

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
}

// Full CSV keeps contact details; the anonymized CSV leaves every contact
// column out entirely rather than blanking it.
export function buildCsv(rows, { anonymized = false } = {}) {
  const columns = [
    { header: 'Reference', get: row => row.response_code || '' },
    { header: 'Submitted', get: row => row.submitted_at || '' },
    { header: 'Source', get: row => SURVEY_SOURCE_LABELS[row.source] || row.source || '' },
    { header: 'Survey version', get: row => row.survey_version || '' },
  ];

  ALL_QUESTIONS.forEach(question => {
    columns.push({
      header: question.label,
      get: row => {
        const value = row[question.key];
        if (Array.isArray(value)) return value.map(item => optionLabel(question, item)).join('; ');
        if (question.type === 'single' && value) return optionLabel(question, value);
        return value || '';
      },
    });
    if (question.otherKey) {
      columns.push({ header: `${question.label} — other`, get: row => row[question.otherKey] || '' });
    }
  });

  if (!anonymized) {
    columns.push(
      { header: 'Email', get: row => row.contact_email || '' },
      { header: 'Phone', get: row => row.contact_phone || '' },
      { header: 'Consent to contact', get: row => (row.contact_consent ? 'Yes' : 'No') },
    );
  }

  const header = columns.map(column => csvCell(column.header)).join(',');
  const body = rows.map(row => columns.map(column => csvCell(column.get(row))).join(','));
  return [header, ...body].join('\r\n');
}

export function downloadCsv(filename, csv) {
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}