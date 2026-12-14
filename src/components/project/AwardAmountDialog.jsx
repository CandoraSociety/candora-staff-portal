import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';

export default function AwardAmountDialog({ project, open, onClose, onConfirm, saving }) {
  const [amount, setAmount] = useState('');

  useEffect(() => {
    if (!open) return;
    const starting = project?.amount_awarded ?? project?.amount_requested ?? '';
    setAmount(starting === null || starting === undefined ? '' : String(starting));
  }, [open, project]);

  const parsed = Number(amount);
  const valid = amount !== '' && !isNaN(parsed) && parsed >= 0;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Confirm awarded amount</DialogTitle>
          <DialogDescription>
            This proposal is being marked as awarded. Enter the amount the funder actually awarded so the dashboard totals stay correct.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="award-amount">Amount awarded</Label>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">$</span>
              <Input
                id="award-amount"
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                autoFocus
              />
            </div>
            {project?.amount_requested != null && (
              <p className="text-xs text-muted-foreground">
                Requested: ${Number(project.amount_requested).toLocaleString()}
                {project.amount_requested_text ? ` (${project.amount_requested_text})` : ''}
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={() => onConfirm(parsed)} disabled={!valid || saving}>
            {saving ? 'Saving…' : 'Mark as awarded'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}