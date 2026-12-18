import React from 'react';
import { Link } from 'react-router-dom';
import moment from 'moment';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Pencil, Trash2, RotateCcw } from 'lucide-react';
import { orgToday } from '@/lib/orgDate';

const PRIORITY = {
  low: { label: 'Low', className: 'bg-muted text-muted-foreground' },
  medium: { label: 'Medium', className: 'bg-blue-100 text-blue-700' },
  high: { label: 'High', className: 'bg-rose-100 text-rose-700' },
};

const STATUS = {
  open: { label: 'Open', className: 'bg-amber-100 text-amber-800' },
  completed: { label: 'Completed', className: 'bg-emerald-100 text-emerald-700' },
  cancelled: { label: 'Cancelled', className: 'bg-muted text-muted-foreground' },
};

export default function DonorTaskItem({ task, onEdit, onComplete, onReopen, onDelete, showDonor = false }) {
  const priority = PRIORITY[task.priority] || PRIORITY.medium;
  const status = STATUS[task.status] || STATUS.open;
  const overdue = task.status === 'open' && task.due_date && task.due_date < orgToday();
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{task.title}</span>
          <Badge className={status.className}>{status.label}</Badge>
          <Badge className={priority.className}>{priority.label}</Badge>
          {overdue && <Badge className="bg-rose-100 text-rose-700">Overdue</Badge>}
        </div>
        {showDonor && task.donor_id && (
          <Link to={`/donors/${task.donor_id}`} className="text-sm font-medium text-primary hover:underline">
            {task.donor_name || 'Open donor profile'}
          </Link>
        )}
        {task.description && <p className="text-sm text-muted-foreground whitespace-pre-line">{task.description}</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>Due: {task.due_date ? moment(task.due_date).format('MMM D, YYYY') : 'No due date'}</span>
          <span>Assigned: {task.assigned_to_name || 'Unassigned'}</span>
          {task.snoozed_until && <span>Deferred until {moment(task.snoozed_until).format('MMM D, YYYY')}</span>}
          {task.status === 'completed' && task.completed_at && (
            <span>Completed {moment(task.completed_at).format('MMM D, YYYY')}{task.completed_by_name ? ` by ${task.completed_by_name}` : ''}</span>
          )}
        </div>
        {task.notes && <p className="text-xs text-muted-foreground whitespace-pre-line">{task.notes}</p>}
      </div>
      <div className="flex items-center gap-1">
        {task.status === 'open' ? (
          <Button variant="outline" size="sm" onClick={() => onComplete?.(task)}>
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Complete
          </Button>
        ) : task.status === 'completed' ? (
          <Button variant="outline" size="sm" onClick={() => onReopen?.(task)}>
            <RotateCcw className="w-3.5 h-3.5 mr-1" /> Reopen
          </Button>
        ) : null}
        {onEdit && (
          <button className="p-1.5 rounded hover:bg-muted" title="Edit task" onClick={() => onEdit(task)}>
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
        {onDelete && (
          <button
            className="p-1.5 rounded hover:bg-muted text-destructive"
            title="Delete task"
            onClick={() => { if (window.confirm('Delete this task?')) onDelete(task); }}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}