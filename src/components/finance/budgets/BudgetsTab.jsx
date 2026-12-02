import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Download, FileText, FlaskConical, FolderOpen, Pencil, PiggyBank, Plus, Trash2, Upload,
} from 'lucide-react';
import { groupByFunder, openPrivateFile } from '@/lib/funderDocs';
import BudgetFormDialog from './BudgetFormDialog';
import BudgetImportDialog from './BudgetImportDialog';
import BudgetDetailDialog from './BudgetDetailDialog';
import { downloadBudgetWorkbook, formatMoney } from '@/lib/budgetExcel';

const TYPE_LABEL = {
  master: 'Master',
  contract: 'Contract',
  project: 'Project',
  event: 'Event',
  department: 'Department',
};

const TYPE_STYLE = {
  master: 'bg-blue-100 text-blue-800 border-blue-200',
  contract: 'bg-purple-100 text-purple-800 border-purple-200',
  project: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  event: 'bg-pink-100 text-pink-800 border-pink-200',
  department: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function BudgetsTab({ onExperiment }) {
  const qc = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [detail, setDetail] = useState(null);

  const { data: budgets, isLoading } = useQuery({
    queryKey: ['finance-budgets'],
    queryFn: async () => {
      const res = await base44.entities.Budget.list({ sort: '-updated_date', limit: 200 });
      return res?.items ?? res ?? [];
    },
  });

  const { data: agreements } = useQuery({
    queryKey: ['finance-agreements'],
    queryFn: async () => {
      const res = await base44.entities.FunderAgreement.list({ sort: '-updated_date', limit: 200 });
      return res?.items ?? res ?? [];
    },
  });

  const rows = budgets || [];
  const agreementById = useMemo(
    () => Object.fromEntries((agreements || []).map((agreement) => [agreement.id, agreement])),
    [agreements],
  );

  const currentBudgetIds = useMemo(() => {
    const funders = groupByFunder(agreements || [], rows);
    return new Set(funders.map((funder) => funder.currentBudget?.id).filter(Boolean));
  }, [agreements, rows]);

  const refresh = () => qc.invalidateQueries({ queryKey: ['finance-budgets'] });

  const remove = async (budget) => {
    if (!window.confirm(`Delete the budget "${budget.name}"? This cannot be undone.`)) return;
    await base44.entities.Budget.delete(budget.id);
    refresh();
  };

  const total = rows.reduce((sum, budget) => sum + (Number(budget.total_amount) || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Budgets</h2>
          <p className="text-sm text-muted-foreground">
            Master, contract, project and event budgets — {rows.length} on file, {formatMoney(total)} in total.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4" /> Import Excel
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New budget
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Loading budgets…</p>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center">
              <PiggyBank className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                No budgets yet. Import a workbook or build one from scratch to get started.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Budget</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="hidden md:table-cell">Funder / owner</TableHead>
                    <TableHead className="hidden sm:table-cell">Year</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="w-[230px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((budget) => (
                    <TableRow key={budget.id}>
                      <TableCell>
                        <button
                          type="button"
                          className="text-left"
                          onClick={() => setDetail(budget)}
                        >
                          <span className="font-medium text-foreground hover:underline">{budget.name}</span>
                          <span className="block text-xs text-muted-foreground">
                            {(budget.lines || []).length} lines ·{' '}
                            {(budget.sections || []).length} sections
                            {budget.source_kind === 'excel' ? ' · from workbook' : ''}
                          </span>
                        </button>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={TYPE_STYLE[budget.budget_type] || TYPE_STYLE.project}>
                          {TYPE_LABEL[budget.budget_type] || budget.budget_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <span>{budget.funder_name || '—'}</span>
                          {budget.funding_stream && (
                            <span className="text-xs text-foreground/70">· {budget.funding_stream}</span>
                          )}
                          {currentBudgetIds.has(budget.id) && (
                            <Badge
                              variant="outline"
                              className="border-emerald-200 bg-emerald-50 text-[10px] uppercase tracking-wide text-emerald-700"
                            >
                              Current
                            </Badge>
                          )}
                        </div>
                        {budget.agreement_id && agreementById[budget.agreement_id] && (
                          agreementById[budget.agreement_id].file_uri ? (
                            <button
                              type="button"
                              className="mt-0.5 flex items-center gap-1 text-xs text-foreground hover:underline"
                              title="Download the agreement document"
                              onClick={() => openPrivateFile(agreementById[budget.agreement_id].file_uri, agreementById[budget.agreement_id].file_name)}
                            >
                              <FileText className="h-3 w-3" />
                              {agreementById[budget.agreement_id].name}
                            </button>
                          ) : (
                            <span className="block text-xs">{agreementById[budget.agreement_id].name}</span>
                          )
                        )}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                        {budget.fiscal_year || '—'}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatMoney(budget.total_amount)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          {budget.source_file_uri && (
                            <Button
                              size="icon"
                              variant="ghost"
                              title="Download the budget document"
                              onClick={() => openPrivateFile(budget.source_file_uri, budget.source_file_name)}
                            >
                              <FolderOpen className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Export to Excel"
                            onClick={() => downloadBudgetWorkbook(budget)}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Experiment with this budget"
                            onClick={() => onExperiment?.(budget.id)}
                          >
                            <FlaskConical className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Edit budget"
                            onClick={() => {
                              setEditing(budget);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Delete budget"
                            onClick={() => remove(budget)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <BudgetFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        budget={editing}
        agreements={agreements || []}
        onSaved={() => {
          refresh();
          qc.invalidateQueries({ queryKey: ['finance-agreements'] });
        }}
      />

      <BudgetImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        agreements={agreements || []}
        onSaved={() => {
          refresh();
          qc.invalidateQueries({ queryKey: ['finance-agreements'] });
        }}
      />

      <BudgetDetailDialog
        budget={detail}
        open={!!detail}
        onOpenChange={(next) => !next && setDetail(null)}
        agreement={detail?.agreement_id ? agreementById[detail.agreement_id] : null}
        isCurrent={!!detail && currentBudgetIds.has(detail.id)}
      />
    </div>
  );
}