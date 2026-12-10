import React from 'react';
import { Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { toggleSelection } from '@/lib/communitySurvey';

// One question, rendered as large touch-friendly targets. Single and multiple
// selection share the same control; multiple selection re-applies the question's
// limit and keeps exclusive options (None of the above) on their own.
export default function SurveyQuestionField({ question, answers, onChange, error }) {
  const value = answers[question.key];
  const selected = Array.isArray(value) ? value : [];
  const otherSelected = Array.isArray(value) ? value.includes('other') : value === 'other';

  if (question.type === 'text') {
    return (
      <div>
        <label htmlFor={question.key} className="block text-base font-semibold leading-snug text-foreground">
          {question.label}
          <span className="ml-2 align-middle text-xs font-normal text-muted-foreground">Optional</span>
        </label>
        <Textarea
          id={question.key}
          value={value || ''}
          onChange={(event) => onChange(question.key, event.target.value)}
          placeholder={question.placeholder}
          rows={4}
          maxLength={1000}
          className="mt-3 text-base"
        />
      </div>
    );
  }

  const isMulti = question.type === 'multi';
  const atMax = Boolean(question.max) && selected.length >= question.max;

  return (
    <fieldset id={question.key}>
      <legend className="text-base font-semibold leading-snug text-foreground">
        {question.label}
        {question.required && <span className="ml-1 text-destructive" aria-hidden="true">*</span>}
      </legend>

      {(question.help || question.max) && (
        <p className="mt-1.5 text-sm text-muted-foreground">
          {question.help}
          {question.max && (
            <span className={cn('ml-1', atMax && 'font-semibold text-accent')}>
              {selected.length} of {question.max} selected
            </span>
          )}
        </p>
      )}

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {question.options.map((option) => {
          const isSelected = isMulti ? selected.includes(option.value) : value === option.value;
          const blocked = isMulti && atMax && !isSelected && !option.exclusive;

          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(
                question.key,
                isMulti ? toggleSelection(question, selected, option.value) : option.value,
              )}
              aria-pressed={isSelected}
              disabled={blocked}
              className={cn(
                'flex min-h-[3.5rem] w-full items-start gap-3 rounded-xl border-2 p-3.5 text-left text-base leading-snug transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight focus-visible:ring-offset-2',
                isSelected
                  ? 'border-primary bg-primary/15 text-foreground shadow-sm'
                  : 'border-border bg-card hover:border-primary/50 hover:bg-primary/5',
                blocked && 'cursor-not-allowed opacity-40 hover:border-border hover:bg-card',
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border-2',
                  isMulti ? 'rounded-md' : 'rounded-full',
                  isSelected ? 'border-accent bg-accent text-accent-foreground' : 'border-muted-foreground/40',
                )}
              >
                {isSelected && <Check className="h-4 w-4" strokeWidth={3} />}
              </span>
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>

      {otherSelected && question.otherKey && (
        <div className="mt-3">
          <label htmlFor={question.otherKey} className="text-sm font-medium text-foreground">
            Please tell us more
          </label>
          <Input
            id={question.otherKey}
            value={answers[question.otherKey] || ''}
            onChange={(event) => onChange(question.otherKey, event.target.value)}
            placeholder={question.otherPlaceholder}
            maxLength={200}
            className="mt-1.5 h-12 text-base"
          />
        </div>
      )}

      {error && <p className="mt-2 text-sm font-medium text-destructive">{error}</p>}
    </fieldset>
  );
}