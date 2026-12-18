import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Trash2 } from 'lucide-react';
import useDonorStaff from '@/lib/useDonorStaff';

const OPERATOR_LABELS = {
  equals: 'is', not_equals: 'is not', gte: 'is at least', lte: 'is at most',
  before: 'is before', after: 'is after', between: 'is between',
  has: 'includes', does_not_have: 'does not include', unassigned: 'is unassigned',
  is_true: 'is yes', is_false: 'is no',
};

const EMPTY_CONDITION = { field: 'lifecycle_status', operator: 'equals', value: 'active', value2: '' };

export default function DonorGroupDialog({ open, onOpenChange, group, criteriaFields = [] }) {
  const qc = useQueryClient();
  const { data: staff = [] } = useDonorStaff();
  const [form, setForm] = useState({ name: '', description: '', group_type: 'dynamic', criteria: { match: 'all', conditions: [] } });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm({
      name: group?.name || '',
      description: group?.description || '',
      group_type: group?.group_type || 'dynamic',
      criteria: group?.criteria || { match: 'all', conditions: [EMPTY_CONDITION] },
    });
    setError('');
  }, [open, group]);

  const fields = criteriaFields.length ? criteriaFields : [];
  const getField = (key) => fields.find((f) => f.key === key) || fields[0] || { key: 'lifecycle_status', label: 'Lifecycle status', type: 'text', operators: ['equals'] };

  const setCondition = (index, patch) => {
    const next = form.criteria.conditions.map((c, i) => (i === index ? { ...c, ...patch } : c));
    setForm({ ...form, criteria: { ...form.criteria, conditions: next } });
  };
  const addCondition = () => {
    const first = fields[0] || EMPTY_CONDITION;
    setForm({
      ...form,
      criteria: {
        ...form.criteria,
        conditions: [...form.criteria.conditions, { field: first.key, operator: first.operators[0], value: first.options?.[0]?.value || '', value2: '' }],
      },
    });
  };
  const removeCondition = (index) => {
    setForm({ ...form, criteria: { ...form.criteria, conditions: form.criteria.conditions.filter((_, i) => i !== index) } });
  };

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        action: group?.id ? 'update' : 'create',
        group_id: group?.id,
        name: form.name.trim(),
        description: (form.description || '').trim(),
        group_type: form.group_type,
        criteria: form.criteria,
      };
      const res = await base44.functions.invoke('donorGroups', payload);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', 'groups'] });
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
      onOpenChange(false);
    },
    onError: (err) => setError(err?.response?.data?.error || err?.message || 'Could not save this group.'),
  });

  const submit = () => {
    if (!form.name.trim()) { setError('Add a group name.'); return; }
    if (form.group_type === 'dynamic' && !form.criteria.conditions.length) { setError('Add at least one membership criterion.'); return; }
    save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{group?.id ? 'Edit donor group' : 'Create donor group'}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Group name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Christmas campaign prospects" /></div>
            <div>
              <Label>Group type</Label>
              <Select value={form.group_type} onValueChange={(v) => setForm({ ...form, group_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="dynamic">Dynamic custom group</SelectItem>
                  <SelectItem value="manual">Manual group</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div><Label>Description</Label><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What this group is for and how staff should use it." /></div>

          {form.group_type === 'dynamic' ? (
            <div className="space-y-3 rounded-lg border p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">Membership criteria</div>
                  <p className="text-xs text-muted-foreground">Membership updates automatically when donor information changes.</p>
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-xs">Match</Label>
                  <Select value={form.criteria.match} onValueChange={(v) => setForm({ ...form, criteria: { ...form.criteria, match: v } })}>
                    <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">ALL criteria</SelectItem>
                      <SelectItem value="any">ANY criterion</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                {form.criteria.conditions.map((cond, index) => {
                  const field = getField(cond.field);
                  const operators = field.operators || ['equals'];
                  const showValue = !['is_true', 'is_false', 'unassigned'].includes(cond.operator);
                  return (
                    <div key={index} className="grid gap-2 rounded-md border bg-muted/20 p-2 sm:grid-cols-[1.2fr_1fr_1.2fr_auto] sm:items-end">
                      <div>
                        <Label className="text-xs">Field</Label>
                        <Select
                          value={cond.field}
                          onValueChange={(v) => {
                            const nextField = getField(v);
                            setCondition(index, { field: v, operator: nextField.operators?.[0] || 'equals', value: nextField.options?.[0]?.value || '', value2: '' });
                          }}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{fields.map((f) => <SelectItem key={f.key} value={f.key}>{f.label}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-xs">Condition</Label>
                        <Select value={cond.operator} onValueChange={(v) => setCondition(index, { operator: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{operators.map((op) => <SelectItem key={op} value={op}>{OPERATOR_LABELS[op] || op}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-xs">Value</Label>
                        {!showValue ? (
                          <div className="flex h-9 items-center rounded-md border border-dashed px-3 text-xs text-muted-foreground">No value needed</div>
                        ) : field.type === 'select' ? (
                          <Select value={cond.value} onValueChange={(v) => setCondition(index, { value: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>{(field.options || []).map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                          </Select>
                        ) : field.type === 'staff' ? (
                          <Select value={cond.value || 'unassigned'} onValueChange={(v) => setCondition(index, { value: v === 'unassigned' ? '' : v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="unassigned">Unassigned</SelectItem>
                              {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        ) : field.type === 'date' && cond.operator === 'between' ? (
                          <div className="flex gap-1">
                            <Input type="date" value={cond.value} onChange={(e) => setCondition(index, { value: e.target.value })} />
                            <Input type="date" value={cond.value2 || ''} onChange={(e) => setCondition(index, { value2: e.target.value })} />
                          </div>
                        ) : (
                          <Input
                            type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                            value={cond.value || ''}
                            onChange={(e) => setCondition(index, { value: e.target.value })}
                            placeholder={field.placeholder || ''}
                          />
                        )}
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => removeCondition(index)} title="Remove criterion"><Trash2 className="w-4 h-4" /></Button>
                    </div>
                  );
                })}
              </div>
              <Button variant="outline" size="sm" onClick={addCondition}><Plus className="w-4 h-4 mr-1.5" /> Add criterion</Button>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              Manual groups are maintained explicitly by staff. After saving, add or remove donors from the group page.
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={submit} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save group'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}