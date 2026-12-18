import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import DonorTaskDialog from '@/components/donors/DonorTaskDialog';
import DonorTaskItem from '@/components/donors/DonorTaskItem';

export default function DonorTasksSection({ donorId, donorName }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['donor', 'tasks', donorId],
    queryFn: () => base44.entities.DonorTask.filter({ donor_id: donorId }, { sort: '-created_date', limit: 200 }),
    enabled: !!donorId,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['donor', 'tasks', donorId] });
    qc.invalidateQueries({ queryKey: ['donor', 'activity', donorId] });
    qc.invalidateQueries({ queryKey: ['donor', 'open-tasks', donorId] });
    qc.invalidateQueries({ queryKey: ['donor', 'open-task-count', donorId] });
    qc.invalidateQueries({ queryKey: ['donor-tasks'] });
    qc.invalidateQueries({ queryKey: ['donor-actions'] });
    qc.invalidateQueries({ queryKey: ['donor', 'overview'] });
    qc.invalidateQueries({ queryKey: ['donor-groups'] });
  };

  const updateStatus = useMutation({
    mutationFn: ({ task, status }) => base44.entities.DonorTask.update(task.id, status === 'completed'
      ? { status, completed_at: new Date().toISOString(), completed_by_name: user?.full_name || user?.email || '' }
      : { status, completed_at: '', completed_by_name: '' }),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (task) => base44.entities.DonorTask.delete(task.id),
    onSuccess: invalidate,
  });

  const { open, completed } = useMemo(() => {
    const openTasks = tasks.filter((t) => t.status === 'open').sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'));
    const done = tasks.filter((t) => t.status !== 'open');
    return { open: openTasks, completed: done };
  }, [tasks]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Tasks & follow-ups</h3>
          <p className="text-xs text-muted-foreground">Relationship follow-ups, including tasks accepted from stewardship recommendations. Recommendations are also shown on the Summary tab.</p>
        </div>
        <Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="w-4 h-4 mr-1.5" /> Add task
        </Button>
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-sm text-muted-foreground">Loading tasks…</div>
      ) : (
        <>
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Outstanding ({open.length})</div>
            {open.length === 0 ? (
              <div className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">No outstanding tasks.</div>
            ) : open.map((task) => (
              <DonorTaskItem
                key={task.id}
                task={task}
                onEdit={(t) => { setEditing(t); setDialogOpen(true); }}
                onComplete={(t) => updateStatus.mutate({ task: t, status: 'completed' })}
                onDelete={(t) => remove.mutate(t)}
              />
            ))}
          </div>
          {completed.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Completed & closed ({completed.length})</div>
              {completed.map((task) => (
                <DonorTaskItem
                  key={task.id}
                  task={task}
                  onEdit={(t) => { setEditing(t); setDialogOpen(true); }}
                  onReopen={(t) => updateStatus.mutate({ task: t, status: 'open' })}
                  onDelete={(t) => remove.mutate(t)}
                />
              ))}
            </div>
          )}
        </>
      )}

      <DonorTaskDialog open={dialogOpen} onOpenChange={setDialogOpen} donorId={donorId} donorName={donorName} task={editing} />
    </div>
  );
}