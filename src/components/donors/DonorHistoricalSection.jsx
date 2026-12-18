import React, { useState } from 'react';
import moment from 'moment';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatMoneyExact } from '@/lib/donorConstants';
import DonorReconciliationDialog from '@/components/donors/DonorReconciliationDialog';

const OVERLAP_LABELS = {
  unknown: 'Overlap not yet determined',
  none: 'Separate period — not among recorded gifts',
  full: 'Already among the recorded gifts',
  partial: 'Partly separate from recorded gifts',
};

// Imported historical giving, kept strictly separate from recorded giving.
// Shows the original imported values, any unverified estimate (clearly marked),
// the staff-confirmed non-overlapping amount, and the reconciliation history.
export default function DonorHistoricalSection({ donor, onChanged }) {
  const [dialogOpen, setDialogOpen] = useState(false);

  const importedTotal = Number(donor.imported_total ?? donor.historical_total) || 0;
  const importedFirst = donor.imported_first_date || donor.historical_first_date || '';
  const importedLast = donor.imported_last_date || donor.historical_last_date || '';
  const estimated = Number(donor.historical_estimated_total) || 0;
  const confirmed = Number(donor.confirmed_historical_total) || 0;
  const overlap = donor.historical_overlap || 'unknown';
  const status = donor.historical_status || 'none';
  const history = Array.isArray(donor.historical_reconciliation_history)
    ? donor.historical_reconciliation_history
    : [];

  const hasAny = importedTotal > 0 || estimated > 0 || confirmed > 0 || importedFirst || importedLast;
  if (!hasAny) return null;

  return (
    <div className="rounded-lg border px-4 py-3 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-sm font-semibold">
            Historical giving from an imported donor list
            {status === 'reconciled'
              ? <Badge className="ml-2 bg-emerald-100 text-emerald-700">Reconciled</Badge>
              : <Badge className="ml-2 bg-amber-100 text-amber-800">Needs reconciliation</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">
            Original imported total <strong>{formatMoneyExact(importedTotal)}</strong>
            {importedFirst || importedLast ? (
              <> with dates from {importedFirst ? moment(importedFirst).format('MMM D, YYYY') : '—'} to {importedLast ? moment(importedLast).format('MMM D, YYYY') : '—'}</>
            ) : null}
            {donor.imported_source && donor.imported_source !== 'none' ? <> (source: {donor.imported_source.replace(/_/g, ' ')})</> : null}.
            These amounts are shown separately and are never added to recorded giving.
          </p>
          <p className="text-sm text-muted-foreground">
            {OVERLAP_LABELS[overlap] || OVERLAP_LABELS.unknown}.
            {confirmed > 0 && <> Confirmed separate historical amount: <strong>{formatMoneyExact(confirmed)}</strong>.</>}
          </p>
          {estimated > 0 && overlap === 'unknown' && (
            <p className="text-sm text-amber-800">
              Unverified estimate: {formatMoneyExact(estimated)} (legacy total minus recorded gifts). This is only an
              estimate and is not treated as verified historical giving.
            </p>
          )}
          {donor.historical_reconciliation_note && (
            <p className="text-sm">
              <span className="text-muted-foreground">Decision note: </span>{donor.historical_reconciliation_note}
            </p>
          )}
          {donor.historical_reconciled_by_name && (
            <p className="text-xs text-muted-foreground">
              Recorded by {donor.historical_reconciled_by_name}
              {donor.historical_reconciled_at ? ` on ${moment(donor.historical_reconciled_at).format('MMM D, YYYY HH:mm')}` : ''}
            </p>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
          {status === 'reconciled' ? 'Update reconciliation' : 'Reconcile history'}
        </Button>
      </div>

      {history.length > 0 && (
        <div className="border-t pt-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Decision history</div>
          <ul className="space-y-1 text-xs text-muted-foreground">
            {[...history].reverse().map((h, i) => (
              <li key={`${h.at}-${i}`}>
                {moment(h.at).format('MMM D, YYYY HH:mm')} — {h.by_name || 'Staff'}: {OVERLAP_LABELS[h.overlap] || h.overlap}
                {Number(h.confirmed_amount) > 0 ? ` (${formatMoneyExact(Number(h.confirmed_amount))} confirmed separate)` : ''}
                {h.note ? ` — ${h.note}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      <DonorReconciliationDialog open={dialogOpen} onOpenChange={setDialogOpen} donor={donor} />
    </div>
  );
}