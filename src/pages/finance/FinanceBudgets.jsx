import React, { useState } from 'react';
import { PiggyBank } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import BudgetsTab from '@/components/finance/budgets/BudgetsTab';
import FunderAgreementsTab from '@/components/finance/budgets/FunderAgreementsTab';
import FundersTab from '@/components/finance/budgets/FundersTab';
import ScenarioLabTab from '@/components/finance/budgets/ScenarioLabTab';
import MasterBudgetTab from '@/components/finance/budgets/MasterBudgetTab';
import CashFlowCalendarTab from '@/components/finance/budgets/CashFlowCalendarTab';
import ExternalAccountsTab from '@/components/finance/externalaccounts/ExternalAccountsTab';

export default function FinanceBudgets() {
  const [tab, setTab] = useState(
    () => new URLSearchParams(window.location.search).get('tab') || 'budgets'
  );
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
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="budgets">Budgets</TabsTrigger>
          <TabsTrigger value="master">Master budget</TabsTrigger>
          <TabsTrigger value="cashflow">Cash flow calendar</TabsTrigger>
          <TabsTrigger value="agreements">Funder agreements</TabsTrigger>
          <TabsTrigger value="external">External accounts</TabsTrigger>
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

        <TabsContent value="master" className="mt-4">
          <MasterBudgetTab />
        </TabsContent>

        <TabsContent value="cashflow" className="mt-4">
          <CashFlowCalendarTab />
        </TabsContent>

        <TabsContent value="agreements" className="mt-4">
          <FunderAgreementsTab />
        </TabsContent>

        <TabsContent value="external" className="mt-4">
          <ExternalAccountsTab />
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