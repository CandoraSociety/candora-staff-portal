import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import moment from 'moment';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Clock, Pencil, RotateCcw, XCircle } from 'lucide-react';
import DonorActionDialog from '@/components/donors/DonorActionDialog';
import { orgToday } from '@/lib/orgDate';

const PRIORITY = {
  low: { label: 'Low', className: 'bg-muted text-muted-foreground' },
  medium: { label: 'Medium', className: 'bg-blue-100 text-blue-700' },
  high: { label: 'High', className: 'bg-rose-100 text-rose-700' },
};

const STATUS = {
  open: { label: 'Open', className: 'bg-amber-100 text-amber-800' },
  accepted: { label: 'In progress', className: 'bg-blue-100 text-blue-700' },
  deferred: { label: 'Deferred', className: 'bg-slate-100 text-slate-700' },
  completed: { label: 'Completed', className: 'bg-emerald-100 text-emerald-700' },
  dismissed: { label: 'Dismissed', className: 'bg-muted text-muted-foreground' },
  cancelled: { label: 'Cancelled', className: 'bg-muted text-muted-foreground' },
};

export default function DonorActionItem({ item, showDonor = false }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [dialog, setDialog] = useState(null);
  const today = orgToday();
  const priority = PRIORITY[item.priority] || PRIORITY.medium;
  const status = STATUS[item.status] || STATUS.open;
  const active = ['open', 'accepted', 'deferred'].includes(item.status);
  const overdue = active && item.due_date && item.due_date < today;
  const userName = user?.full_name || user?.email || '';

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['donor-recommendations'] });
    qc.invalidateQueries({ queryKey: ['donor-tasks'] });
    qc.invalidateQueries({ queryKey: ['donor', 'overview'] });
    qc.invalidateQueries({ queryKey: ['donor', 'tasks', item.donor_id] });
    qc.invalidateQueries({ queryKey: ['donor', 'activity', item.donor_id] });
    qc.invalidateQueries({ queryKey: ['donor', 'open-tasks', item.donor_id] });
    qc.invalidateQueries({ queryKey: ['donor', 'open-task-count', item.donor_id] });
    qc.invalidateQueries({ queryKey: ['donor', item.donor_id] });
    qc.invalidateQueries({ queryKey: ['donor-groups'] });
  };

  const callRecommendation = async (action, payload = {}) => {
    const res = await base44.functions.invoke('donorRecommendation', { action, recommendation_id: item.id, ...payload });
    return res.data;
  };

  const complete = useMutation({
    mutationFn: async () => {
      if (item.kind === 'recommendation') return callRecommendation('complete', { outcome_note: item.outcome_note || '' });
      return base44.entities.DonorTask.update(item.id, { status: 'completed', completed_at: new Date().toISOString(), completed_by_name: userName });
    },
    onSuccess: invalidate,
  });

  const reopen = useMutation({
    mutationFn: async () => {
      if (item.kind === 'task') return base44.entities.DonorTask.update(item.id, { status: 'open', completed_at: '', completed_by_name: '' });
      return null;
    },
    onSuccess: invalidate,
  });

  const submitDialog = async (mode, form) => {
    if (item.kind === 'recommendation') {
      if (mode === 'accept') await callRecommendation('accept', { priority: form.priority, due_date: form.due_date, assigned_to: form.assigned_to, assigned_to_name: form.assigned_to_name });
      else if (mode === 'defer') await callRecommendation('defer', { deferred_until: form.deferred_until });
      else if (mode === 'dismiss') await callRecommendation('dismiss', { dismissal_reason: form.dismissal_reason });
      else if (mode === 'edit') await callRecommendation('update', { priority: form.priority, due_date: form.due_date, assigned_to: form.assigned_to, assigned_to_name: form.assigned_to_name, outcome_note: form.outcome_note });
    } else {
      if (mode === 'defer') await base44.entities.DonorTask.update(item.id, { snoozed_until: form.deferred_until, due_date: form.deferred_until });
      else if (mode === 'edit') await base44.entities.DonorTask.update(item.id, { priority: form.priority, due_date: form.due_date, assigned_to: form.assigned_to, assigned_to_name: form.assigned_to_name, notes: form.outcome_note });
    }
    invalidate();
  };

  return (
    <div className="rounded-lg border p-3 space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{item.title}</span>
            <Badge className={status.className}>{status.label}</Badge>
            <Badge className={priority.className}>{priority.label}</Badge>
            {overdue && <Badge className="bg-rose-100 text-rose-700">Overdue</Badge>}
            {item.priority_overridden && <Badge className="bg-muted text-muted-foreground">Priority adjusted</Badge>}
          </div>
          {showDonor && item.donor_id && (
            <Link to={`/donors/${item.donor_id}`} className="text-sm font-medium text-primary hover:underline">{item.donor_name || 'Open donor profile'}</Link>
          )}
          {item.reason && <p className="text-sm text-muted-foreground whitespace-pre-line">{item.reason}</p>}
          {item.supporting_info && <p className="text-xs text-muted-foreground whitespace-pre-line">{item.supporting_info}</p>}
          {item.priority_note && <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Priority:</span> {item.priority_note}</p>}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>Due: {item.due_date ? moment(item.due_date).format('MMM D, YYYY') : 'No due date'}</span>
            <span>Assigned: {item.assigned_to_name || 'Unassigned'}</span>
            {item.status === 'deferred' && item.deferred_until && <span>Deferred until {moment(item.deferred_until).format('MMM D, YYYY')}</span>}
            {item.status === 'completed' && item.completed_at && <span>Completed {moment(item.completed_at).format('MMM D, YYYY')}{item.completed_by_name ? ` by ${item.completed_by_name}` : ''}</span>}
            {item.status === 'dismissed' && item.dismissed_at && <span>Dismissed {moment(item.dismissed_at).format('MMM D, YYYY')}</span>}
            {item.last_communication_at && (
              <span>
                Last contact: {moment(item.last_communication_at).format('MMM D, YYYY')} via {item.last_communication_channel === 'sms' ? 'text' : 'email'}
                {item.last_communication_type ? ` (${String(item.last_communication_type).replace(/_/g, ' ')})` : ''}
              </span>
            )}
          </div>
          {item.dismissal_reason && <p className="text-xs text-muted-foreground">Dismissal reason: {item.dismissal_reason}</p>}
          {item.outcome_note && <p className="text-xs text-muted-foreground whitespace-pre-line">Outcome: {item.outcome_note}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {item.kind === 'recommendation' && item.status === 'open' && (
            <Button variant="outline" size="sm" onClick={() => setDialog('accept')}>Accept</Button>
          )}
          {active && (
            <Button variant="outline" size="sm" onClick={() => complete.mutate()} disabled={complete.isPending}>
              <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Complete
            </Button>
          )}
          {active && <Button variant="ghost" size="sm" onClick={() => setDialog('defer')}><Clock className="w-3.5 h-3.5 mr-1" /> Defer</Button>}
          {item.kind === 'recommendation' && active && <Button variant="ghost" size="sm" onClick={() => setDialog('dismiss')}><XCircle className="w-3.5 h-3.5 mr-1" /> Dismiss</Button>}
          {active && <Button variant="ghost" size="icon" title="Edit or reassign" onClick={() => setDialog('edit')}><Pencil className="w-3.5 h-3.5" /></Button>}
          {item.kind === 'task' && item.status === 'completed' && <Button variant="ghost" size="sm" onClick={() => reopen.mutate()}><RotateCcw className="w-3.5 h-3.5 mr-1" /> Reopen</Button>}
        </div>
      </div>
      <DonorActionDialog
        open={!!dialog}
        onOpenChange={(open) => { if (!open) setDialog(null); }}
        mode={dialog}
        item={item}
        onSubmit={(form) => { if (dialog) submitDialog(dialog, form); }}
      />
    </div>
  );
}