import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import useDonorStaff from '@/lib/useDonorStaff';

const TITLES = {
  accept: 'Accept recommendation',
  defer: 'Defer action',
  dismiss: 'Dismiss recommendation',
  edit: 'Update action',
};

export default function DonorActionDialog({ open, onOpenChange, mode, item, onSubmit }) {
  const { data: staff = [] } = useDonorStaff();
  const [form, setForm] = useState({ priority: 'medium', due_date: '', assigned_to: '', assigned_to_name: '', deferred_until: '', dismissal_reason: '', outcome_note: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm({
      priority: item?.priority || 'medium',
      due_date: item?.due_date || '',
      assigned_to: item?.assigned_to || '',
      assigned_to_name: item?.assigned_to_name || '',
      deferred_until: item?.due_date || '',
      dismissal_reason: '',
      outcome_note: item?.outcome_note || '',
    });
    setError('');
  }, [open, item, mode]);

  const submit = () => {
    if (mode === 'defer' && !form.deferred_until) { setError('Choose a date to defer this action.'); return; }
    if (mode === 'dismiss' && !form.dismissal_reason.trim()) { setError('Add a short reason for dismissing this recommendation.'); return; }
    onSubmit?.(form);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{TITLES[mode] || 'Update action'}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          {(mode === 'accept' || mode === 'edit') && (
            <>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label>Priority</Label>
                  <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>Due date</Label><Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
              </div>
              <div>
                <Label>Assigned staff</Label>
                <Select
                  value={form.assigned_to || 'unassigned'}
                  onValueChange={(v) => {
                    const picked = staff.find((s) => s.id === v);
                    setForm({ ...form, assigned_to: v === 'unassigned' ? '' : v, assigned_to_name: picked?.name || '' });
                  }}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {form.assigned_to && !staff.some((s) => s.id === form.assigned_to) && (
                      <SelectItem value={form.assigned_to}>{form.assigned_to_name || form.assigned_to}</SelectItem>
                    )}
                    {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}
          {mode === 'defer' && (
            <div><Label>Defer until</Label><Input type="date" value={form.deferred_until} onChange={(e) => setForm({ ...form, deferred_until: e.target.value })} /></div>
          )}
          {mode === 'dismiss' && (
            <div><Label>Reason for dismissal</Label><Textarea rows={3} value={form.dismissal_reason} onChange={(e) => setForm({ ...form, dismissal_reason: e.target.value })} placeholder="e.g. Donor already thanked by phone; this recommendation is no longer needed." /></div>
          )}
          {mode === 'edit' && (
            <div><Label>Outcome or note</Label><Textarea rows={3} value={form.outcome_note} onChange={(e) => setForm({ ...form, outcome_note: e.target.value })} placeholder="Record a short outcome or next step." /></div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={submit}>{mode === 'accept' ? 'Accept and create task' : mode === 'defer' ? 'Defer action' : mode === 'dismiss' ? 'Dismiss recommendation' : 'Save changes'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}