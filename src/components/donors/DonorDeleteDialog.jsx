import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { donorName } from '@/lib/donorConstants';

export default function DonorDeleteDialog({ open, onOpenChange, donor, giftCount = 0 }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    if (!donor) return;
    setBusy(true);
    setError('');
    try {
      if (giftCount > 0) await base44.entities.Donation.deleteMany({ donor_id: donor.id });
      await base44.entities.Donor.delete(donor.id);
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donations'] });
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || 'Could not delete this donor.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete donor</AlertDialogTitle>
          <AlertDialogDescription>
            Delete {donorName(donor) || 'this donor'} from the donor database?
            {giftCount > 0 ? ` Their ${giftCount} recorded gift${giftCount === 1 ? '' : 's'} will also be deleted.` : ''} This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={remove} disabled={busy}>
            {busy ? 'Deleting…' : 'Delete donor'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}