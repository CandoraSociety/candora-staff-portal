import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { FileSpreadsheet, Trash2 } from 'lucide-react';
import { formatMoney, parseBudgetRows, readWorkbookRows } from '@/lib/budgetExcel';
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

export default function BudgetImportDialog({ open, onOpenChange, agreements = [], onSaved }) {
  const [file, setFile] = useState(null);
  const [secondaryFile, setSecondaryFile] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fields, setFields] = useState({
    name: '', budget_type: 'project', fiscal_year: String(new Date().getFullYear()), funder_name: '',
    funding_stream: '', agreement_id: '',
  });
  const [sections, setSections] = useState([]);
  const [lines, setLines] = useState([]);
  const [conflictRows, setConflictRows] = useState(null);

  const reset = () => {
    setFile(null);
    setSecondaryFile(null);
    setParsing(false);
    setSaving(false);
    setError('');
    setNotice('');
    setConflictRows(null);
    setFields({
      name: '', budget_type: 'project', fiscal_year: String(new Date().getFullYear()), funder_name: '',
      funding_stream: '', agreement_id: '',
    });
    setSections([]);
    setLines([]);
  };

  const handleFile = async (selected) => {
    if (!selected) return;
    setError('');
    setNotice('');
    setParsing(true);
    setFile(selected);
    try {
      const rows = await readWorkbookRows(selected);
      const parsed = parseBudgetRows(rows);
      if (!parsed.lines.length) {
        setError('No line items could be read from that sheet. Check that it has a description column and an amount column.');
        setSections([]);
        setLines([]);
      } else {
        setSections(parsed.sections);
        setLines(parsed.lines);
        setFields((prev) => ({
          ...prev,
          name: prev.name || selected.name.replace(/\.(xlsx|xlsm)$/i, ''),
        }));
      }
    } catch (err) {
      setError(err.message || 'Could not read that workbook.');
    } finally {
      setParsing(false);
    }
  };

  const updateLine = (id, key, value) =>
    setLines((prev) => prev.map((line) => (line.id === id ? { ...line, [key]: value } : line)));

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
          period_start: '',
          period_end: '',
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
      let fileUri = '';
      let sharepointPath = '';
      let sharepointNote = '';

      if (file) {
        try {
          const uploaded = await base44.integrations.Core.UploadPrivateFile({ file });
          fileUri = uploaded.file_uri;
          const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri });
          const saved = await base44.functions.invoke('uploadVaultFile', {
            signed_url,
            original_name: file.name,
            category: 'finance_budgets',
            subcategory: '',
          });
          sharepointPath = saved?.data?.path || '';
        } catch (err) {
          sharepointNote = 'The workbook was kept in the portal, but could not be filed in SharePoint.';
        }
      }

      let secondaryUri = '';
      if (secondaryFile) {
        const uploaded = await base44.integrations.Core.UploadPrivateFile({ file: secondaryFile });
        secondaryUri = uploaded.file_uri;
      }

      const created = await base44.entities.Budget.create({
        ...fields,
        ...budgetPatch,
        name: fields.name.trim(),
        agreement_id: fields.agreement_id || '',
        sections: sections.map((section, index) => ({ ...section, display_order: index })),
        lines: lines
          .filter((line) => line.name.trim())
          .map((line) => ({ ...line, amount: Number(line.amount) || 0 })),
        total_amount: total,
        source_kind: 'excel',
        source_file_name: file?.name || '',
        source_file_uri: fileUri,
        secondary_file_name: secondaryFile?.name || '',
        secondary_file_uri: secondaryUri,
        sharepoint_path: sharepointPath,
        created_by_name: me?.full_name || me?.email || '',
      });

      await linkBudgetToAgreement({
        budgetId: created?.id,
        budgetName: fields.name.trim(),
        agreementId: fields.agreement_id || '',
      });

      if (fields.agreement_id && Object.keys(agreementPatch).length) {
        await base44.entities.FunderAgreement.update(fields.agreement_id, agreementPatch);
      }

      if (sharepointNote) setNotice(sharepointNote);
      onSaved?.();
      reset();
      onOpenChange(false);
    } catch (err) {
      setError(err.message || 'Could not save the budget.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-4xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import a budget workbook</DialogTitle>
        </DialogHeader>

        <div className="rounded-lg border border-dashed p-4 text-center">
          <FileSpreadsheet className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Upload the primary budget workbook (.xlsx). The original is filed in SharePoint under
            Finance - Budgets and its sections and lines are recreated below, ready to check and edit.
          </p>
          <Input
            type="file"
            accept=".xlsx,.xlsm"
            className="mx-auto mt-3 max-w-sm"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          {parsing && <p className="mt-2 text-sm text-muted-foreground">Reading the workbook…</p>}
          {file && !parsing && <p className="mt-2 text-xs text-muted-foreground">{file.name}</p>}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {notice && <p className="text-sm text-amber-700">{notice}</p>}

        {lines.length > 0 && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Budget name</Label>
                <Input value={fields.name} onChange={(e) => setFields({ ...fields, name: e.target.value })} />
              </div>
              <div>
                <Label>Type</Label>
                <Select value={fields.budget_type} onValueChange={(value) => setFields({ ...fields, budget_type: value })}>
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
                <Input value={fields.fiscal_year} onChange={(e) => setFields({ ...fields, fiscal_year: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <Label>Funder / owner</Label>
                <Input
                  value={fields.funder_name}
                  onChange={(e) => setFields({ ...fields, funder_name: e.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Funding stream (optional)</Label>
                <Input
                  value={fields.funding_stream}
                  onChange={(e) => setFields({ ...fields, funding_stream: e.target.value })}
                  placeholder="The program funded, e.g. FRN"
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Linked funder agreement</Label>
                <Select
                  value={fields.agreement_id || 'none'}
                  onValueChange={(value) =>
                    setFields({ ...fields, agreement_id: value === 'none' ? '' : value })
                  }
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
              <div className="sm:col-span-2">
                <Label>Secondary document (optional)</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  A second budget document — a supporting schedule or backup version. Nothing is read from it.
                </p>
                <Input
                  type="file"
                  className="mt-2"
                  accept=".xlsx,.xlsm,.csv,.pdf,.doc,.docx"
                  onChange={(e) => setSecondaryFile(e.target.files?.[0] || null)}
                />
                {secondaryFile && (
                  <p className="mt-1 text-xs text-muted-foreground">{secondaryFile.name}</p>
                )}
              </div>
            </div>

            <p className="text-sm text-muted-foreground">
              {lines.length} lines in {sections.length} sections — check the names, categories and amounts before saving.
            </p>

            <div className="space-y-3">
              {sections.map((section) => {
                const sectionLines = lines.filter((line) => line.section_id === section.id);
                if (!sectionLines.length) return null;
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
                      <span className="ml-auto text-sm font-medium tabular-nums">
                        {formatMoney(sectionLines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0))}
                      </span>
                    </div>
                    <div className="divide-y">
                      {sectionLines.map((line) => (
                        <div key={line.id} className="grid grid-cols-12 items-center gap-2 px-3 py-1.5">
                          <Input
                            className="col-span-5 h-8"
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
                            className="col-span-3 h-8 text-right"
                            type="number"
                            step="0.01"
                            value={line.amount}
                            onChange={(e) => updateLine(line.id, 'amount', e.target.value)}
                          />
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
                  </div>
                );
              })}
            </div>
          </>
        )}

        <DialogFooter className="items-center gap-3">
          <span className="mr-auto text-sm font-semibold">Total: {formatMoney(total)}</span>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving || !lines.length}>
            {saving ? 'Saving…' : 'Save budget'}
          </Button>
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