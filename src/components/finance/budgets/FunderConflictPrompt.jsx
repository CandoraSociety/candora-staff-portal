import React, { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatMoney } from '@/lib/budgetExcel';

const asDate = (value) => {
  try {
    return format(parseISO(String(value).slice(0, 10)), 'MMM d, yyyy');
  } catch {
    return String(value || '—');
  }
};

const display = (row, side) => {
  const value = side === 'budget' ? row.budgetValue : row.agreementValue;
  if (row.money) return formatMoney(Number(value) || 0);
  if (row.key === 'period_start' || row.key === 'period_end') return asDate(value);
  return String(value || '—');
};

export default function FunderConflictPrompt({ open, rows = [], onOpenChange, onResolve }) {
  const [choices, setChoices] = useState({});

  useEffect(() => {
    if (!open) return;
    setChoices(Object.fromEntries(rows.map((row) => [row.key, row.defaultSide || 'agreement'])));
  }, [open, rows]);

  const pick = (key, side) => setChoices((prev) => ({ ...prev, [key]: side }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>These details don’t match</DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          The budget and the agreement you linked describe the same funding but disagree here. Pick
          the detail that is correct — it is copied to both, so the funder card reads the same everywhere.
        </p>

        <div className="space-y-3">
          {rows.map((row) => (
            <div key={row.key} className="rounded-lg border p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {row.label}
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {['budget', 'agreement'].map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => pick(row.key, side)}
                    className={cn(
                      'rounded-md border p-2 text-left text-sm transition-colors hover:bg-muted/60',
                      choices[row.key] === side && 'border-primary bg-primary/5 ring-1 ring-primary',
                    )}
                  >
                    <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                      {side === 'budget' ? 'On the budget' : 'On the agreement'}
                    </span>
                    <span className="block font-medium">{display(row, side)}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="ghost" onClick={() => onResolve(null)}>Keep both as they are</Button>
          <Button onClick={() => onResolve(choices)}>Use these details</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}