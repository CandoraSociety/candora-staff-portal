import { format, parseISO } from 'date-fns';
import { base44 } from '@/api/base44Client';
import { formatMoney } from '@/lib/budgetExcel';

const UNSET = '__unset__';

export const funderKey = (name) => (name || '').trim().toLowerCase() || UNSET;
export const funderLabel = (name) => (name || '').trim() || 'Funder not set';

const dayValue = (value) => {
  if (!value) return null;
  const stamp = new Date(`${String(value).slice(0, 10)}T00:00:00`).getTime();
  return Number.isNaN(stamp) ? null : stamp;
};

const todayValue = () => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now.getTime();
};

const dateShort = (value) => {
  if (!value) return '';
  try {
    return format(parseISO(String(value).slice(0, 10)), 'MMM d, yyyy');
  } catch {
    return String(value);
  }
};

const mostRecentAgreement = (a, b) => {
  const aDate = dayValue(a?.end_date) ?? dayValue(a?.effective_date) ?? 0;
  const bDate = dayValue(b?.end_date) ?? dayValue(b?.effective_date) ?? 0;
  return bDate - aDate;
};

export function isAgreementCurrent(agreement, today = todayValue()) {
  const start = dayValue(agreement?.effective_date);
  const end = dayValue(agreement?.end_date);
  if (start === null && end === null) return false;
  if (start !== null && start > today) return false;
  if (end !== null && end < today) return false;
  return true;
}

export function pickCurrentAgreement(agreements = []) {
  const live = agreements.filter((agreement) => isAgreementCurrent(agreement));
  return [...live].sort(mostRecentAgreement)[0] || null;
}

const mostRecentBudget = (budgets = []) =>
  [...budgets].sort((a, b) => {
    const yearDiff = (Number(b?.fiscal_year) || 0) - (Number(a?.fiscal_year) || 0);
    if (yearDiff) return yearDiff;
    return String(b?.updated_date || '').localeCompare(String(a?.updated_date || ''));
  })[0] || null;

export function pickCurrentBudget(budgets = [], currentAgreement = null) {
  if (currentAgreement) {
    const linked = budgets.filter((budget) => budget.agreement_id === currentAgreement.id);
    const activeLinked = linked.filter((budget) => budget.status === 'active');
    const chosen = mostRecentBudget(activeLinked.length ? activeLinked : linked);
    if (chosen) return chosen;
  }
  return mostRecentBudget(budgets.filter((budget) => budget.status === 'active'));
}

export function agreementMeta(agreement) {
  const from = dateShort(agreement?.effective_date);
  const to = dateShort(agreement?.end_date);
  const range = from && to ? `${from} – ${to}` : from ? `From ${from}` : to ? `Ends ${to}` : 'No dates set';
  const value = Number(agreement?.total_value) > 0 ? ` · ${formatMoney(agreement.total_value)}` : '';
  return `Agreement · ${range}${value}`;
}

export function budgetMeta(budget) {
  const year = budget?.fiscal_year ? String(budget.fiscal_year) : 'No year set';
  const total = Number(budget?.total_amount) > 0 ? ` · ${formatMoney(budget.total_amount)}` : '';
  return `Budget · ${year}${total}`;
}

const agreementPast = (agreement, today) => {
  const end = dayValue(agreement?.end_date);
  return end !== null && end < today;
};

const budgetPast = (budget, thisYear) => {
  if (budget?.status === 'closed') return true;
  const year = Number(budget?.fiscal_year);
  return Number.isFinite(year) && year > 0 && year < thisYear;
};

const buildDocuments = (group, currentAgreement, currentBudget) => {
  const today = todayValue();
  const thisYear = new Date().getFullYear();
  const docs = [];

  group.agreements.forEach((agreement) => {
    if (!agreement.file_uri) return;
    const isCurrent = currentAgreement?.id === agreement.id;
    const isPast = agreementPast(agreement, today);
    docs.push({
      id: `a-${agreement.id}`,
      kind: 'agreement',
      recordId: agreement.id,
      title: agreement.name,
      fileName: agreement.file_name || 'Agreement document',
      uri: agreement.file_uri,
      meta: agreementMeta(agreement),
      isCurrent,
      label: isCurrent ? 'Current' : isPast ? 'Past' : 'Other',
      order: dayValue(agreement.end_date) ?? dayValue(agreement.effective_date) ?? 0,
    });
  });

  group.budgets.forEach((budget) => {
    const isCurrent = currentBudget?.id === budget.id;
    const isPast = budgetPast(budget, thisYear);
    const label = isCurrent ? 'Current' : isPast ? 'Past' : 'Other';
    const order = (Number(budget.fiscal_year) || 0) * 10000;
    if (budget.source_file_uri) {
      docs.push({
        id: `b-${budget.id}-primary`,
        kind: 'budget',
        recordId: budget.id,
        title: budget.name,
        fileName: budget.source_file_name || 'Budget document',
        uri: budget.source_file_uri,
        meta: budgetMeta(budget),
        isCurrent,
        label,
        order,
      });
    }
    if (budget.secondary_file_uri) {
      docs.push({
        id: `b-${budget.id}-secondary`,
        kind: 'budget',
        recordId: budget.id,
        title: budget.name,
        fileName: budget.secondary_file_name || 'Supporting document',
        uri: budget.secondary_file_uri,
        meta: `Supporting document · ${budgetMeta(budget).replace('Budget · ', '')}`,
        isCurrent,
        label,
        order: order - 1,
      });
    }
  });

  return docs.sort((a, b) => (b.isCurrent ? 1 : 0) - (a.isCurrent ? 1 : 0) || b.order - a.order);
};

export function groupByFunder(agreements = [], budgets = []) {
  const groups = new Map();

  const ensure = (name) => {
    const key = funderKey(name);
    if (!groups.has(key)) {
      groups.set(key, { key, name: funderLabel(name), agreements: [], budgets: [] });
    }
    return groups.get(key);
  };

  agreements.forEach((agreement) => ensure(agreement.funder_name).agreements.push(agreement));
  budgets.forEach((budget) => ensure(budget.funder_name).budgets.push(budget));

  return [...groups.values()]
    .map((group) => {
      const currentAgreement = pickCurrentAgreement(group.agreements);
      const currentBudget = pickCurrentBudget(group.budgets, currentAgreement);
      return {
        ...group,
        currentAgreement,
        currentBudget,
        documents: buildDocuments(group, currentAgreement, currentBudget),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function openPrivateFile(fileUri) {
  if (!fileUri) return;
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri });
  window.open(signed_url, '_blank', 'noopener');
}