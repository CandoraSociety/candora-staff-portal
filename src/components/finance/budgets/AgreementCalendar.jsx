import React, { useMemo, useState } from 'react';
import {
  addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay,
  isSameMonth, startOfMonth, startOfWeek, subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const TYPE_STYLE = {
  reporting: 'bg-purple-500',
  payment: 'bg-emerald-500',
  other: 'bg-blue-500',
};

// Month calendar of every date an agreement makes important.
export default function AgreementCalendar({ events = [] }) {
  const [month, setMonth] = useState(() => {
    const dated = events.find((event) => event.date);
    return dated ? new Date(`${dated.date}T12:00:00`) : new Date();
  });
  const [selected, setSelected] = useState(null);

  const byDay = useMemo(() => {
    const map = {};
    events.forEach((event) => {
      if (!event.date) return;
      map[event.date] = [...(map[event.date] || []), event];
    });
    return map;
  }, [events]);

  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 0 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 0 }),
  });

  const key = (day) => format(day, 'yyyy-MM-dd');
  const selectedEvents = selected ? byDay[key(selected)] || [] : [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{format(month, 'MMMM yyyy')}</h3>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" onClick={() => setMonth(subMonths(month, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setMonth(new Date())}>Today</Button>
          <Button size="icon" variant="ghost" onClick={() => setMonth(addMonths(month, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px rounded-lg border bg-border overflow-hidden">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label) => (
          <div key={label} className="bg-muted/60 px-2 py-1 text-center text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </div>
        ))}
        {days.map((day) => {
          const dayEvents = byDay[key(day)] || [];
          const isSelected = selected && isSameDay(day, selected);
          return (
            <button
              key={key(day)}
              type="button"
              onClick={() => setSelected(day)}
              className={cn(
                'min-h-[74px] bg-card p-1.5 text-left align-top transition-colors hover:bg-muted/40',
                !isSameMonth(day, month) && 'bg-muted/20 text-muted-foreground',
                isSelected && 'ring-2 ring-inset ring-primary',
              )}
            >
              <span className="text-xs font-medium">{format(day, 'd')}</span>
              <span className="mt-1 flex flex-col gap-0.5">
                {dayEvents.slice(0, 3).map((event, index) => (
                  <span key={`${event.id || index}`} className="flex items-center gap-1 truncate text-[10px] leading-tight">
                    <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', TYPE_STYLE[event.type] || TYPE_STYLE.other)} />
                    <span className="truncate">{event.title}</span>
                  </span>
                ))}
                {dayEvents.length > 3 && (
                  <span className="text-[10px] text-muted-foreground">+{dayEvents.length - 3} more</span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-lg border p-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {selected ? format(selected, 'EEEE, MMMM d, yyyy') : 'Select a day to see its dates'}
        </p>
        {selectedEvents.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">
            {selected ? 'Nothing falls on this day.' : ''}
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {selectedEvents.map((event, index) => (
              <li key={`${event.id || index}`} className="text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <span className={cn('h-2 w-2 rounded-full', TYPE_STYLE[event.type] || TYPE_STYLE.other)} />
                  {event.title}
                </span>
                {event.details && <p className="ml-4 text-xs text-muted-foreground">{event.details}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}