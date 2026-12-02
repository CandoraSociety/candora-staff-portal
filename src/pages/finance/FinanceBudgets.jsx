import React, { useState } from 'react';
import { PiggyBank } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import BudgetsTab from '@/components/finance/budgets/BudgetsTab';
import FunderAgreementsTab from '@/components/finance/budgets/FunderAgreementsTab';
import FundersTab from '@/components/finance/budgets/FundersTab';
import ScenarioLabTab from '@/components/finance/budgets/ScenarioLabTab';

export default function FinanceBudgets() {
  const [tab, setTab] = useState('budgets');
  const [seedBudgetId, setSeedBudgetId] = useState(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <PiggyBank className="h-6 w-6 text-primary" /> Budgets &amp; Contracts
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Master, contract, project and event budgets, the agreements behind them, and a place to try
          changes before they are made.
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="budgets">Budgets</TabsTrigger>
          <TabsTrigger value="agreements">Funder agreements</TabsTrigger>
          <TabsTrigger value="funders">Funders</TabsTrigger>
          <TabsTrigger value="scenarios">Budget scenarios</TabsTrigger>
        </TabsList>

        <TabsContent value="budgets" className="mt-4">
          <BudgetsTab
            onExperiment={(id) => {
              setSeedBudgetId(id);
              setTab('scenarios');
            }}
          />
        </TabsContent>

        <TabsContent value="agreements" className="mt-4">
          <FunderAgreementsTab />
        </TabsContent>

        <TabsContent value="funders" className="mt-4">
          <FundersTab />
        </TabsContent>

        <TabsContent value="scenarios" className="mt-4">
          <ScenarioLabTab seedBudgetId={seedBudgetId} onSeedConsumed={() => setSeedBudgetId(null)} />
        </TabsContent>
      </Tabs>
    </div>
  );
}