import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { giftShopChildFullName, giftShopSlotLabel } from '@/lib/giftShopFamilies';

// Deleting a registration card asks twice: first what will be removed, then a
// last confirmation, because the children's places go back into the time slot.
export default function GiftShopDeleteRegistrationDialog({ family, open, onOpenChange, onDeleted }) {
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [deleting, setDeleting] = useState(false);
  const children = family?.children || [];

  useEffect(() => {
    if (open) {
      setStep(1);
      setDeleting(false);
    }
  }, [open, family?.key]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      for (const child of children) {
        await base44.entities.ProgramRegistration.delete(child.id);
      }
      toast({
        title: children.length > 1 ? `${children.length} registrations deleted` : 'Registration deleted',
        description: 'The shopping place is open again.',
      });
      onDeleted?.();
      onOpenChange(false);
    } catch (err) {
      toast({ title: 'Could not delete the registration', description: err.message, variant: 'destructive' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!deleting) onOpenChange(o); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{step === 1 ? 'Delete this registration?' : 'This cannot be undone'}</DialogTitle>
          <DialogDescription>
            {step === 1
              ? 'Check that this is the right card before continuing.'
              : 'The registration will be removed for good and the place freed up.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <div className="rounded-lg border p-3 space-y-1">
            {children.map(child => (
              <p key={child.id} className="font-display font-bold text-sm">{giftShopChildFullName(child)}</p>
            ))}
            <p className="text-xs text-muted-foreground">
              {giftShopSlotLabel(family?.time_slot)}{family?.guardian_name ? ` • ${family.guardian_name}` : ''}
            </p>
          </div>

          {step === 1 ? (
            <p className="text-xs text-muted-foreground">
              {children.length > 1
                ? `All ${children.length} children on this card will be removed.`
                : 'The child will be removed from the Kids Gift Shop.'}
            </p>
          ) : (
            <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2">
              <AlertTriangle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" />
              <p className="text-xs text-destructive">
                This removes {children.length > 1 ? `all ${children.length} registrations` : 'the registration'} permanently.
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