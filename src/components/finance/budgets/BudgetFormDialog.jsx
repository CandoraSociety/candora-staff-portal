import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { FileSpreadsheet, Plus, Trash2, X } from 'lucide-react';
import { formatMoney, newId } from '@/lib/budgetExcel';
import { linkBudgetToAgreement } from '@/lib/budgetLinks';
import { findFundingConflicts, applyConflictChoices } from '@/lib/funderConflicts';
import FunderConflictPrompt from './FunderConflictPrompt';

const TYPES = [
  { value: 'master', label: 'Master budget' },
  { value: 'contract', label: 'Contract / funder budget' },
  { value: 'project', label: 'Project budget' },
  { value: 'event', label: 'Event budget' },
  { value: 'department', label: 'Department budget' },
];

const blankSection = () => ({ id: newId(), name: 'New section', display_order: 0 });
const blankLine = (sectionId) => ({
  id: newId(), section_id: sectionId, name: '', category: '', amount: 0, restricted: false,
});

export default function BudgetFormDialog({ open, onOpenChange, budget, agreements = [], onSaved }) {
  const [fields, setFields] = useState({
    name: '', budget_type: 'project', fiscal_year: String(new Date().getFullYear()),
    funder_name: '', funding_stream: '', period_start: '', period_end: '', agreement_id: '', notes: '',
  });
  const [sections, setSections] = useState([]);
  const [lines, setLines] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [primaryDoc, setPrimaryDoc] = useState({ name: '', uri: '' });
  const [secondaryDoc, setSecondaryDoc] = useState({ name: '', uri: '' });
  const [uploading, setUploading] = useState('');
  const [conflictRows, setConflictRows] = useState(null);

  useEffect(() => {
    if (!open) return;
    if (budget) {
      setFields({
        name: budget.name || '',
        budget_type: budget.budget_type || 'project',
        fiscal_year: budget.fiscal_year || '',
        funder_name: budget.funder_name || '',
        funding_stream: budget.funding_stream || '',
        period_start: budget.period_start || '',
        period_end: budget.period_end || '',
        agreement_id: budget.agreement_id || '',
        notes: budget.notes || '',
      });
      setSections(budget.sections || []);
      setLines(budget.lines || []);
      setPrimaryDoc({ name: budget.source_file_name || '', uri: budget.source_file_uri || '' });
      setSecondaryDoc({ name: budget.secondary_file_name || '', uri: budget.secondary_file_uri || '' });
    } else {
      const first = blankSection();
      setFields({
        name: '', budget_type: 'project', fiscal_year: String(new Date().getFullYear()),
        funder_name: '', funding_stream: '', period_start: '', period_end: '', agreement_id: '', notes: '',
      });
      setSections([{ ...first, name: 'Programs' }]);
      setLines([blankLine(first.id)]);
      setPrimaryDoc({ name: '', uri: '' });
      setSecondaryDoc({ name: '', uri: '' });
    }
    setError('');
    setUploading('');
    setConflictRows(null);
  }, [open, budget]);

  const setField = (key, value) => setFields((prev) => ({ ...prev, [key]: value }));

  const uploadDoc = async (which, file) => {
    if (!file) return;
    setUploading(which);
    setError('');
    try {
      const uploaded = await base44.integrations.Core.UploadPrivateFile({ file });
      const doc = { name: file.name, uri: uploaded.file_uri };
      if (which === 'primary') setPrimaryDoc(doc);
      else setSecondaryDoc(doc);
    } catch (err) {
      setError(err.message || 'Could not upload that document.');
    } finally {
      setUploading('');
    }
  };

  const updateLine = (id, key, value) =>
    setLines((prev) => prev.map((line) => (line.id === id ? { ...line, [key]: value } : line)));

  const addSection = () => setSections((prev) => [...prev, blankSection()]);

  const removeSection = (id) => {
    setSections((prev) => prev.filter((section) => section.id !== id));
    setLines((prev) => prev.filter((line) => line.section_id !== id));
  };

  const total = lines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0);

  const save = async () => {
    if (!fields.name.trim()) {
      setError('Give the budget a name.');
      return;
    }

    const linkedAgreement = agreements.find((item) => item.id === fields.agreement_id) || null;
    if (linkedAgreement) {
      const rows = findFundingConflicts(
        {
          funder_name: fields.funder_name,
          funding_stream: fields.funding_stream,
          budget_type: fields.budget_type,
          period_start: fields.period_start,
          period_end: fields.period_end,
          total_amount: total,
        },
        linkedAgreement,
      );
      if (rows.length) {
        setConflictRows(rows);
        return;
      }
    }

    await persist();
  };

  const resolveConflicts = async (choices) => {
    const rows = conflictRows || [];
    setConflictRows(null);
    await persist(choices ? applyConflictChoices(rows, choices) : {});
  };

  const persist = async (resolution = {}) => {
    const budgetPatch = resolution.budgetPatch || {};
    const agreementPatch = resolution.agreementPatch || {};
    setSaving(true);
    setError('');
    try {
      const me = await base44.auth.me().catch(() => null);
      const cleanSections = sections.map((section, index) => ({ ...section, display_order: index }));
      const payload = {
        ...fields,
        ...budgetPatch,
        name: fields.name.trim(),
        agreement_id: fields.agreement_id || '',
        sections: cleanSections,
        lines: lines
          .filter((line) => line.name.trim())
          .map((line) => ({ ...line, amount: Number(line.amount) || 0 })),
        total_amount: total,
        source_kind: budget?.source_kind || 'manual',
        source_file_name: primaryDoc.name,
        source_file_uri: primaryDoc.uri,
        secondary_file_name: secondaryDoc.name,
        secondary_file_uri: secondaryDoc.uri,
        created_by_name: budget?.created_by_name || me?.full_name || me?.email || '',
      };
      const saved = budget
        ? await base44.entities.Budget.update(budget.id, payload)
        : await base44.entities.Budget.create(payload);
      await linkBudgetToAgreement({
        budgetId: saved?.id || budget?.id,
        budgetName: payload.name,
        agreementId: payload.agreement_id,
        previousAgreementId: budget?.agreement_id || '',
      });
      if (payload.agreement_id && Object.keys(agreementPatch).length) {
        await base44.entities.FunderAgreement.update(payload.agreement_id, agreementPatch);
      }
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      setError(err.message || 'Could not save the budget.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{budget ? 'Edit budget' : 'New budget'}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label>Budget name</Label>
            <Input value={fields.name} onChange={(e) => setField('name', e.target.value)} placeholder="Master Budget 2026" />
          </div>
          <div>
            <Label>Type</Label>
            <Select value={fields.budget_type} onValueChange={(value) => setField('budget_type', value)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Fiscal year</Label>
            <Input value={fields.fiscal_year} onChange={(e) => setField('fiscal_year', e.target.value)} placeholder="2026" />
          </div>
          <div>
            <Label>Funder / owner</Label>
            <Input value={fields.funder_name} onChange={(e) => setField('funder_name', e.target.value)} placeholder="PHAC, Christcity, internal…" />
          </div>
          <div>
            <Label>Funding stream (optional)</Label>
            <Input
              value={fields.funding_stream}
              onChange={(e) => setField('funding_stream', e.target.value)}
              placeholder="The program funded, e.g. FRN"
            />
          </div>
          <div>
            <Label>Linked funder agreement</Label>
            <Select
              value={fields.agreement_id || 'none'}
              onValueChange={(value) => setField('agreement_id', value === 'none' ? '' : value)}
            >
              <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {agreements.map((agreement) => (
                  <SelectItem key={agreement.id} value={agreement.id}>{agreement.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Period start</Label>
            <Input type="date" value={fields.period_start} onChange={(e) => setField('period_start', e.target.value)} />
          </div>
          <div>
            <Label>Period end</Label>
            <Input type="date" value={fields.period_end} onChange={(e) => setField('period_end', e.target.value)} />
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Budget documents</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              {
                key: 'primary',
                label: 'Primary document',
                doc: primaryDoc,
                hint: 'Sections and lines are read from this one.',
              },
              {
                key: 'secondary',
                label: 'Secondary document (optional)',
                doc: secondaryDoc,
                hint: 'A supporting schedule or backup version — nothing is read from it.',
              },
            ].map((slot) => (
              <div key={slot.key} className="rounded-lg border p-3">
                <Label>{slot.label}</Label>
                <p className="mt-1 text-xs text-muted-foreground">{slot.hint}</p>
                {slot.doc.name && (
                  <div className="mt-2 flex items-center gap-2">
                    <FileSpreadsheet className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="truncate text-sm">{slot.doc.name}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="ml-auto shrink-0"
                      onClick={() =>
                        slot.key === 'primary'
                          ? setPrimaryDoc({ name: '', uri: '' })
                          : setSecondaryDoc({ name: '', uri: '' })
                      }
                    >
                      <X className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                )}
                <Input
                  type="file"
                  className="mt-2"
                  accept=".xlsx,.xlsm,.csv,.pdf,.doc,.docx"
                  onChange={(e) => uploadDoc(slot.key, e.target.files?.[0])}
                />
                {uploading === slot.key && (
                  <p className="mt-1 text-xs text-muted-foreground">Uploading…</p>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Sections and line items</h3>
            <Button size="sm" variant="outline" onClick={addSection}>
              <Plus className="h-4 w-4" /> Add section
            </Button>
          </div>

          {sections.map((section) => {
            const sectionLines = lines.filter((line) => line.section_id === section.id);
            const sectionTotal = sectionLines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0);
            return (
              <div key={section.id} className="rounded-lg border">
                <div className="flex items-center gap-2 bg-muted/40 px-3 py-2">
                  <Input
                    className="h-8 max-w-xs"
                    value={section.name}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((item) => (item.id === section.id ? { ...item, name: e.target.value } : item)),
                      )
                    }
                  />
                  <span className="ml-auto text-sm font-medium tabular-nums">{formatMoney(sectionTotal)}</span>
                  <Button size="icon" variant="ghost" onClick={() => removeSection(section.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
                <div className="divide-y">
                  {sectionLines.map((line) => (
                    <div key={line.id} className="grid grid-cols-12 items-center gap-2 px-3 py-1.5">
                      <Input
                        className="col-span-4 h-8"
                        placeholder="Line item"
                        value={line.name}
                        onChange={(e) => updateLine(line.id, 'name', e.target.value)}
                      />
                      <Input
                        className="col-span-3 h-8"
                        placeholder="Category"
                        value={line.category || ''}
                        onChange={(e) => updateLine(line.id, 'category', e.target.value)}
                      />
                      <Input
                        className="col-span-2 h-8 text-right"
                        type="number"
                        step="0.01"
                        value={line.amount}
                        onChange={(e) => updateLine(line.id, 'amount', e.target.value)}
                      />
                      <label className="col-span-2 flex items-center gap-1 text-xs text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={!!line.restricted}
                          onChange={(e) => updateLine(line.id, 'restricted', e.target.checked)}
                        />
                        Restricted
                      </label>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="col-span-1"
                        onClick={() => setLines((prev) => prev.filter((item) => item.id !== line.id))}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
                <div className="px-3 py-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setLines((prev) => [...prev, blankLine(section.id)])}
                  >
                    <Plus className="h-4 w-4" /> Add line
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <Label>Notes</Label>
          <Textarea rows={2} value={fields.notes} onChange={(e) => setField('notes', e.target.value)} />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <DialogFooter className="items-center gap-3">
          <span className="mr-auto text-sm font-semibold">Total: {formatMoney(total)}</span>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save budget'}</Button>
        </DialogFooter>
      </DialogContent>

      <FunderConflictPrompt
        open={!!conflictRows}
        rows={conflictRows || []}
        onOpenChange={(next) => {
          if (!next) setConflictRows(null);
        }}
        onResolve={resolveConflicts}
      />
    </Dialog>
  );
}