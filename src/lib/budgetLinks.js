import { base44 } from '@/api/base44Client';

/**
 * Keep a budget and its funder agreement pointing at each other, whichever side
 * the link was made from. Linking replaces any previous link on the other side.
 */
export async function linkBudgetToAgreement({ budgetId, budgetName, agreementId, previousAgreementId }) {
  if (!budgetId) return;

  if (previousAgreementId && previousAgreementId !== agreementId) {
    const previous = await base44.entities.FunderAgreement.get(previousAgreementId).catch(() => null);
    if (previous && previous.budget_id === budgetId) {
      await base44.entities.FunderAgreement.update(previousAgreementId, { budget_id: '', budget_name: '' });
    }
  }

  if (!agreementId) return;
  const agreement = await base44.entities.FunderAgreement.get(agreementId).catch(() => null);
  if (!agreement) return;
  if (agreement.budget_id === budgetId && (agreement.budget_name || '') === (budgetName || '')) return;
  await base44.entities.FunderAgreement.update(agreementId, {
    budget_id: budgetId,
    budget_name: budgetName || '',
  });

  const budget = await base44.entities.Budget.get(budgetId).catch(() => null);
  if (budget && budget.agreement_id !== agreementId) {
    await base44.entities.Budget.update(budgetId, { agreement_id: agreementId });
  }
}

/** Set the linked budget on an agreement, and mirror it on that budget. */
export async function setAgreementBudget({ agreementId, budgetId, budgetName, previousBudgetId }) {
  await base44.entities.FunderAgreement.update(agreementId, {
    budget_id: budgetId || '',
    budget_name: budgetName || '',
  });

  if (previousBudgetId && previousBudgetId !== budgetId) {
    const previous = await base44.entities.Budget.get(previousBudgetId).catch(() => null);
    if (previous && previous.agreement_id === agreementId) {
      await base44.entities.Budget.update(previousBudgetId, { agreement_id: '' });
    }
  }

  if (!budgetId) return;
  const budget = await base44.entities.Budget.get(budgetId).catch(() => null);
  if (budget && budget.agreement_id !== agreementId) {
    await base44.entities.Budget.update(budgetId, { agreement_id: agreementId });
  }
}