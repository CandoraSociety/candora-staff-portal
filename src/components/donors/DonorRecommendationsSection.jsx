import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { RefreshCw } from 'lucide-react';
import DonorActionItem from '@/components/donors/DonorActionItem';

export default function DonorRecommendationsSection({ donorId, compact = false }) {
  const qc = useQueryClient();
  const { data: recommendations = [], isLoading } = useQuery({
    queryKey: ['donor-recommendations', donorId],
    enabled: !!donorId,
    queryFn: async () => {
      const res = await base44.entities.DonorRecommendation.filter({ donor_id: donorId }, { sort: '-generated_at', limit: 100 });
      return Array.isArray(res) ? res : (res?.items || []);
    },
  });

  const refresh = useMutation({
    mutationFn: async () => {
      const res = await base44.functions.invoke('donorIntelligence', { action: 'generate', donor_id: donorId, source: 'manual' });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor-recommendations', donorId] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
      qc.invalidateQueries({ queryKey: ['donor', 'overview'] });
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
    },
  });

  const active = recommendations.filter((r) => ['open', 'accepted', 'deferred'].includes(r.status));
  const closed = recommendations.filter((r) => ['completed', 'dismissed'].includes(r.status));
  const showClosed = compact ? [] : closed.slice(0, 10);
  const showActive = compact ? active.slice(0, 4) : active;

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Stewardship recommendations</h3>
          <p className="text-xs text-muted-foreground">Evidence-based suggestions. Accepting one creates a task in the existing task system.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refresh.mutate()} disabled={refresh.isPending}>
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${refresh.isPending ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="py-6 text-center text-sm text-muted-foreground">Loading recommendations…</div>
      ) : active.length === 0 && showClosed.length === 0 ? (
        <div className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">No stewardship recommendations right now.</div>
      ) : (
        <div className="space-y-2">
          {showActive.map((rec) => <DonorActionItem key={rec.id} item={{
            ...rec,
            kind: 'recommendation',
            id: rec.id,
            due_date: rec.suggested_due_date,
            reason: rec.reason,
            supporting_info: rec.supporting_info,
            priority_note: rec.priority_note,
          }} />)}
          {compact && active.length > showActive.length && <p className="text-xs text-muted-foreground">+{active.length - showActive.length} more active recommendation{active.length - showActive.length === 1 ? '' : 's'}.</p>}
          {showClosed.length > 0 && (
            <div className="pt-2 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recently closed</div>
              {showClosed.map((rec) => <DonorActionItem key={rec.id} item={{
                ...rec,
                kind: 'recommendation',
                id: rec.id,
                due_date: rec.suggested_due_date,
                reason: rec.reason,
                supporting_info: rec.supporting_info,
                priority_note: rec.priority_note,
              }} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}