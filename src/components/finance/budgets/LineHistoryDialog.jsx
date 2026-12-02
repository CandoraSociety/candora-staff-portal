import React from 'react';
import { format } from 'date-fns';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { formatMoney } from '@/lib/budgetExcel';
import { lineHistory } from '@/lib/budgetMath';

const when = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : format(date, 'MMM d, yyyy h:mm a');
};

// Where one line's money came from, and where any of it went.
export default function LineHistoryDialog({ open, onOpenChange, line, totals, movements }) {
  if (!line) return null;
  const entry = totals[line.id] || { base: 0, in: 0, out: 0, current: 0 };
  const history = lineHistory(line.id, movements || []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base">
            {line.name}
            <span className="mt-1 block text-xs font-normal text-muted-foreground">
              {line.budget_name} · {line.section_name}
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-md border p-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Original budget</p>
            <p className="font-semibold">{formatMoney(entry.base)}</p>
          </div>
          <div className="rounded-md border p-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Now</p>
            <p className="font-semibold">{formatMoney(entry.current)}</p>
          </div>
          <div className="rounded-md border p-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Moved in</p>
            <p className="font-semibold text-emerald-700">{formatMoney(entry.in)}</p>
          </div>
          <div className="rounded-md border p-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Moved out</p>
            <p className="font-semibold text-rose-700">{formatMoney(entry.out)}</p>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            History of this line ({history.length})
          </p>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No money has been moved into or out of this line in this scenario.
            </p>
          ) : (
            <ul className="space-y-2">
              {history.map((movement) => {
                const incoming = movement.direction === 'in';
                const counterpart = incoming ? movement.from_label : movement.to_label;
                return (
                  <li key={movement.id} className="rounded-md border p-2">
                    <div className="flex items-center gap-2">
                      {incoming ? (
                        <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4 text-rose-600" />
                      )}
                      <span className="text-sm font-medium">
                        {incoming ? 'From' : 'To'} {counterpart}
                      </span>
                      <span className="ml-auto text-sm font-semibold">
                        {formatMoney(movement.amount)}
                      </span>
                    </div>
                    {(movement.note || movement.created_by_name || movement.created_date) && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {[movement.note, movement.created_by_name, when(movement.created_date)]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}