import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FlaskConical, Plus, Trash2 } from 'lucide-react';
import ScenarioCreateDialog from './ScenarioCreateDialog';
import ScenarioWorkspace from './ScenarioWorkspace';
import { formatMoney } from '@/lib/budgetExcel';

export default function ScenarioLabTab({ seedBudgetId, onSeedConsumed }) {
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [seed, setSeed] = useState(seedBudgetId || null);

  const { data: scenarios, isLoading } = useQuery({
    queryKey: ['finance-scenarios'],
    queryFn: async () => {
      const res = await base44.entities.BudgetScenario.list({ sort: '-updated_date', limit: 200 });
      return res?.items ?? res ?? [];
    },
  });

  const { data: budgets } = useQuery({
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

  useEffect(() => {
    if (seedBudgetId) {
      setSeed(seedBudgetId);
      setCreateOpen(true);
      onSeedConsumed?.();
    }
  }, [seedBudgetId]);

  const rows = scenarios || [];
  const active = rows.find((scenario) => scenario.id === activeId);

  const refresh = () => qc.invalidateQueries({ queryKey: ['finance-scenarios'] });

  const remove = async (scenario) => {
    if (!window.confirm(`Delete the scenario "${scenario.name}"?`)) return;
    await base44.entities.BudgetScenario.delete(scenario.id);
    if (activeId === scenario.id) setActiveId(null);
    refresh();
  };

  if (active) {
    return (
      <ScenarioWorkspace
        scenario={active}
        budgets={budgets || []}
        agreements={agreements || []}
        onBack={() => setActiveId(null)}
        onChanged={refresh}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Budget scenarios</h2>
          <p className="text-sm text-muted-foreground">
            Experiment with one or more budgets, move money between lines, and see where a funder's rules
            would require an amendment.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> New scenario
        </Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading scenarios…</p>
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <FlaskConical className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              No scenarios yet. Start one from a budget to try moving money around.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((scenario) => {
            const total = (scenario.lines || []).reduce((sum, line) => sum + (Number(line.amount) || 0), 0);
            return (
              <Card key={scenario.id} className="cursor-pointer transition-shadow hover:shadow-md" onClick={() => setActiveId(scenario.id)}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-foreground">{scenario.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {(scenario.budget_names || []).join(' · ')}
                      </p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={(event) => {
                        event.stopPropagation();
                        remove(scenario);
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                  <p className="mt-3 text-sm">
                    <span className="font-semibold">{formatMoney(total)}</span>
                    <span className="text-muted-foreground">
                      {' '}· {(scenario.movements || []).length} moves
                    </span>
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ScenarioCreateDialog
        open={createOpen}
        onOpenChange={(next) => {
          setCreateOpen(next);
          if (!next) setSeed(null);
        }}
        budgets={budgets || []}
        seedBudgetId={seed}
        onCreated={(scenario) => {
          refresh();
          setActiveId(scenario.id);
        }}
      />
    </div>
  );
}