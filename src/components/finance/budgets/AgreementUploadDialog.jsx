import React, { useState } from 'react';
import { format } from 'date-fns';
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
import { FileText, Trash2 } from 'lucide-react';
import { formatMoney, newId } from '@/lib/budgetExcel';
import { linkBudgetToAgreement } from '@/lib/budgetLinks';
import { findFundingConflicts, applyConflictChoices } from '@/lib/funderConflicts';
import FunderConflictPrompt from './FunderConflictPrompt';

const EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    funder_name: { type: 'string', description: 'The funder or counterparty the agreement is with' },
    funding_stream: {
      type: 'string',
      description: 'The program or funding stream the money is granted under, when the agreement names one, e.g. FRN or Family Resource Network. Leave empty if the agreement does not say.',
    },
    contract_number: {
      type: 'string',
      description: 'The funder reference or contract number printed on the agreement, if there is one',
    },
    agreement_name: {
      type: 'string',
      description: 'A short label for this agreement, e.g. PHAC Contribution Agreement 2026-2027',
    },
    agreement_type: {
      type: 'string',
      description: 'Exactly one of: contract, grant, lease, service_agreement, other',
    },
    effective_date: { type: 'string', description: 'Start date of the agreement, in YYYY-MM-DD format' },
    end_date: { type: 'string', description: 'End date of the agreement, in YYYY-MM-DD format' },
    total_value: { type: 'number', description: 'Total value of the agreement in dollars, if stated' },
    restricted_summary: {
      type: 'string',
      description: 'Plain-language summary of how money may and may not be moved between budget lines and sections, and what requires a written amendment',
    },
    reporting_deadlines: {
      type: 'array',
      description: 'EVERY report or submission the funder requires, including interim, annual and final reports',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'What the report is called' },
          due_date: { type: 'string', description: 'The due date in YYYY-MM-DD format' },
          details: {
            type: 'string',
            description: 'What the report must contain, who it is sent to and how it is submitted',
          },
        },
        required: ['title', 'due_date'],
      },
    },
    payment_schedule: {
      type: 'array',
      description: 'EVERY payment the agreement provides for, in date order',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'e.g. First instalment, Monthly payment' },
          due_date: { type: 'string', description: 'Date the payment is expected, in YYYY-MM-DD format' },
          amount: { type: 'number', description: 'Amount in dollars' },
          details: {
            type: 'string',
            description: 'What has to happen before the payment is released, and how it is made',
          },
        },
        required: ['label', 'due_date'],
      },
    },
    other_dates: {
      type: 'array',
      description: 'Any other date the agreement makes important — renewal or notice deadlines, audit, site visit, reporting period end',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          date: { type: 'string', description: 'The date in YYYY-MM-DD format' },
          details: { type: 'string' },
        },
        required: ['title', 'date'],
      },
    },
    movement_rules: {
      type: 'array',
      description: 'The rules about moving money between budget lines or sections without an amendment, including any maximum percentages',
      items: {
        type: 'object',
        properties: {
          section_name: {
            type: 'string',
            description: 'The budget section the rule applies to, or empty for the whole budget',
          },
          max_percent: {
            type: 'number',
            description: 'The maximum percentage that may be moved before an amendment is required',
          },
          basis: { type: 'string', description: 'Exactly one of: section, total' },
          note: { type: 'string', description: 'The wording of the restriction and what happens if exceeded' },
        },
        required: ['max_percent'],
      },
    },
  },
};

const TYPE_OPTIONS = [
  { value: 'contract', label: 'Contract' },
  { value: 'grant', label: 'Grant' },
  { value: 'lease', label: 'Lease' },
  { value: 'service_agreement', label: 'Service agreement' },
  { value: 'other', label: 'Other' },
];

const toIsoDate = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (iso) return iso[0];
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? '' : format(parsed, 'yyyy-MM-dd');
};

const withIds = (items = []) => items.map((item) => ({ ...item, id: item.id || newId() }));

