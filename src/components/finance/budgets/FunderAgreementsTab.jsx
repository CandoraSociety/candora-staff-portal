import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FileSignature, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';
import AgreementDetail from './AgreementDetail';
import AgreementUploadDialog from './AgreementUploadDialog';
import { formatMoney } from '@/lib/budgetExcel';

export default function FunderAgreementsTab() {
  const qc = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  const { data: agreements, isLoading } = useQuery({
    queryKey: ['finance-agreements'],
    queryFn: async () => {
      const res = await base44.entities.FunderAgreement.list({ sort: '-updated_date', limit: 200 });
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

  const rows = agreements || [];

  useEffect(() => {
    if (!selectedId && rows.length) setSelectedId(rows[0].id);
  }, [rows, selectedId]);

  const selected = rows.find((agreement) => agreement.id === selectedId) || null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Funder agreements</h2>
          <p className="text-sm text-muted-foreground">
            Reporting deadlines, payment schedules and important dates pulled out of each agreement.
          </p>
        </div>
        <Button onClick={() => setUploadOpen(true)}>
          <Upload className="h-4 w-4" /> Add agreement
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card>
          <CardContent className="p-2">
            {isLoading ? (
              <p className="p-4 text-sm text-muted-foreground">Loading agreements…</p>
            ) : rows.length === 0 ? (
              <div className="p-6 text-center">
                <FileSignature className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No agreements uploaded yet.</p>
              </div>
            ) : (
              <ul className="space-y-1">
                {rows.map((agreement) => (
                  <li key={agreement.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(agreement.id)}
                      className={cn(
                        'w-full rounded-md px-3 py-2 text-left transition-colors hover:bg-muted/60',
                        agreement.id === selectedId && 'bg-muted',
                      )}
                    >
                      <span className="block text-sm font-medium">{agreement.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {agreement.funder_name || 'Funder not set'}
                        {agreement.total_value ? ` · ${formatMoney(agreement.total_value)}` : ''}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {(agreement.reporting_deadlines || []).length} reports ·{' '}
                        {(agreement.payment_schedule || []).length} payments
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <AgreementDetail
          agreement={selected}
          budgets={budgets || []}
          onLinked={() => {
            qc.invalidateQueries({ queryKey: ['finance-agreements'] });
            qc.invalidateQueries({ queryKey: ['finance-budgets'] });
          }}
        />
      </div>

      <AgreementUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        budgets={budgets || []}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ['finance-agreements'] });
          qc.invalidateQueries({ queryKey: ['finance-budgets'] });
        }}
      />
    </div>
  );
}