import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

// Removing an invited family asks twice, the same way deleting a registration
// does — the invitation and its link disappear for good.
export default function GiftShopDeleteInviteDialog({ invite, open, onOpenChange, onDeleted }) {
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(1);
      setDeleting(false);
    }
  }, [open, invite?.id]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await base44.entities.GiftShopInvite.delete(invite.id);
      toast({ title: 'Invitation deleted', description: 'The family is off the pre-registration list.' });
      onDeleted?.();
      onOpenChange(false);
    } catch (err) {
      toast({ title: 'Could not delete the invitation', description: err.message, variant: 'destructive' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!deleting) onOpenChange(o); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{step === 1 ? 'Delete this invitation?' : 'This cannot be undone'}</DialogTitle>
          <DialogDescription>
            {step === 1
              ? 'Check that this is the right family before continuing.'
              : 'The invitation and its link will be removed for good.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <div className="rounded-lg border p-3 space-y-1">
            <p className="font-display font-bold text-sm">{invite?.guardian_name || 'No name'}</p>
            <p className="text-xs text-muted-foreground">
              {[invite?.guardian_email, invite?.guardian_phone].filter(Boolean).join(' · ') || 'No contact details'}
            </p>
            {invite?.children_allowed ? (
              <p className="text-xs text-muted-foreground">{invite.children_allowed} children covered</p>
            ) : null}
          </div>

          {step === 1 ? (
            <p className="text-xs text-muted-foreground">
              The family is removed from the pre-registration list, and their link stops working.
            </p>
          ) : (
            <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2">
              <AlertTriangle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" />
              <p className="text-xs text-destructive">
                This permanently deletes the invitation{invite?.status === 'registered' ? ', even though the family has registered' : ''}.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={deleting}>Cancel</Button>
          {step === 1 ? (
            <Button variant="destructive" onClick={() => setStep(2)}>Continue</Button>
          ) : (
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              {deleting ? 'Deleting…' : 'Yes, delete permanently'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}