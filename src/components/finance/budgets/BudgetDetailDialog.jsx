import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Download, FileSpreadsheet } from 'lucide-react';
import { downloadBudgetWorkbook, formatMoney } from '@/lib/budgetExcel';
import { sectionSummaries } from '@/lib/budgetMath';

export default function BudgetDetailDialog({ budget, open, onOpenChange, agreement, isCurrent = false }) {
  const [opening, setOpening] = useState(false);

  if (!budget) return null;
  const sections = sectionSummaries(budget);
  const total = (budget.lines || []).reduce((sum, line) => sum + (Number(line.amount) || 0), 0);

  const documents = [
    { uri: budget.source_file_uri, name: budget.source_file_name, fallback: 'Primary document' },
    { uri: budget.secondary_file_uri, name: budget.secondary_file_name, fallback: 'Secondary document' },
  ].filter((doc) => doc.uri);

  const openDoc = async (fileUri) => {
    if (!fileUri) return;
    setOpening(true);
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri });
      window.open(signed_url, '_blank', 'noopener');
    } finally {
      setOpening(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {budget.name}
            {isCurrent && (
              <Badge
                variant="outline"
                className="border-emerald-200 bg-emerald-50 text-[10px] uppercase tracking-wide text-emerald-700"
              >
                Current budget
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
          <span>Type: {budget.budget_type}</span>
          {budget.fiscal_year && <span>Year: {budget.fiscal_year}</span>}
          {budget.funder_name && (
            <span>
              Funder: {budget.funder_name}
              {budget.funding_stream ? ` — ${budget.funding_stream}` : ''}
            </span>
          )}
          {budget.period_start && (
            <span>
              Period: {budget.period_start} → {budget.period_end || 'open'}
            </span>
          )}
          {agreement && <span>Agreement: {agreement.name}</span>}
        </div>

        <div className="space-y-4">
          {sections.map((section) => (
            <div key={section.id} className="rounded-lg border overflow-hidden">
              <div className="flex items-center justify-between bg-muted/50 px-3 py-2">
                <span className="text-sm font-semibold text-foreground">{section.name}</span>
                <span className="text-sm font-semibold">{formatMoney(section.total)}</span>
              </div>
              <table className="w-full text-sm">
                <tbody>
                  {section.lines.map((line) => (
                    <tr key={line.id} className="border-t">
                      <td className="px-3 py-1.5">
                        {line.name}
                        {line.restricted && (
                          <span className="ml-2 text-[11px] uppercase tracking-wide text-amber-700">
                            restricted
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-xs text-muted-foreground">{line.category}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{formatMoney(line.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

          {sections.length === 0 && (
            <p className="text-sm text-muted-foreground">This budget has no line items yet.</p>
          )}
        </div>

        <div className="flex items-center justify-between border-t pt-3">
          <span className="text-sm font-semibold">Total: {formatMoney(total)}</span>
          <div className="flex flex-wrap justify-end gap-2">
            {documents.map((doc) => (
              <Button key={doc.uri} variant="outline" onClick={() => openDoc(doc.uri)} disabled={opening}>
                <FileSpreadsheet className="h-4 w-4" />
                {opening ? 'Opening…' : doc.name || doc.fallback}
              </Button>
            ))}
            <Button onClick={() => downloadBudgetWorkbook(budget)}>
              <Download className="h-4 w-4" /> Export Excel
            </Button>
          </div>
        </div>

        {budget.sharepoint_path && (
          <p className="text-xs text-muted-foreground">
            Original filed in SharePoint: {budget.sharepoint_path}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}