import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import moment from 'moment';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import DonorNoteDialog from '@/components/donors/DonorNoteDialog';

const TYPE_LABELS = {
  conversation: 'Conversation', meeting: 'Meeting', correspondence: 'Correspondence',
  visit: 'Visit', general: 'General note',
};

export default function DonorNotesSection({ donorId }) {
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['donor', 'notes', donorId],
    queryFn: () => base44.entities.DonorNote.filter({ donor_id: donorId }, { sort: '-created_date', limit: 100 }),
    enabled: !!donorId,
  });

  const remove = useMutation({
    mutationFn: (note) => base44.entities.DonorNote.delete(note.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', 'notes', donorId] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donorId] });
    },
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Relationship notes</h3>
          <p className="text-xs text-muted-foreground">Conversations, meetings, correspondence and other relationship activity. Confidential to Donor Management staff.</p>
        </div>
        <Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="w-4 h-4 mr-1.5" /> Add note
        </Button>
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-sm text-muted-foreground">Loading notes…</div>
      ) : notes.length === 0 ? (
        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No relationship notes recorded yet.
        </div>
      ) : (
        <div className="space-y-3">
          {notes.map((note) => (
            <div key={note.id} className="rounded-lg border p-3 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-secondary text-secondary-foreground">{TYPE_LABELS[note.note_type] || note.note_type}</Badge>
                  {note.subject && <span className="font-medium">{note.subject}</span>}
                  <span className="text-xs text-muted-foreground">
                    {note.occurred_at ? moment(note.occurred_at).format('MMM D, YYYY') : moment(note.created_date).format('MMM D, YYYY')}
                  </span>
                </div>
                <div className="flex gap-1">
                  <button className="p-1.5 rounded hover:bg-muted" title="Edit note" onClick={() => { setEditing(note); setDialogOpen(true); }}>
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    className="p-1.5 rounded hover:bg-muted text-destructive"
                    title="Delete note"
                    onClick={() => { if (window.confirm('Delete this note?')) remove.mutate(note); }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-sm whitespace-pre-line">{note.body}</p>
              <div className="text-[11px] text-muted-foreground">
                {note.author_name ? `Recorded by ${note.author_name}` : 'Recorded'}
                {note.updated_date && note.updated_date !== note.created_date ? ` · Updated ${moment(note.updated_date).format('MMM D, YYYY HH:mm')}${note.updated_by_name ? ` by ${note.updated_by_name}` : ''}` : ''}
              </div>
            </div>
          ))}
        </div>
      )}

      <DonorNoteDialog open={dialogOpen} onOpenChange={setDialogOpen} donorId={donorId} note={editing} />
    </div>
  );
}