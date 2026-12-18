import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import DonorRelationshipDialog from '@/components/donors/DonorRelationshipDialog';

const TYPE_LABELS = {
  spouse: 'Spouse', family: 'Family', friend: 'Friend', colleague: 'Colleague',
  employer: 'Employer', employee: 'Employee', board: 'Board connection',
  volunteer: 'Volunteer connection', organization: 'Organization', other: 'Other',
};

export default function DonorRelationshipsSection({ donorId }) {
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: relationships = [], isLoading } = useQuery({
    queryKey: ['donor', 'relationships', donorId],
    queryFn: () => base44.entities.DonorRelationship.filter({ donor_id: donorId }, { sort: '-created_date', limit: 100 }),
    enabled: !!donorId,
  });

  const remove = useMutation({
    mutationFn: (relationship) => base44.entities.DonorRelationship.delete(relationship.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', 'relationships', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', donorId] });
    },
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Relationships</h3>
          <p className="text-xs text-muted-foreground">Connections to people or organizations, recorded without duplicating donor records.</p>
        </div>
        <Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="w-4 h-4 mr-1.5" /> Add relationship
        </Button>
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-sm text-muted-foreground">Loading relationships…</div>
      ) : relationships.length === 0 ? (
        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No relationships recorded yet.
        </div>
      ) : (
        <div className="divide-y rounded-lg border">
          {relationships.map((rel) => (
            <div key={rel.id} className="flex flex-wrap items-start justify-between gap-3 p-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{rel.related_name}</span>
                  <Badge className="bg-secondary text-secondary-foreground">{TYPE_LABELS[rel.relationship_type] || rel.relationship_type}</Badge>
                </div>
                {rel.notes && <p className="text-sm whitespace-pre-line">{rel.notes}</p>}
              </div>
              <div className="flex gap-1">
                <button className="p-1.5 rounded hover:bg-muted" title="Edit relationship" onClick={() => { setEditing(rel); setDialogOpen(true); }}>
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  className="p-1.5 rounded hover:bg-muted text-destructive"
                  title="Delete relationship"
                  onClick={() => { if (window.confirm('Delete this relationship?')) remove.mutate(rel); }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <DonorRelationshipDialog open={dialogOpen} onOpenChange={setDialogOpen} donorId={donorId} relationship={editing} />
    </div>
  );
}