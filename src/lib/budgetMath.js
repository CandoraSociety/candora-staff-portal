import { formatMoney } from './budgetExcel';

// Base, money moved in, money moved out and the resulting amount for every line.
export function lineTotals(lines = [], movements = []) {
  const totals = {};
  lines.forEach((line) => {
    totals[line.id] = {
      base: Number(line.base_amount ?? line.amount) || 0,
      in: 0,
      out: 0,
      current: 0,
    };
  });

  movements.forEach((movement) => {
    const amount = Number(movement.amount) || 0;
    if (totals[movement.to_line_id]) totals[movement.to_line_id].in += amount;
    if (totals[movement.from_line_id]) totals[movement.from_line_id].out += amount;
  });

  Object.values(totals).forEach((entry) => {
    entry.current = entry.base + entry.in - entry.out;
  });

  return totals;
}

// Every move that touched one line — what it gave away and what it received.
export function lineHistory(lineId, movements = []) {
  return movements
    .filter((movement) => movement.from_line_id === lineId || movement.to_line_id === lineId)
    .map((movement) => ({
      ...movement,
      direction: movement.to_line_id === lineId ? 'in' : 'out',
    }));
}

// Checks the moves made in a scenario against the funder rules that govern the
// budgets behind it, and flags anything that would need an amendment.
export function movementWarnings({ lines = [], movements = [], budgets = [], agreements = [] }) {
  const warnings = [];
  const lineById = Object.fromEntries(lines.map((line) => [line.id, line]));
  const agreementsById = Object.fromEntries(agreements.map((agreement) => [agreement.id, agreement]));

  const movedOutOfLine = {};
  movements.forEach((movement) => {
    const amount = Number(movement.amount) || 0;
    movedOutOfLine[movement.from_line_id] = (movedOutOfLine[movement.from_line_id] || 0) + amount;
  });

  lines
    .filter((line) => line.restricted)
    .forEach((line) => {
      const moved = movedOutOfLine[line.id] || 0;
      if (moved > 0) {
        warnings.push({
          severity: 'violation',
          message: `${line.budget_name} · ${line.name} is restricted to its own purpose, but ${formatMoney(moved)} has been moved out of it.`,
        });
      }
    });

  budgets.forEach((budget) => {
    const agreement = agreementsById[budget.agreement_id];
    if (!agreement) return;

    const budgetLines = lines.filter((line) => line.budget_id === budget.id);
    if (!budgetLines.length) return;
    const budgetBase = budgetLines.reduce((sum, line) => sum + (Number(line.base_amount) || 0), 0);

    (agreement.movement_rules || []).forEach((rule) => {
      const percent = Number(rule.max_percent);
      if (!Number.isFinite(percent)) return;

      const scoped = rule.section_name
        ? budgetLines.filter(
            (line) => String(line.section_name || '').toLowerCase() === rule.section_name.toLowerCase(),
          )
        : budgetLines;
      if (!scoped.length) return;

      const base = rule.basis === 'total'
        ? budgetBase
        : scoped.reduce((sum, line) => sum + (Number(line.base_amount) || 0), 0);
      if (!base) return;

      const moved = scoped.reduce((sum, line) => sum + (movedOutOfLine[line.id] || 0), 0);
      const limit = base * (percent / 100);
      const where = rule.section_name || budget.name;

      if (moved > limit + 0.005) {
        warnings.push({
          severity: 'violation',
          message: `${agreement.name}: ${formatMoney(moved)} moved out of ${where}. The limit before an amendment is ${formatMoney(limit)} (${percent}% of ${formatMoney(base)}).`,
        });
      } else if (moved > limit * 0.9) {
        warnings.push({
          severity: 'warning',
          message: `${agreement.name}: ${formatMoney(moved)} of the ${formatMoney(limit)} allowed out of ${where} has been used (${percent}% limit).`,
        });
      }
    });
  });

  return warnings;
}

// Sections of a budget with their totals, in display order.
export function sectionSummaries(budget) {
  const sections = [...(budget?.sections || [])].sort(
    (a, b) => (a.display_order || 0) - (b.display_order || 0),
  );
  const lines = budget?.lines || [];
  return sections
    .map((section) => {
      const sectionLines = lines.filter((line) => line.section_id === section.id);
      return {
        ...section,
        lines: sectionLines,
        total: sectionLines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0),
      };
    })
    .filter((section) => section.lines.length);
}