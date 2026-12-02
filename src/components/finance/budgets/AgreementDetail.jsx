import React, { useEffect, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { base44 } from '@/api/base44Client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { CalendarDays, FileText, List } from 'lucide-react';
import AgreementCalendar from './AgreementCalendar';
import { formatMoney } from '@/lib/budgetExcel';
import { setAgreementBudget } from '@/lib/budgetLinks';

const TYPE_LABEL = {
  contract: 'Contract',
  grant: 'Grant',
  lease: 'Lease',
  service_agreement: 'Service agreement',
  other: 'Other',
};

const dateLabel = (value) => {
  if (!value) return 'No date';
  try {
    return format(parseISO(String(value).slice(0, 10)), 'MMM d, yyyy');
  } catch {
    return value;
  }
};

export default function AgreementDetail({ agreement, budgets = [], onLinked }) {
  const [view, setView] = useState('list');
  const [opening, setOpening] = useState(false);
  const [budgetId, setBudgetId] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);

  useEffect(() => {
    setBudgetId(agreement?.budget_id || '');
  }, [agreement?.id, agreement?.budget_id]);

  const changeBudget = async (value) => {
    if (!agreement) return;
    const nextId = value === 'none' ? '' : value;
    setSavingBudget(true);
    try {
      await setAgreementBudget({
        agreementId: agreement.id,
        budgetId: nextId,
        budgetName: budgets.find((budget) => budget.id === nextId)?.name || '',
        previousBudgetId: agreement.budget_id || '',
      });
      setBudgetId(nextId);
      onLinked?.();
    } finally {
      setSavingBudget(false);
    }
  };

  const events = useMemo(() => {
    if (!agreement) return [];
    return [
      ...(agreement.reporting_deadlines || []).map((item) => ({
        id: `r-${item.id}`, type: 'reporting', title: item.title, date: item.due_date, details: item.details,
      })),
      ...(agreement.payment_schedule || []).map((item) => ({
        id: `p-${item.id}`,
        type: 'payment',
        title: `${item.label}${item.amount ? ` — ${formatMoney(item.amount)}` : ''}`,
        date: item.due_date,
        details: item.details,
      })),
      ...(agreement.other_dates || []).map((item) => ({
        id: `o-${item.id}`, type: 'other', title: item.title, date: item.date, details: item.details,
      })),
    ].sort((a, b) => String(a.date || '9999').localeCompare(String(b.date || '9999')));
  }, [agreement]);

  if (!agreement) {
    return (
      <Card>
        <CardContent className="p-10 text-center text-sm text-muted-foreground">
          Select an agreement to see its deadlines, payments and dates.
        </CardContent>
      </Card>
    );
  }

  const openFile = async () => {
    if (!agreement.file_uri) return;
    setOpening(true);
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: agreement.file_uri });
      window.open(signed_url, '_blank', 'noopener');
    } finally {
      setOpening(false);
    }
  };

  const groups = [
    { key: 'reporting', label: 'Reporting deadlines', items: agreement.reporting_deadlines || [], dateField: 'due_date', titleField: 'title' },
    { key: 'payment', label: 'Payment schedule', items: agreement.payment_schedule || [], dateField: 'due_date', titleField: 'label' },
    { key: 'other', label: 'Other dates', items: agreement.other_dates || [], dateField: 'date', titleField: 'title' },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="text-base">{agreement.name}</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {agreement.funder_name || 'Funder not set'}
              </p>
              {agreement.funding_stream && (
                <p className="text-sm font-medium text-foreground">{agreement.funding_stream}</p>
              )}
              <p className="text-xs text-muted-foreground">
                {TYPE_LABEL[agreement.agreement_type] || agreement.agreement_type}
                {agreement.total_value ? ` · ${formatMoney(agreement.total_value)}` : ''}
              </p>
            </div>
            <div className="flex gap-2">
              {agreement.file_uri && (
                <Button variant="outline" size="sm" onClick={openFile} disabled={opening}>
                  <FileText className="h-4 w-4" /> {opening ? 'Opening…' : 'Open document'}
                </Button>
              )}
              <Button
                size="sm"
                variant={view === 'list' ? 'default' : 'outline'}
                onClick={() => setView('list')}
              >
                <List className="h-4 w-4" /> List
              </Button>
              <Button
                size="sm"
                variant={view === 'calendar' ? 'default' : 'outline'}
                onClick={() => setView('calendar')}
              >
                <CalendarDays className="h-4 w-4" /> Calendar
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
            {agreement.contract_number && (
              <span>
                Contract no.{' '}
                <span className="font-medium text-foreground">{agreement.contract_number}</span>
              </span>
            )}
            {agreement.effective_date && <span>From {dateLabel(agreement.effective_date)}</span>}
            {agreement.end_date && <span>To {dateLabel(agreement.end_date)}</span>}
            {agreement.sharepoint_path && <span>Filed in {agreement.sharepoint_path}</span>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Linked budget
            </span>
            <Select value={budgetId || 'none'} onValueChange={changeBudget} disabled={savingBudget}>
              <SelectTrigger className="h-8 w-64">
                <SelectValue placeholder="Not linked" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not linked</SelectItem>
                {budgets.map((budget) => (
                  <SelectItem key={budget.id} value={budget.id}>{budget.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {savingBudget && <span className="text-xs text-muted-foreground">Saving…</span>}
          </div>
          {agreement.restricted_summary && (
            <p className="mt-3 rounded-md bg-muted/50 p-3 text-sm">{agreement.restricted_summary}</p>
          )}
        </CardContent>
      </Card>

      {view === 'calendar' ? (
        <Card>
          <CardContent className="pt-4">
            <AgreementCalendar events={events} />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {groups.map((group) => (
            <Card key={group.key}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{group.label}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {group.items.length === 0 && (
                  <p className="text-sm text-muted-foreground">None found in the agreement.</p>
                )}
                {group.items.map((item) => (
                  <div key={item.id} className="rounded-md border p-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium">{item[group.titleField]}</p>
                      {item.status && (
                        <Badge variant="outline" className={item.status === 'received' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>
                          {item.status}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">{dateLabel(item[group.dateField])}</p>
                    {item.amount ? (
                      <p className="text-xs font-medium">{formatMoney(item.amount)}</p>
                    ) : null}
                    {item.details && <p className="mt-1 text-xs text-muted-foreground">{item.details}</p>}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {(agreement.movement_rules || []).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Rules on moving money</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {agreement.movement_rules.map((rule) => (
              <div key={rule.id} className="rounded-md border p-2 text-sm">
                <p className="font-medium">
                  {rule.section_name || 'Whole budget'}: up to {rule.max_percent}% of the{' '}
                  {rule.basis === 'total' ? 'total agreement' : 'section'} may move without an amendment
                </p>
                {rule.note && <p className="mt-1 text-xs text-muted-foreground">{rule.note}</p>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}