export default function AgreementUploadDialog({ open, onOpenChange, budgets = [], onSaved }) {
  const [file, setFile] = useState(null);
  const [fileUri, setFileUri] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fields, setFields] = useState({
    name: '', funder_name: '', funding_stream: '', contract_number: '', agreement_type: 'contract',
    effective_date: '', end_date: '', total_value: '', budget_id: '', restricted_summary: '',
  });
  const [parsed, setParsed] = useState({
    reporting_deadlines: [], payment_schedule: [], other_dates: [], movement_rules: [],
  });
  const [conflictRows, setConflictRows] = useState(null);

  const reset = () => {
    setFile(null); setFileUri(''); setExtracting(false); setSaving(false); setError(''); setNotice('');
    setConflictRows(null);
    setFields({
      name: '', funder_name: '', funding_stream: '', contract_number: '', agreement_type: 'contract',
      effective_date: '', end_date: '', total_value: '', budget_id: '', restricted_summary: '',
    });
    setParsed({ reporting_deadlines: [], payment_schedule: [], other_dates: [], movement_rules: [] });
  };

  const handleFile = async (selected) => {
    if (!selected) return;
    setFile(selected);
    setExtracting(true);
    setError('');
    setNotice('');
    try {
      const uploaded = await base44.integrations.Core.UploadPrivateFile({ file: selected });
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: uploaded.file_uri });
      const result = await base44.integrations.Core.ExtractDataFromUploadedFile({
        file_url: signed_url,
        json_schema: EXTRACT_SCHEMA,
      });
      if (result?.status !== 'success' || !result.output) {
        setError(result?.details || 'The agreement could not be read. You can still fill in the details by hand.');
        setFields((prev) => ({ ...prev, name: prev.name || selected.name.replace(/\.pdf$/i, '') }));
        return;
      }
      const output = result.output;
      setFields({
        name: output.agreement_name || selected.name.replace(/\.pdf$/i, ''),
        funder_name: output.funder_name || '',
        funding_stream: output.funding_stream || '',
        contract_number: output.contract_number || '',
        agreement_type: TYPE_OPTIONS.some((option) => option.value === output.agreement_type)
          ? output.agreement_type
          : 'contract',
        effective_date: toIsoDate(output.effective_date),
        end_date: toIsoDate(output.end_date),
        total_value: output.total_value ?? '',
        budget_id: '',
        restricted_summary: output.restricted_summary || '',
      });
      setParsed({
        reporting_deadlines: withIds(output.reporting_deadlines).map((item) => ({
          ...item, due_date: toIsoDate(item.due_date),
        })),
        payment_schedule: withIds(output.payment_schedule).map((item) => ({
          ...item, due_date: toIsoDate(item.due_date), status: item.status === 'received' ? 'received' : 'scheduled',
        })),
        other_dates: withIds(output.other_dates).map((item) => ({ ...item, date: toIsoDate(item.date) })),
        movement_rules: withIds(output.movement_rules).map((rule) => ({
          ...rule,
          max_percent: Number(rule.max_percent) || 0,
          basis: rule.basis === 'total' ? 'total' : 'section',
        })),
      });
      setFileUri(uploaded.file_uri);
    } catch (err) {
      setError(err.message || 'Could not read that document.');
    } finally {
      setExtracting(false);
    }
  };

  const removeItem = (list, id) =>
    setParsed((prev) => ({ ...prev, [list]: prev[list].filter((item) => item.id !== id) }));

  const save = async () => {
    if (!fields.name.trim()) {
      setError('Give the agreement a name.');
      return;
    }

    const linkedBudget = budgets.find((item) => item.id === fields.budget_id) || null;
    if (linkedBudget) {
      const rows = findFundingConflicts(linkedBudget, {
        funder_name: fields.funder_name,
        funding_stream: fields.funding_stream,
        agreement_type: fields.agreement_type,
        effective_date: fields.effective_date,
        end_date: fields.end_date,
        total_value: fields.total_value === '' ? undefined : Number(fields.total_value),
      });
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
    const agreementPatch = resolution.agreementPatch || {};
    const budgetPatch = resolution.budgetPatch || {};
    setSaving(true);
    setError('');
    try {
      const me = await base44.auth.me().catch(() => null);
      let sharepointPath = '';
      if (fileUri) {
        try {
          const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri });
          const saved = await base44.functions.invoke('uploadVaultFile', {
            signed_url,
            original_name: file.name,
            category: 'finance_budgets',
            subcategory: 'Funder Agreements',
          });
          sharepointPath = saved?.data?.path || '';
        } catch {
          setNotice('The document was kept in the portal, but could not be filed in SharePoint.');
        }
      }

      const budget = budgets.find((item) => item.id === fields.budget_id);
      const created = await base44.entities.FunderAgreement.create({
        name: fields.name.trim(),
        funder_name: agreementPatch.funder_name ?? fields.funder_name,
        funding_stream: agreementPatch.funding_stream ?? fields.funding_stream,
        contract_number: fields.contract_number.trim(),
        agreement_type: fields.agreement_type,
        effective_date: (agreementPatch.effective_date ?? fields.effective_date) || undefined,
        end_date: (agreementPatch.end_date ?? fields.end_date) || undefined,
        total_value:
          agreementPatch.total_value ?? (fields.total_value === '' ? undefined : Number(fields.total_value)),
        budget_id: fields.budget_id || '',
        budget_name: budget?.name || '',
        file_name: file?.name || '',
        file_uri: fileUri,
        sharepoint_path: sharepointPath,
        restricted_summary: fields.restricted_summary,
        reporting_deadlines: parsed.reporting_deadlines,
        payment_schedule: parsed.payment_schedule,
        other_dates: parsed.other_dates,
        movement_rules: parsed.movement_rules,
        parsed_at: new Date().toISOString(),
        created_by_name: me?.full_name || me?.email || '',
      });
      if (created?.id && fields.budget_id) {
        await linkBudgetToAgreement({
          budgetId: fields.budget_id,
          budgetName: budget?.name || '',
          agreementId: created.id,
        });
        if (Object.keys(budgetPatch).length) {
          await base44.entities.Budget.update(fields.budget_id, budgetPatch);
        }
      }
      onSaved?.();
      reset();
      onOpenChange(false);
    } catch (err) {
      setError(err.message || 'Could not save the agreement.');
    } finally {
      setSaving(false);
    }
  };

  const listPreview = (key, title, titleField, dateField) => (
    <div className="rounded-lg border p-2">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title} ({parsed[key].length})
      </p>
      {parsed[key].length === 0 ? (
        <p className="text-xs text-muted-foreground">None found.</p>
      ) : (
        <ul className="space-y-1">
          {parsed[key].map((item) => (
            <li key={item.id} className="flex items-start gap-2 text-xs">
              <span className="flex-1">
                <span className="font-medium">{item[titleField]}</span>
                {item[dateField] ? ` · ${item[dateField]}` : ''}
                {item.amount ? ` · ${formatMoney(item.amount)}` : ''}
              </span>
              <button type="button" onClick={() => removeItem(key, item.id)} title="Remove">
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && conflictRows) return;
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add a funder agreement</DialogTitle>
        </DialogHeader>

        <div className="rounded-lg border border-dashed p-4 text-center">
          <FileText className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Upload the agreement as a PDF. Its reporting deadlines, payment schedule, important dates
            and rules on moving money are read out of it, and the document is filed in SharePoint under
            Finance - Budgets / Funder Agreements.
          </p>
          <Input
            type="file"
            accept=".pdf"
            className="mx-auto mt-3 max-w-sm"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          {extracting && <p className="mt-2 text-sm text-muted-foreground">Reading the agreement…</p>}
          {file?.name && !extracting && <p className="mt-2 text-xs text-muted-foreground">{file.name}</p>}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {notice && <p className="text-sm text-amber-700">{notice}</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label>Agreement name</Label>
            <Input value={fields.name} onChange={(e) => setFields({ ...fields, name: e.target.value })} />
          </div>
          <div>
            <Label>Funder / counterparty</Label>
            <Input value={fields.funder_name} onChange={(e) => setFields({ ...fields, funder_name: e.target.value })} />
          </div>
          <div>
            <Label>Funding stream (optional)</Label>
            <Input
              value={fields.funding_stream}
              onChange={(e) => setFields({ ...fields, funding_stream: e.target.value })}
              placeholder="The program funded, e.g. FRN"
            />
          </div>
          <div>
            <Label>Contract number</Label>
            <Input
              value={fields.contract_number}
              onChange={(e) => setFields({ ...fields, contract_number: e.target.value })}
              placeholder="The funder's reference"
            />
          </div>
          <div>
            <Label>Type</Label>
            <Select value={fields.agreement_type} onValueChange={(value) => setFields({ ...fields, agreement_type: value })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {TYPE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Effective date</Label>
            <Input type="date" value={fields.effective_date} onChange={(e) => setFields({ ...fields, effective_date: e.target.value })} />
          </div>
          <div>
            <Label>End date</Label>
            <Input type="date" value={fields.end_date} onChange={(e) => setFields({ ...fields, end_date: e.target.value })} />
          </div>
          <div>
            <Label>Total value</Label>
            <Input
              type="number"
              step="0.01"
              value={fields.total_value}
              onChange={(e) => setFields({ ...fields, total_value: e.target.value })}
            />
          </div>
          <div>
            <Label>Linked budget</Label>
            <Select
              value={fields.budget_id || 'none'}
              onValueChange={(value) => setFields({ ...fields, budget_id: value === 'none' ? '' : value })}
            >
              <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {budgets.map((budget) => (
                  <SelectItem key={budget.id} value={budget.id}>{budget.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {listPreview('reporting_deadlines', 'Reporting deadlines', 'title', 'due_date')}
          {listPreview('payment_schedule', 'Payment schedule', 'label', 'due_date')}
          {listPreview('other_dates', 'Other dates', 'title', 'date')}
          <div className="rounded-lg border p-2">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Rules on moving money ({parsed.movement_rules.length})
            </p>
            {parsed.movement_rules.length === 0 ? (
              <p className="text-xs text-muted-foreground">None found.</p>
            ) : (
              <ul className="space-y-1">
                {parsed.movement_rules.map((rule) => (
                  <li key={rule.id} className="flex items-start gap-2 text-xs">
                    <span className="flex-1">
                      <span className="font-medium">{rule.section_name || 'Whole budget'}</span>
                      {` · up to ${rule.max_percent}% of the ${rule.basis === 'total' ? 'total' : 'section'}`}
                    </span>
                    <button type="button" onClick={() => removeItem('movement_rules', rule.id)} title="Remove">
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {fields.restricted_summary && (
          <div>
            <Label>What the agreement allows</Label>
            <p className="rounded-md bg-muted/50 p-3 text-sm">{fields.restricted_summary}</p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving || extracting}>
            {saving ? 'Saving…' : 'Save agreement'}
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