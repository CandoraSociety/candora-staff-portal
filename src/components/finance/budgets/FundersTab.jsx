import React, { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Building2 } from 'lucide-react';
import FunderDocumentsCard from './FunderDocumentsCard';
import { groupByFunder } from '@/lib/funderDocs';

export default function FundersTab() {
  const qc = useQueryClient();
  const { data: agreements, isLoading: loadingAgreements } = useQuery({
    queryKey: ['finance-agreements'],
    queryFn: async () => {
      const res = await base44.entities.FunderAgreement.list({ sort: '-updated_date', limit: 200 });
      return res?.items ?? res ?? [];
    },
  });

  const { data: budgets, isLoading: loadingBudgets } = useQuery({
    queryKey: ['finance-budgets'],
    queryFn: async () => {
      const res = await base44.entities.Budget.list({ sort: '-updated_date', limit: 200 });
      return res?.items ?? res ?? [];
    },
  });

  const funders = useMemo(
    () => groupByFunder(agreements || [], budgets || []),
    [agreements, budgets],
  );

  const documentCount = funders.reduce((sum, funder) => sum + funder.documents.length, 0);
  const isLoading = loadingAgreements || loadingBudgets;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Funders</h2>
        <p className="text-sm text-muted-foreground">
          Every agreement and budget document, grouped by funder — {funders.length} funder
          {funders.length === 1 ? '' : 's'} and {documentCount} document
          {documentCount === 1 ? '' : 's'} on file. The current agreement and budget sit at the top of
          each card, ready to open.
        </p>
      </div>

      {isLoading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Loading funders…</p>
      ) : funders.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <Building2 className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">
            No funders yet. Add an agreement or a budget with a funder name and it will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {funders.map((funder) => (
            <FunderDocumentsCard
              key={funder.key}
              funder={funder}
              onChanged={() => {
                qc.invalidateQueries({ queryKey: ['finance-agreements'] });
                qc.invalidateQueries({ queryKey: ['finance-budgets'] });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}