// Shared gift inclusion rules, mirroring base44/shared/donorSummary.ts:
// a received financial gift has status 'received' (or unset) and is not an
// in-kind gift or a pledge. Refunded, pending and failed gifts are excluded.
export function isReceivedFinancialGift(gift) {
  if (!gift) return false;
  const status = gift.status || 'received';
  if (status !== 'received') return false;
  if (gift.donation_type === 'in_kind' || gift.donation_type === 'pledge') return false;
  return true;
}

// Server query fragment matching the same received financial gift rule.
export function receivedFinancialGiftQuery(extra = {}) {
  const { $and = [], ...rest } = extra;
  return {
    ...rest,
    $and: [
      ...$and,
      { $or: [{ status: 'received' }, { status: { $exists: false } }, { status: '' }] },
      { donation_type: { $nin: ['in_kind', 'pledge'] } },
    ],
  };
}

export function sumReceivedFinancial(gifts = []) {
  return gifts
    .filter(isReceivedFinancialGift)
    .reduce((sum, g) => sum + (Number(g.amount) || 0), 0);
}