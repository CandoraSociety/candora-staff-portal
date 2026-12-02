import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, ArrowLeft, ArrowLeftRight, History, RotateCcw } from 'lucide-react';
import { formatMoney, newId } from '@/lib/budgetExcel';
import { lineTotals, movementWarnings } from '@/lib/budgetMath';
import MoveMoneyDialog from './MoveMoneyDialog';
import LineHistoryDialog from './LineHistoryDialog';

export default function ScenarioWorkspace({ scenario, budgets = [], agreements = [], onBack, onChanged }) {
  const [lines, setLines] = useState(scenario.lines || []);
  const [movements, setMovements] = useState(scenario.movements || []);
  const [moveOpen, setMoveOpen] = useState(false);
  const [historyLine, setHistoryLine] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLines(scenario.lines || []);
    setMovements(scenario.movements || []);
  }, [scenario.id]);

  const totals = useMemo(() => lineTotals(lines, movements), [lines, movements]);

  const scenarioBudgets = useMemo(
    () => budgets.filter((budget) => (scenario.budget_ids || []).includes(budget.id)),
    [budgets, scenario.budget_ids],
  );

  const warnings = useMemo(
    () => movementWarnings({ lines, movements, budgets: scenarioBudgets, agreements }),
    [lines, movements, scenarioBudgets, agreements],
  );

  const groups = useMemo(() => {
    const result = [];
    lines.forEach((line) => {
      let budgetGroup = result.find((group) => group.budget_id === line.budget_id);
      if (!budgetGroup) {
        budgetGroup = { budget_id: line.budget_id, budget_name: line.budget_name, sections: [] };
        result.push(budgetGroup);
      }
      let section = budgetGroup.sections.find((item) => item.name === line.section_name);
      if (!section) {
        section = { name: line.section_name, lines: [] };
        budgetGroup.sections.push(section);
      }
      section.lines.push(line);
    });
    return result;
  }, [lines]);

  const persist = async (nextLines, nextMovements) => {
    setSaving(true);
    try {
      await base44.entities.BudgetScenario.update(scenario.id, {
        lines: nextLines,
        movements: nextMovements,
      });
      onChanged?.();
    } finally {
      setSaving(false);
    }
  };

  const applyMove = async (move) => {
    const me = await base44.auth.me().catch(() => null);
    const movement = {
      ...move,
      id: newId(),
      created_by_name: me?.full_name || me?.email || '',
      created_date: new Date().toISOString(),
    };
    const nextMovements = [...movements, movement];
    const nextTotals = lineTotals(lines, nextMovements);
    const nextLines = lines.map((line) => ({
      ...line,
      amount: Math.round((nextTotals[line.id]?.current || 0) * 100) / 100,
    }));
    setMovements(nextMovements);
    setLines(nextLines);
    await persist(nextLines, nextMovements);
  };

  const resetMoves = async () => {
    if (!window.confirm('Remove every move in this scenario and put the lines back to their original amounts?')) {
      return;
    }
    const nextLines = lines.map((line) => ({ ...line, amount: line.base_amount }));
    setMovements([]);
    setLines(nextLines);
    await persist(nextLines, []);
  };

  const grandTotal = lines.reduce((sum, line) => sum + (totals[line.id]?.current || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2 mb-1">
            <ArrowLeft className="h-4 w-4" /> All scenarios
          </Button>
          <h2 className="text-lg font-semibold text-foreground">{scenario.name}</h2>
          <p className="text-sm text-muted-foreground">
            {(scenario.budget_names || []).join(' · ')} — {formatMoney(grandTotal)} across {lines.length} lines
            {saving ? ' · saving…' : ''}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={resetMoves} disabled={!movements.length}>
            <RotateCcw className="h-4 w-4" /> Clear moves
          </Button>
          <Button onClick={() => setMoveOpen(true)}>
            <ArrowLeftRight className="h-4 w-4" /> Move money
          </Button>
        </div>
      </div>

      {warnings.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm text-amber-900">
              <AlertTriangle className="h-4 w-4" /> Funders' rules to watch
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {warnings.map((warning, index) => (
              <p
                key={index}
                className={warning.severity === 'violation' ? 'text-sm text-rose-800' : 'text-sm text-amber-900'}
              >
                {warning.severity === 'violation' ? 'Amendment needed: ' : 'Close to the limit: '}
                {warning.message}
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      {groups.map((group) => (
        <Card key={group.budget_id}>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-sm">
              <span>{group.budget_name}</span>
              <span className="text-xs font-normal text-muted-foreground">
                {formatMoney(
                  group.sections.reduce(
                    (sum, section) =>
                      sum + section.lines.reduce((inner, line) => inner + (totals[line.id]?.current || 0), 0),
                    0,
                  ),
                )}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2 font-medium">Line item</th>
                    <th className="px-3 py-2 text-right font-medium">Original</th>
                    <th className="px-3 py-2 text-right font-medium">In</th>
                    <th className="px-3 py-2 text-right font-medium">Out</th>
                    <th className="px-3 py-2 text-right font-medium">Now</th>
                  </tr>
                </thead>
                <tbody>
                  {group.sections.map((section) => (
                    <React.Fragment key={section.name}>
                      <tr className="bg-muted/20">
                        <td colSpan={5} className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {section.name}
                        </td>
                      </tr>
                      {section.lines.map((line) => {
                        const entry = totals[line.id] || { base: 0, in: 0, out: 0, current: 0 };
                        return (
                          <tr
                            key={line.id}
                            className="cursor-pointer border-b last:border-0 hover:bg-muted/40"
                            onClick={() => setHistoryLine(line)}
                            title="See where this line's money came from"
                          >
                            <td className="px-3 py-1.5">
                              <span className="flex items-center gap-1.5">
                                {line.name}
                                {line.restricted && (
                                  <Badge variant="outline" className="border-amber-200 bg-amber-50 px-1 py-0 text-[10px] text-amber-700">
                                    restricted
                                  </Badge>
                                )}
                                {entry.in > 0 || entry.out > 0 ? (
                                  <History className="h-3.5 w-3.5 text-muted-foreground" />
                                ) : null}
                              </span>
                            </td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-muted-foreground">
                              {formatMoney(entry.base)}
                            </td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-emerald-700">
                              {entry.in ? formatMoney(entry.in) : '—'}
                            </td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-rose-700">
                              {entry.out ? formatMoney(entry.out) : '—'}
                            </td>
                            <td className="px-3 py-1.5 text-right font-semibold tabular-nums">
                              {formatMoney(entry.current)}
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ))}

      {lines.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            This scenario has no lines — the budgets behind it may have been deleted.
          </CardContent>
        </Card>
      )}

      <MoveMoneyDialog
        open={moveOpen}
        onOpenChange={setMoveOpen}
        lines={lines}
        totals={totals}
        onMove={applyMove}
      />

      <LineHistoryDialog
        open={!!historyLine}
        onOpenChange={(next) => !next && setHistoryLine(null)}
        line={historyLine}
        totals={totals}
        movements={movements}
      />
    </div>
  );
}