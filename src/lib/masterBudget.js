/**
 * The master budget: every budget for one fiscal year added together, so staff
 * see the organization's whole plan in one place instead of opening budgets one
 * by one. Nothing is copied or stored — it is calculated from the budgets on
 * file, so it is always current and a budget can never be counted twice.
 */

export const NO_SECTION = 'Not in a section';
export const NO_CATEGORY = 'Uncategorized';
export const NO_LINE_DETAIL = 'Budget total only (no line detail)';

/** The fiscal year exactly as it is stored, trimmed — '' when it is not set. */
export const fiscalYearOf = (budget) => String(budget?.fiscal_year ?? '').trim();

/** Every fiscal year the budgets on file belong to, newest first. */
export function budgetYears(budgets = []) {
  return [...new Set(budgets.map(fiscalYearOf).filter(Boolean))].sort((a, b) => b.localeCompare(a));
}

/** Budgets with no fiscal year — they cannot be counted in any year until one is set. */
export function budgetsMissingYear(budgets = []) {
  return budgets.filter((budget) => !fiscalYearOf(budget));
}

/** What a budget's lines add up to (falls back to its stored total). */
export function budgetLineTotal(budget) {
  const lines = budget?.lines || [];
  if (lines.length) {
    return lines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0);
  }
  return Number(budget?.total_amount) || 0;
}

/**
 * Adds every budget belonging to `year` together, grouped into its sections and
 * the categories inside them, and keeps a row per contributing budget.
 */
export function buildMasterBudget(budgets = [], year) {
  const wanted = String(year ?? '');
  const included = budgets.filter((budget) => fiscalYearOf(budget) === wanted);
  const sections = new Map();
  let restricted = 0;
  let lineCount = 0;

  const add = (sectionName, category, amount, isRestricted) => {
    if (!sections.has(sectionName)) {
      sections.set(sectionName, { name: sectionName, total: 0, categories: new Map() });
    }
    const section = sections.get(sectionName);
    section.total += amount;
    const existing = section.categories.get(category) || { name: category, amount: 0, restricted: 0 };
    existing.amount += amount;
    if (isRestricted) existing.restricted += amount;
    section.categories.set(category, existing);
    if (isRestricted) restricted += amount;
  };

  const rows = included.map((budget) => {
    const sectionNames = new Map((budget.sections || []).map((section) => [section.id, section.name]));
    const lines = budget.lines || [];
    let amount = 0;

    lines.forEach((line) => {
      const value = Number(line.amount) || 0;
      amount += value;
      lineCount += 1;
      add(
        sectionNames.get(line.section_id) || NO_SECTION,
        (line.category || '').trim() || NO_CATEGORY,
        value,
        !!line.restricted,
      );
    });

    if (!lines.length) {
      const value = Number(budget.total_amount) || 0;
      amount = value;
      if (value) add(NO_LINE_DETAIL, NO_CATEGORY, value, false);
    }

    return {
      id: budget.id,
      name: budget.name,
      budget_type: budget.budget_type,
      funder_name: budget.funder_name,
      funding_stream: budget.funding_stream,
      status: budget.status,
      amount,
      lineCount: lines.length,
    };
  });

  const sectionList = [...sections.values()]
    .map((section) => ({
      name: section.name,
      total: section.total,
      categories: [...section.categories.values()].sort((a, b) => b.amount - a.amount),
    }))
    .sort((a, b) => b.total - a.total);

  const budgeted = sectionList.reduce((sum, section) => sum + section.total, 0);

  return {
    year: wanted,
    budgets: rows.sort((a, b) => b.amount - a.amount),
    sections: sectionList,
    totals: {
      budgeted,
      restricted,
      unrestricted: budgeted - restricted,
      lineCount,
      budgetCount: included.length,
    },
  };
}