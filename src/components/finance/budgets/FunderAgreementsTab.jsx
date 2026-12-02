import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { FileSignature, FolderOpen, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';
import AgreementDetail from './AgreementDetail';
import AgreementUploadDialog from './AgreementUploadDialog';
import { formatMoney } from '@/lib/budgetExcel';
import { groupByFunder, openPrivateFile } from '@/lib/funderDocs';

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

  const currentIds = new Set(
    groupByFunder(rows, [])
      .map((funder) => funder.currentAgreement?.id)
      .filter(Boolean),
  );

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
                  <li key={agreement.id} className="flex items-start gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedId(agreement.id)}
                      className={cn(
                        'min-w-0 flex-1 rounded-md px-3 py-2 text-left transition-colors hover:bg-muted/60',
                        agreement.id === selectedId && 'bg-muted',
                      )}
                    >
                      <span className="flex items-center gap-1.5 text-sm font-medium">
                        <span className="truncate">{agreement.name}</span>
                        {currentIds.has(agreement.id) && (
                          <Badge
                            variant="outline"
                            className="shrink-0 border-emerald-200 bg-emerald-50 text-[10px] uppercase tracking-wide text-emerald-700"
                          >
                            Current
                          </Badge>
                        )}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {agreement.funder_name || 'Funder not set'}
                        {agreement.funding_stream ? ` · ${agreement.funding_stream}` : ''}
                        {agreement.total_value ? ` · ${formatMoney(agreement.total_value)}` : ''}
                      </span>
                      {agreement.contract_number && (
                        <span className="block text-xs text-muted-foreground">
                          Contract no. {agreement.contract_number}
                        </span>
                      )}
                      <span className="block text-xs text-muted-foreground">
                        {(agreement.reporting_deadlines || []).length} reports ·{' '}
                        {(agreement.payment_schedule || []).length} payments
                      </span>
                    </button>
                    {agreement.file_uri && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="mt-1 shrink-0"
                        title="Download the agreement document"
                        onClick={() => openPrivateFile(agreement.file_uri, agreement.file_name)}
                      >
                        <FolderOpen className="h-4 w-4" />
                      </Button>
                    )}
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