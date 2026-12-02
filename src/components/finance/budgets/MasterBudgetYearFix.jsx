import React, { useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';

/**
 * Budgets with no fiscal year cannot be counted in the master budget, so they
 * are listed here with a year to pick — setting it puts them straight in.
 */
export default function MasterBudgetYearFix({ budgets, years, onChanged }) {
  const [savingId, setSavingId] = useState(null);

  const assign = async (budget, year) => {
    setSavingId(budget.id);
    try {
      await base44.entities.Budget.update(budget.id, { fiscal_year: year });
      onChanged();
      toast.success(`${budget.name} is now in ${year}`);
    } catch (error) {
      toast.error('Could not set the year', { description: error?.message });
    } finally {
      setSavingId(null);
    }
  };

  if (!budgets.length) return null;

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-amber-900">
        <AlertTriangle className="h-4 w-4" />
        {budgets.length} budget{budgets.length === 1 ? '' : 's'} without a fiscal year — not counted below
      </p>
      <p className="mt-1 text-sm text-amber-800">
        Set the year so it is added to the right master budget.
      </p>
      <div className="mt-3 space-y-2">
        {budgets.map((budget) => (
          <div
            key={budget.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/70 px-3 py-2"
          >
            <span className="text-sm font-medium text-amber-900">{budget.name}</span>
            <Select
              value=""
              onValueChange={(value) => assign(budget, value)}
              disabled={savingId === budget.id}
            >
              <SelectTrigger className="h-8 w-[150px] bg-white text-xs">
                <SelectValue placeholder={savingId === budget.id ? 'Saving…' : 'Set fiscal year'} />
              </SelectTrigger>
              <SelectContent>
                {years.map((year) => (
                  <SelectItem key={year} value={year}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </div>
  );
}