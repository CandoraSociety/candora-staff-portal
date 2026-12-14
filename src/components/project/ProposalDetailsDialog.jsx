import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Calendar, DollarSign } from 'lucide-react';
import { DEPARTMENTS } from '@/lib/grantDepartments';
import { PROJECT_TYPES, labelsFor } from '@/lib/grantProjectTypes';

const toDateInput = (value) => (value ? String(value).slice(0, 10) : '');

export default function ProposalDetailsDialog({ project, open, onClose, onSaved }) {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deadlineIsText, setDeadlineIsText] = useState(false);
  const [amountIsText, setAmountIsText] = useState(false);

  const { data: funders = [] } = useQuery({
    queryKey: ['fundingSources'],
    queryFn: () => base44.entities.FundingSource.list('name'),
    enabled: open,
  });

  useEffect(() => {
    if (!open || !project) return;
    setForm({
      title: project.title || '',
      project_type: project.project_type || 'grant_application',
      funding_source_id: project.funding_source_id || '',
      funding_source_name: project.funding_source_name || '',
      department: project.department || '',
      department_other: project.department_other || '',
      priority: project.priority || 'medium',
      description: project.description || '',
      amount_requested: project.amount_requested != null ? String(project.amount_requested) : '',
      amount_requested_text: project.amount_requested_text || '',
      submission_deadline: toDateInput(project.submission_deadline),
      submission_deadline_text: project.submission_deadline_text || '',
      start_date: toDateInput(project.start_date),
      tags: (project.tags || []).join(', '),
    });
    setDeadlineIsText(!!project.submission_deadline_text && !project.submission_deadline);
    setAmountIsText(!!project.amount_requested_text && project.amount_requested == null);
  }, [open, project]);

  if (!form) return null;

  const labels = labelsFor(form.project_type);
  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }));

  const handleFunderChange = (id) => {
    const funder = funders.find(f => f.id === id);
    setForm(prev => ({ ...prev, funding_source_id: id, funding_source_name: funder?.name || '' }));
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.funding_source_id) return;
    setSaving(true);
    await base44.entities.Project.update(project.id, {
      title: form.title.trim(),
      project_type: form.project_type,
      funding_source_id: form.funding_source_id,
      funding_source_name: form.funding_source_name || null,
      department: form.department || null,
      department_other: form.department === 'other' ? (form.department_other.trim() || null) : null,
      priority: form.priority,
      description: form.description || null,
      tags: form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
      amount_requested: amountIsText ? null : (form.amount_requested ? parseFloat(form.amount_requested) : null),
      amount_requested_text: amountIsText ? (form.amount_requested_text || null) : null,
      submission_deadline: deadlineIsText ? null : (form.submission_deadline || null),
      submission_deadline_text: deadlineIsText ? (form.submission_deadline_text || null) : null,
      start_date: form.start_date || null,
    });
    setSaving(false);
    onSaved();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Proposal Details</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>Proposal Title *</Label>
            <Input value={form.title} onChange={e => set('title', e.target.value)} className="mt-1" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Project Type</Label>
              <select value={form.project_type} onChange={e => set('project_type', e.target.value)} className="mt-1 w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                {PROJECT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <Label>Priority</Label>
              <select value={form.priority} onChange={e => set('priority', e.target.value)} className="mt-1 w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div>
            <Label>Funder *</Label>
            <select required value={form.funding_source_id} onChange={e => handleFunderChange(e.target.value)} className="mt-1 w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
              <option value="">— Select funder —</option>
              {funders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>

          <div>
            <Label>Department</Label>
            <select value={form.department} onChange={e => set('department', e.target.value)} className="mt-1 w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
              <option value="">— Select department —</option>
              {DEPARTMENTS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
            {form.department === 'other' && (
              <Input
                value={form.department_other}
                onChange={e => set('department_other', e.target.value)}
                placeholder="Department name"
                className="mt-2"
              />
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <Label className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />{labels.deadline}</Label>
              <button type="button" onClick={() => setDeadlineIsText(v => !v)} className="text-xs text-primary hover:underline">
                {deadlineIsText ? 'Use date picker' : 'Use text'}
              </button>
            </div>
            {deadlineIsText
              ? <Input value={form.submission_deadline_text} onChange={e => set('submission_deadline_text', e.target.value)} placeholder="e.g. Rolling, TBD" />
              : <Input type="date" value={form.submission_deadline} onChange={e => set('submission_deadline', e.target.value)} />
            }
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <Label className="flex items-center gap-1.5"><DollarSign className="h-3.5 w-3.5" />{labels.amount}</Label>
              <button type="button" onClick={() => setAmountIsText(v => !v)} className="text-xs text-primary hover:underline">
                {amountIsText ? 'Use number' : 'Use text'}
              </button>
            </div>
            {amountIsText
              ? <Input value={form.amount_requested_text} onChange={e => set('amount_requested_text', e.target.value)} placeholder="e.g. Up to $50,000" />
              : <Input type="number" value={form.amount_requested} onChange={e => set('amount_requested', e.target.value)} placeholder="0.00" />
            }
          </div>

          <div>
            <Label>{labels.openDate}</Label>
            <Input type="date" value={form.start_date} onChange={e => set('start_date', e.target.value)} className="mt-1" />
          </div>

          <div>
            <Label>Tags <span className="text-muted-foreground text-xs">(comma separated)</span></Label>
            <Input value={form.tags} onChange={e => set('tags', e.target.value)} className="mt-1" />
          </div>

          <div>
            <Label>Description / Notes</Label>
            <textarea
              value={form.description}
              onChange={e => set('description', e.target.value)}
              rows={4}
              className="mt-1 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || !form.title.trim() || !form.funding_source_id}>
            {saving ? 'Saving…' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}