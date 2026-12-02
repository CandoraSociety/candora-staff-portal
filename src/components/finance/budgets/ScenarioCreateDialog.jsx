import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatMoney, newId } from '@/lib/budgetExcel';
import { cn } from '@/lib/utils';

const TYPE_LABEL = {
  master: 'Master', contract: 'Contract', project: 'Project', event: 'Event', department: 'Department',
};

export default function ScenarioCreateDialog({ open, onOpenChange, budgets = [], seedBudgetId, onCreated }) {
  const [name, setName] = useState('');
  const [selected, setSelected] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName('');
    setSelected(seedBudgetId ? [seedBudgetId] : []);
    setError('');
  }, [open, seedBudgetId]);

  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));

  const create = async () => {
    const chosen = budgets.filter((budget) => selected.includes(budget.id));
    if (!chosen.length) {
      setError('Pick at least one budget to work with.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const me = await base44.auth.me().catch(() => null);
      const lines = [];
      chosen.forEach((budget) => {
        const sections = [...(budget.sections || [])].sort(
          (a, b) => (a.display_order || 0) - (b.display_order || 0),
        );
        (budget.lines || []).forEach((line) => {
          const section = sections.find((item) => item.id === line.section_id);
          lines.push({
            id: newId(),
            budget_id: budget.id,
            budget_name: budget.name,
            section_name: section?.name || 'General',
            name: line.name,
            category: line.category || '',
            base_amount: Number(line.amount) || 0,
            amount: Number(line.amount) || 0,
            restricted: !!line.restricted,
          });
        });
      });

      const scenario = await base44.entities.BudgetScenario.create({
        name: name.trim() || `Scenario ${new Date().toLocaleDateString('en-CA')}`,
        budget_ids: chosen.map((budget) => budget.id),
        budget_names: chosen.map((budget) => budget.name),
        lines,
        movements: [],
        status: 'draft',
        created_by_name: me?.full_name || me?.email || '',
      });
      onCreated?.(scenario);
      onOpenChange(false);
    } catch (err) {
      setError(err.message || 'Could not create the scenario.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New budget scenario</DialogTitle>
        </DialogHeader>

        <div>
          <Label>Scenario name</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Winter staffing options"
          />
        </div>

        <div>
          <Label>Budgets to work with</Label>
          <div className="mt-1 max-h-64 space-y-1 overflow-y-auto rounded-md border p-1">
            {budgets.length === 0 && (
              <p className="p-3 text-sm text-muted-foreground">No budgets yet — create one first.</p>
            )}
            {budgets.map((budget) => (
              <button
                key={budget.id}
                type="button"
                onClick={() => toggle(budget.id)}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-muted/60',
                  selected.includes(budget.id) && 'bg-muted',
                )}
              >
                <input type="checkbox" checked={selected.includes(budget.id)} readOnly />
                <span className="flex-1">
                  <span className="block font-medium">{budget.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {TYPE_LABEL[budget.budget_type] || budget.budget_type} · {formatMoney(budget.total_amount)} ·{' '}
                    {(budget.lines || []).length} lines
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={create} disabled={saving}>{saving ? 'Creating…' : 'Create scenario'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}