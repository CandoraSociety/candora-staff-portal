import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import DonorTaskItem from '@/components/donors/DonorTaskItem';
import { orgToday } from '@/lib/orgDate';

const FILTERS = [
  { value: 'all', label: 'All open' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'soon', label: 'Due within 7 days' },
  { value: 'unassigned', label: 'Unassigned' },
];

function plusDays(dateStr, days) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function DonorActionCentre() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [filter, setFilter] = useState('all');
  const today = orgToday();
  const soon = plusDays(today, 7);

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['donor-tasks', 'open'],
    queryFn: () => base44.entities.DonorTask.filter({ status: 'open' }, { sort: 'due_date', limit: 300 }),
  });

  const complete = useMutation({
    mutationFn: (task) => base44.entities.DonorTask.update(task.id, {
      status: 'completed',
      completed_at: new Date().toISOString(),
      completed_by_name: user?.full_name || user?.email || '',
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor-tasks'] });
      qc.invalidateQueries({ queryKey: ['donor', 'tasks'] });
      qc.invalidateQueries({ queryKey: ['donor', 'open-tasks'] });
      qc.invalidateQueries({ queryKey: ['donor', 'open-task-count'] });
      qc.invalidateQueries({ queryKey: ['donor', 'open-task-counts'] });
    },
  });

  const filtered = useMemo(() => tasks.filter((task) => {
    if (filter === 'overdue') return task.due_date && task.due_date < today;
    if (filter === 'soon') return task.due_date && task.due_date >= today && task.due_date <= soon;
    if (filter === 'unassigned') return !task.assigned_to && !task.assigned_to_name;
    return true;
  }), [tasks, filter, today, soon]);

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-2xl font-bold font-display">Action Centre</h1>
        <p className="text-sm text-muted-foreground">Outstanding donor follow-ups and tasks. Create new tasks from a donor profile.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button key={f.value} variant={filter === f.value ? 'default' : 'outline'} size="sm" onClick={() => setFilter(f.value)}>
            {f.label}
          </Button>
        ))}
      </div>

      <Card>
        <CardContent className="p-4">
          {isLoading ? (
            <div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" /></div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">No donor tasks match this view.</div>
          ) : (
            <div className="space-y-3">
              {filtered.map((task) => (
                <DonorTaskItem
                  key={task.id}
                  task={task}
                  showDonor
                  onComplete={(t) => complete.mutate(t)}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}