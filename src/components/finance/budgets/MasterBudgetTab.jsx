import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Layers, Lock, PiggyBank, Unlock } from 'lucide-react';
import { formatMoney } from '@/lib/budgetExcel';
import { buildMasterBudget, budgetYears, budgetsMissingYear } from '@/lib/masterBudget';
import MasterBudgetSections from './MasterBudgetSections';
import MasterBudgetYearFix from './MasterBudgetYearFix';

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

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <Icon className="h-3.5 w-3.5" /> {label}
        </p>
        <p className="mt-1.5 text-xl font-semibold text-foreground">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

export default function MasterBudgetTab() {
  const qc = useQueryClient();
  const [year, setYear] = useState('');

  const { data: budgets, isLoading } = useQuery({
    queryKey: ['finance-budgets'],
    queryFn: async () => {
      const res = await base44.entities.Budget.list({ sort: '-updated_date', limit: 200 });
      return res?.items ?? res ?? [];
    },
  });

  const rows = budgets || [];
  const years = useMemo(() => budgetYears(rows), [rows]);
  const thisYear = String(new Date().getFullYear());
  const activeYear = year || years[0] || thisYear;
  const master = useMemo(() => buildMasterBudget(rows, activeYear), [rows, activeYear]);
  const missing = useMemo(() => budgetsMissingYear(rows), [rows]);
  const yearChoices = useMemo(
    () => [...new Set([...years, thisYear, activeYear])].sort((a, b) => b.localeCompare(a)),
    [years, thisYear, activeYear],
  );

  const refresh = () => qc.invalidateQueries({ queryKey: ['finance-budgets'] });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Master budget</h2>
          <p className="text-sm text-muted-foreground">
            Every budget for {activeYear}, added together — the organization's whole plan in one place.
            It updates on its own as budgets change.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Fiscal year</span>
          <Select value={activeYear} onValueChange={setYear}>
            <SelectTrigger className="h-9 w-[130px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearChoices.map((choice) => (
                <SelectItem key={choice} value={choice}>
                  {choice}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icon={Layers}
          label="Budgets counted"
          value={master.totals.budgetCount}
          sub={`${master.totals.lineCount} line items`}
        />
        <Stat icon={PiggyBank} label="Total budgeted" value={formatMoney(master.totals.budgeted)} />
        <Stat icon={Lock} label="Restricted" value={formatMoney(master.totals.restricted)} />
        <Stat icon={Unlock} label="Unrestricted" value={formatMoney(master.totals.unrestricted)} />
      </div>

      <MasterBudgetYearFix budgets={missing} years={yearChoices} onChanged={refresh} />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Adding the budgets together…</p>
          ) : master.totals.budgetCount === 0 ? (
            <div className="p-10 text-center">
              <PiggyBank className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                No budgets are set to {activeYear} yet. Set a budget's fiscal year to {activeYear} and it
                will be counted here.
              </p>
            </div>
          ) : (
            <MasterBudgetSections sections={master.sections} />
          )}
        </CardContent>
      </Card>

      {master.totals.budgetCount > 0 && (
        <Card>
          <CardContent className="p-0">
            <div className="border-b px-4 py-3">
              <h3 className="text-sm font-semibold text-foreground">
                Budgets in the {activeYear} master budget
              </h3>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Budget</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="hidden md:table-cell">Funder / owner</TableHead>
                    <TableHead className="hidden sm:table-cell text-right">Lines</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {master.budgets.map((budget) => (
                    <TableRow key={budget.id}>
                      <TableCell className="font-medium text-foreground">{budget.name}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={TYPE_STYLE[budget.budget_type] || TYPE_STYLE.project}
                        >
                          {TYPE_LABEL[budget.budget_type] || budget.budget_type || 'Budget'}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        {budget.funder_name || '—'}
                        {budget.funding_stream && (
                          <span className="text-xs"> · {budget.funding_stream}</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-right text-sm text-muted-foreground">
                        {budget.lineCount}
                      </TableCell>
                      <TableCell className="text-right font-semibold">{formatMoney(budget.amount)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/60 hover:bg-muted/60">
                    <TableCell colSpan={4} className="font-semibold text-foreground">
                      Master budget total
                    </TableCell>
                    <TableCell className="text-right font-semibold text-foreground">
                      {formatMoney(master.totals.budgeted)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}