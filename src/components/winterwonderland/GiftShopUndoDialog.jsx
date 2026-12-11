import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2, Undo2 } from 'lucide-react';
import { giftShopChildFullName } from '@/lib/giftShopFamilies';
import { giftShopUndoSteps, undoGiftShopStage } from '@/lib/giftShopUndo';

// Stepping a child back after a mis-tap at the door: check-in, shopping or
// completed. Only the steps the child is actually past are offered.
export default function GiftShopUndoDialog({ child, onClose, onUndone }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const steps = child ? giftShopUndoSteps(child) : [];

  const run = async (stage) => {
    setBusy(stage);
    setError('');
    try {
      await undoGiftShopStage(child.id, stage);
      onUndone?.(child.id, stage);
    } catch (err) {
      setError(`Could not undo that step: ${err.message}`);
    } finally {
      setBusy('');
    }
  };

  return (
    <Dialog open={!!child} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-lg">
            <Undo2 className="h-4 w-4" /> Undo status
          </DialogTitle>
          <DialogDescription>
            {child ? giftShopChildFullName(child) : ''} — choose how far back to take them.
          </DialogDescription>
        </DialogHeader>

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        <div className="space-y-2">
          {steps.map(step => (
            <Button
              key={step.stage}
              variant="outline"
              className="h-auto w-full items-start justify-start gap-2 py-2.5 text-left"
              onClick={() => run(step.stage)}
              disabled={!!busy}
            >
              {busy === step.stage
                ? <Loader2 className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 animate-spin" />
                : <Undo2 className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />}
              <span className="whitespace-normal">
                <span className="block text-sm font-semibold">{step.label}</span>
                <span className="block text-xs font-normal text-muted-foreground">{step.detail}</span>
              </span>
            </Button>
          ))}
          {!steps.length && (
            <p className="text-sm text-muted-foreground">Nothing to undo — this child is not signed in.</p>
          )}
        </div>

        <Button variant="secondary" onClick={onClose} disabled={!!busy}>Cancel</Button>
      </DialogContent>
    </Dialog>
  );
}