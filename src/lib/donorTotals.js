import { base44 } from '@/api/base44Client';

// Recalculates a donor's recorded giving summary on the server from their
// complete gift history, so the donor record always matches the gift records.
// Historical imported totals live in separate fields and are never touched.
export async function recalcDonorTotals(donorId) {
  if (!donorId) return;
  await base44.functions.invoke('recalcDonorSummaries', { donor_id: donorId });
}