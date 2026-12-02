import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { base44 } from '@/api/base44Client';
import { formatMoney } from '@/lib/budgetExcel';

const UNSET = '__unset__';

export const funderKey = (name) => (name || '').trim().toLowerCase() || UNSET;
export const funderLabel = (name) => (name || '').trim() || 'Funder not set';

/** The optional second line under a funder name — the stream or program funded. */
export const fundingStream = (record) => (record?.funding_stream || '').trim();

/** The funder's own reference for the agreement, shown as its own field. */
export const contractNumber = (record) => (record?.contract_number || '').trim();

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

/**
 * The name a card carries. The current agreement's wording wins, then whichever
 * name most of the records use, so a card never flips on a stray spelling.
 */
const resolveFunderName = (agreements, budgets, currentAgreement) => {
  const current = (currentAgreement?.funder_name || '').trim();
  if (current) return current;

  const names = [...agreements, ...budgets]
    .map((record) => (record.funder_name || '').trim())
    .filter(Boolean);
  if (!names.length) return '';

  const counts = new Map();
  names.forEach((name) => {
    const key = name.toLowerCase();
    const entry = counts.get(key) || { name, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  });

  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))[0].name;
};

/**
 * The stream under the funder name. The current agreement's wording wins, then
 * whichever stream most of the records carry, so one card reads one way.
 */
const resolveFundingStream = (agreements, budgets, currentAgreement) => {
  const current = fundingStream(currentAgreement);
  if (current) return current;

  const streams = [...agreements, ...budgets].map(fundingStream).filter(Boolean);
  if (!streams.length) return '';

  const counts = new Map();
  streams.forEach((stream) => {
    const key = stream.toLowerCase();
    const entry = counts.get(key) || { name: stream, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  });

  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))[0].name;
};

export function groupByFunder(agreements = [], budgets = []) {
  const nodes = new Map();
  agreements.forEach((agreement) => nodes.set(`a:${agreement.id}`, { kind: 'agreement', record: agreement }));
  budgets.forEach((budget) => nodes.set(`b:${budget.id}`, { kind: 'budget', record: budget }));

  const parent = new Map();
  [...nodes.keys()].forEach((id) => parent.set(id, id));

  const find = (id) => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root);
    return root;
  };
  const union = (left, right) => {
    const leftRoot = find(left);
    const rightRoot = find(right);
    if (leftRoot !== rightRoot) parent.set(leftRoot, rightRoot);
  };

  // A link on either side joins the pair, so a linked budget and agreement always
  // land on the same card even if their funder names were typed differently.
  agreements.forEach((agreement) => {
    if (agreement.budget_id && nodes.has(`b:${agreement.budget_id}`)) {
      union(`a:${agreement.id}`, `b:${agreement.budget_id}`);
    }
  });
  budgets.forEach((budget) => {
    if (budget.agreement_id && nodes.has(`a:${budget.agreement_id}`)) {
      union(`b:${budget.id}`, `a:${budget.agreement_id}`);
    }
  });

  const components = new Map();
  nodes.forEach((node, id) => {
    const root = find(id);
    if (!components.has(root)) components.set(root, []);
    components.get(root).push(node);
  });

  return [...components.values()]
    .map((members) => {
      const groupAgreements = members.filter((m) => m.kind === 'agreement').map((m) => m.record);
      const groupBudgets = members.filter((m) => m.kind === 'budget').map((m) => m.record);
      const currentAgreement = pickCurrentAgreement(groupAgreements);
      const currentBudget = pickCurrentBudget(groupBudgets, currentAgreement);
      const name = resolveFunderName(groupAgreements, groupBudgets, currentAgreement);
      const stream = resolveFundingStream(groupAgreements, groupBudgets, currentAgreement);
      const group = {
        key: `${funderKey(name)}|${funderKey(stream)}|${members[0]?.record?.id || ''}`,
        name: funderLabel(name),
        stream,
        agreements: groupAgreements,
        budgets: groupBudgets,
      };
      return {
        ...group,
        currentAgreement,
        currentBudget,
        documents: buildDocuments(group, currentAgreement, currentBudget),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.stream.localeCompare(b.stream));
}

/**
 * Opens a privately stored document. The file is fetched through its short-lived
 * link and handed to the browser as a download under its real name — no pop-up
 * window is involved, so nothing can be blocked by the browser or the preview frame.
 */
export async function openPrivateFile(fileUri, fileName = '') {
  if (!fileUri) {
    toast.error('No document is attached to this record.');
    return;
  }

  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri });

  try {
    const response = await fetch(signed_url);
    if (!response.ok) throw new Error('The document could not be downloaded.');
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName || 'document';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast.success(fileName ? `Downloading ${fileName}` : 'Downloading the document');
  } catch {
    // If the browser refuses the fetch, hand the short-lived link to a tab instead.
    toast.info('Opening the document in a new tab');
    window.open(signed_url, '_blank', 'noopener');
  }
}