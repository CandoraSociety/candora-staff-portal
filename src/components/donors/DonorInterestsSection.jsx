import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import DonorInterestDialog from '@/components/donors/DonorInterestDialog';
import { formatMoneyExact } from '@/lib/donorConstants';

const TYPE_LABELS = {
  program: 'Program', service: 'Service', community_initiative: 'Community initiative',
  campaign: 'Campaign', event: 'Event', cause: 'Cause', other: 'Other',
};

export default function DonorInterestsSection({ donorId, inferred = [] }) {
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: interests = [], isLoading } = useQuery({
    queryKey: ['donor', 'interests', donorId],
    queryFn: () => base44.entities.DonorInterest.filter({ donor_id: donorId, source: 'recorded' }, { sort: '-created_date', limit: 100 }),
    enabled: !!donorId,
  });

  const remove = useMutation({
    mutationFn: (interest) => base44.entities.DonorInterest.delete(interest.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', 'interests', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', donorId] });
    },
  });

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Recorded interests</h3>
            <p className="text-xs text-muted-foreground">Explicitly recorded areas of affinity. These do not restrict how a gift can be used.</p>
          </div>
          <Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-1.5" /> Record interest
          </Button>
        </div>

        {isLoading ? (
          <div className="py-6 text-center text-sm text-muted-foreground">Loading interests…</div>
        ) : interests.length === 0 ? (
          <div className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">
            No interests recorded yet.
          </div>
        ) : (
          <div className="divide-y rounded-lg border">
            {interests.map((interest) => (
              <div key={interest.id} className="flex flex-wrap items-start justify-between gap-3 p-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{interest.name}</span>
                    <Badge className="bg-secondary text-secondary-foreground">{TYPE_LABELS[interest.interest_type] || interest.interest_type}</Badge>
                  </div>
                  {interest.notes && <p className="text-sm whitespace-pre-line">{interest.notes}</p>}
                </div>
                <div className="flex gap-1">
                  <button className="p-1.5 rounded hover:bg-muted" title="Edit interest" onClick={() => { setEditing(interest); setDialogOpen(true); }}>
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    className="p-1.5 rounded hover:bg-muted text-destructive"
                    title="Delete interest"
                    onClick={() => { if (window.confirm('Delete this interest?')) remove.mutate(interest); }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {inferred.length > 0 && (
        <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
          <div>
            <h3 className="text-sm font-semibold">Inferred from giving activity</h3>
            <p className="text-xs text-muted-foreground">
              Calculated from recorded campaign participation. This is not an explicit interest and does not restrict gift use.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {inferred.map((item) => {
              const label = item.name || item.campaign_name || 'General giving';
              const amount = Number(item.amount ?? item.total) || 0;
              return (
                <Badge key={label} className="bg-blue-100 text-blue-700">
                  {label}{amount ? ` · ${formatMoneyExact(amount)}` : ''}
                </Badge>
              );
            })}
          </div>
        </div>
      )}

      <DonorInterestDialog open={dialogOpen} onOpenChange={setDialogOpen} donorId={donorId} interest={editing} />
    </div>
  );
}