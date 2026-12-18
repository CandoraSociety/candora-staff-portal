import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Pencil, Trash2, Star } from 'lucide-react';
import DonorContactDialog from '@/components/donors/DonorContactDialog';

export default function DonorContactsSection({ donorId }) {
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: contacts = [], isLoading } = useQuery({
    queryKey: ['donor', 'contacts', donorId],
    queryFn: () => base44.entities.DonorContact.filter({ donor_id: donorId }, { sort: '-created_date', limit: 100 }),
    enabled: !!donorId,
  });

  const remove = useMutation({
    mutationFn: (contact) => base44.entities.DonorContact.delete(contact.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', 'contacts', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', donorId] });
    },
  });

  const sorted = [...contacts].sort((a, b) => Number(!!b.is_primary) - Number(!!a.is_primary));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Contacts & affiliations</h3>
          <p className="text-xs text-muted-foreground">People and organizations connected to this donor.</p>
        </div>
        <Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="w-4 h-4 mr-1.5" /> Add contact
        </Button>
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-sm text-muted-foreground">Loading contacts…</div>
      ) : sorted.length === 0 ? (
        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No contacts or affiliations recorded yet.
        </div>
      ) : (
        <div className="divide-y rounded-lg border">
          {sorted.map((contact) => (
            <div key={contact.id} className="flex flex-wrap items-start justify-between gap-3 p-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{contact.full_name}</span>
                  {contact.is_primary && <Badge className="bg-primary text-primary-foreground"><Star className="w-3 h-3 mr-1" /> Primary</Badge>}
                  {contact.position && <span className="text-xs text-muted-foreground">{contact.position}</span>}
                </div>
                {contact.organization && <div className="text-sm text-muted-foreground">{contact.organization}</div>}
                <div className="text-xs text-muted-foreground">
                  {[contact.email, contact.phone].filter(Boolean).join(' · ') || 'No contact details'}
                </div>
                {contact.notes && <p className="text-sm whitespace-pre-line">{contact.notes}</p>}
              </div>
              <div className="flex gap-1">
                <button className="p-1.5 rounded hover:bg-muted" title="Edit contact" onClick={() => { setEditing(contact); setDialogOpen(true); }}>
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  className="p-1.5 rounded hover:bg-muted text-destructive"
                  title="Delete contact"
                  onClick={() => { if (window.confirm('Delete this contact?')) remove.mutate(contact); }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <DonorContactDialog open={dialogOpen} onOpenChange={setDialogOpen} donorId={donorId} contact={editing} />
    </div>
  );
}