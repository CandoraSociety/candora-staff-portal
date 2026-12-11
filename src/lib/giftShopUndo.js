import { base44 } from '@/api/base44Client';

// Steps back from an accidental door state. Each step clears exactly the
// timestamps and names that the later stages wrote, so the card and the
// volunteer form read correctly again.
const CLEARS = {
  shopping: ['completed_at', 'completed_by_elf'],
  checked_in: ['shopping_started_at', 'assigned_elf', 'completed_at', 'completed_by_elf'],
  waiting: ['checked_in_at', 'check_in_sequence', 'shopping_started_at', 'assigned_elf', 'completed_at', 'completed_by_elf'],
};

export const giftShopUndoSteps = (reg) => {
  const steps = [];
  if (reg?.completed) steps.push({ stage: 'shopping', label: 'Undo completed', detail: 'Puts the child back in Shopping. The elf who returned them is cleared.' });
  if (reg?.completed || reg?.shopping_started_at) steps.push({ stage: 'checked_in', label: 'Undo shopping', detail: 'Takes the child out of Shopping and back to Checked In.' });
  if (reg?.checked_in) steps.push({ stage: 'waiting', label: 'Undo check-in', detail: 'Clears the sign-in and name-tag number so the child can be signed in again.' });
  return steps;
};

export async function undoGiftShopStage(id, stage) {
  const clears = CLEARS[stage];
  if (!clears) throw new Error('That step back is not available.');
  const update = {
    $set: { completed: false, ...(stage === 'waiting' ? { checked_in: false } : {}) },
    $unset: Object.fromEntries(clears.map(field => [field, ''])),
  };
  await base44.entities.ProgramRegistration.updateMany({ id }, update);
}

// The same change, applied to the child already on screen, so the window
// updates without waiting for the board to reload.
export function giftShopAfterUndo(reg, stage) {
  const next = { ...reg, completed: false };
  (CLEARS[stage] || []).forEach(field => { next[field] = null; });
  if (stage === 'waiting') next.checked_in = false;
  return next;
}