import React from 'react';
import { cn } from '@/lib/utils';

// A calm step indicator: where the respondent is, and how much is left.
export default function SurveyProgress({ step, total, labels }) {
  const current = Math.min(step + 1, total);
  const percent = Math.round(((step + 1) / total) * 100);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-semibold text-accent">
          Step {current} of {total}
        </span>
        <span className="text-muted-foreground">{labels[step] || 'Almost done'}</span>
      </div>

      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label="Survey progress"
      >
        <div
          className="h-full rounded-full bg-primary transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="hidden sm:flex items-center gap-1.5">
        {labels.map((label, index) => (
          <div
            key={label}
            className={cn(
              'h-1.5 flex-1 rounded-full transition-colors',
              index <= step ? 'bg-accent' : 'bg-secondary',
            )}
          />
        ))}
      </div>
    </div>
  );
}