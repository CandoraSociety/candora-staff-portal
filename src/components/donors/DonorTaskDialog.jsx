import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import useDonorStaff from '@/lib/useDonorStaff';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const EMPTY = {
  title: '', description: '', assigned_to: '', assigned_to_name: '',
  due_date: '', priority: 'medium', status: 'open', notes: '',
};

export default function DonorTaskDialog({ open, onOpenChange, donorId, donorName, task }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: staff = [] } = useDonorStaff();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm({ ...EMPTY, ...(task || {}) });
    setError('');
  }, [open, task]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        donor_id: donorId,
        donor_name: donorName || '',
        title: form.title.trim(),
        description: (form.description || '').trim(),
        assigned_to: (form.assigned_to || '').trim(),
        assigned_to_name: (form.assigned_to_name || '').trim(),
        due_date: form.due_date || '',
        priority: form.priority || 'medium',
        status: form.status || 'open',
        notes: (form.notes || '').trim(),
      };
      if (task?.id) return base44.entities.DonorTask.update(task.id, payload);
      return base44.entities.DonorTask.create({
        ...payload,
        created_by_name: user?.full_name || user?.email || '',
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', 'tasks', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', 'open-tasks', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', 'open-task-count', donorId] });
      qc.invalidateQueries({ queryKey: ['donor-tasks'] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
      qc.invalidateQueries({ queryKey: ['donor', 'overview'] });
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
      onOpenChange(false);
    },
    onError: (err) => setError(err?.message || 'Could not save this task.'),
  });

  const submit = () => {
    if (!form.title?.trim()) { setError('Add a task description.'); return; }
    save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{task ? 'Edit task' : 'Add donor task'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Task</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Call to thank for Christmas gift" />
          </div>
          <div>
            <Label>Details</Label>
            <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Assigned staff</Label>
              {staff.length > 0 ? (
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
              ) : (
                <Input value={form.assigned_to_name} onChange={(e) => setForm({ ...form, assigned_to_name: e.target.value, assigned_to: e.target.value })} placeholder="Staff name" />
              )}
            </div>
            <div>
              <Label>Due date</Label>
              <Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
            </div>
          </div>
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
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={submit} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save task'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}