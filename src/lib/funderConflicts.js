/**
 * A budget and the funder agreement it is linked to describe the same funding.
 * When the two records disagree on the details that should be identical, the
 * person saving is asked which one is right, and the answer is copied to both
 * so the funder card reads the same everywhere.
 */

const BUDGET_TYPE_LABELS = {
  master: 'Master budget',
  contract: 'Contract / funder budget',
  project: 'Project budget',
  event: 'Event budget',
  department: 'Department budget',
};

const norm = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');

const money = (value) => Number(value) || 0;

export function findFundingConflicts(budget, agreement) {
  if (!budget || !agreement) return [];
  const rows = [];

  const budgetFunder = (budget.funder_name || '').trim();
  const agreementFunder = (agreement.funder_name || '').trim();
  if (budgetFunder && agreementFunder && norm(budgetFunder) !== norm(agreementFunder)) {
    rows.push({
      key: 'funder_name',
      label: 'Funder name',
      budgetValue: budgetFunder,
      agreementValue: agreementFunder,
    });
  }

  const budgetStream = (budget.funding_stream || '').trim();
  const agreementStream = (agreement.funding_stream || '').trim();
  if (budgetStream && agreementStream && norm(budgetStream) !== norm(agreementStream)) {
    rows.push({
      key: 'funding_stream',
      label: 'Funding stream',
      budgetValue: budgetStream,
      agreementValue: agreementStream,
    });
  }

  const budgetStart = budget.period_start || '';
  const agreementStart = agreement.effective_date || '';
  if (budgetStart && agreementStart && budgetStart !== agreementStart) {
    rows.push({
      key: 'period_start',
      label: 'Start date',
      budgetValue: budgetStart,
      agreementValue: agreementStart,
    });
  }

  const budgetEnd = budget.period_end || '';
  const agreementEnd = agreement.end_date || '';
  if (budgetEnd && agreementEnd && budgetEnd !== agreementEnd) {
    rows.push({
      key: 'period_end',
      label: 'End date',
      budgetValue: budgetEnd,
      agreementValue: agreementEnd,
    });
  }

  const budgetTotal = money(budget.total_amount);
  const agreementTotal = money(agreement.total_value);
  if (budgetTotal > 0 && agreementTotal > 0 && Math.abs(budgetTotal - agreementTotal) >= 1) {
    rows.push({
      key: 'total',
      label: 'Total value',
      budgetValue: budgetTotal,
      agreementValue: agreementTotal,
      money: true,
    });
  }

  const funded = agreement.agreement_type && agreement.agreement_type !== 'other';
  if (funded && budget.budget_type !== 'contract') {
    rows.push({
      key: 'budget_type',
      label: 'Budget type',
      budgetValue: BUDGET_TYPE_LABELS[budget.budget_type] || 'Budget',
      agreementValue: 'Contract / funder budget',
      defaultSide: 'budget',
    });
  }

  return rows;
}

/**
 * Turn the choices made in the prompt into the changes each record needs.
 * Budget fields go to the budget record, agreement fields to the agreement.
 */
export function applyConflictChoices(rows = [], choices = {}) {
  const budgetPatch = {};
  const agreementPatch = {};

  rows.forEach((row) => {
    const side = choices[row.key];
    if (!side) return;

    if (row.key === 'funder_name') {
      const value = side === 'budget' ? row.budgetValue : row.agreementValue;
      budgetPatch.funder_name = value;
      agreementPatch.funder_name = value;
    } else if (row.key === 'funding_stream') {
      const value = side === 'budget' ? row.budgetValue : row.agreementValue;
      budgetPatch.funding_stream = value;
      agreementPatch.funding_stream = value;
    } else if (row.key === 'period_start') {
      const value = side === 'budget' ? row.budgetValue : row.agreementValue;
      budgetPatch.period_start = value;
      agreementPatch.effective_date = value;
    } else if (row.key === 'period_end') {
      const value = side === 'budget' ? row.budgetValue : row.agreementValue;
      budgetPatch.period_end = value;
      agreementPatch.end_date = value;
    } else if (row.key === 'total') {
      // The budget total is the sum of its lines, so only the agreement can move.
      if (side === 'budget') agreementPatch.total_value = row.budgetValue;
    } else if (row.key === 'budget_type') {
      if (side === 'agreement') budgetPatch.budget_type = 'contract';
    }
  });

  return { budgetPatch, agreementPatch };
}