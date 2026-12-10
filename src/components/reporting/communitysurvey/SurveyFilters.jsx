import React from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { EMPTY_FILTERS } from '@/lib/communitySurveyStats';

const ALL = 'all';

const SELECTS = [
  { key: 'neighbourhood', label: 'Neighbourhood' },
  { key: 'familiarity', label: 'Familiarity with Candora' },
  { key: 'community_connection', label: 'Community connection' },
  { key: 'challenge', label: 'Household challenge' },
  { key: 'program', label: 'Requested program or service' },
  { key: 'priority', label: 'Strategic priority' },
  { key: 'source', label: 'Response source' },
];

// One filter bar drives the whole dashboard, the written responses and the report.
export default function SurveyFilters({ filters, onChange, options }) {
  const update = (key, value) => onChange({ ...filters, [key]: value === ALL ? '' : value });
  const active = Object.values(filters).some(Boolean);

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-accent" />
          <p className="text-sm font-semibold">Filters</p>
        </div>
        {active && (
          <Button variant="ghost" size="sm" onClick={() => onChange({ ...EMPTY_FILTERS })} className="h-7 gap-1 text-xs">
            <RotateCcw className="h-3 w-3" /> Clear
          </Button>
        )}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="filter-from" className="text-xs font-medium text-muted-foreground">Submitted from</label>
          <Input
            id="filter-from"
            type="date"
            value={filters.from}
            onChange={(event) => update('from', event.target.value)}
            className="mt-1 h-9"
          />
        </div>
        <div>
          <label htmlFor="filter-to" className="text-xs font-medium text-muted-foreground">Submitted to</label>
          <Input
            id="filter-to"
            type="date"
            value={filters.to}
            onChange={(event) => update('to', event.target.value)}
            className="mt-1 h-9"
          />
        </div>

        {SELECTS.map(item => (
          <div key={item.key}>
            <label className="text-xs font-medium text-muted-foreground">{item.label}</label>
            <Select value={filters[item.key] || ALL} onValueChange={(value) => update(item.key, value)}>
              <SelectTrigger className="mt-1 h-9">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All</SelectItem>
                {(options?.[item.key] || []).map(option => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </div>
  );
}