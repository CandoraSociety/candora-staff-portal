import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * Edits the funder details shared by every agreement and budget on a funder card.
 * A funder card is built from those records, so the change is written to each one —
 * that is what keeps the card, the budget list and the agreement list reading the same.
 */
export default function FunderProfileDialog({ funder, open, onOpenChange, onSaved }) {
  const [name, setName] = useState('');
  const [stream, setStream] = useState('');
  const [contract, setContract] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const singleAgreement = funder?.agreements?.length === 1 ? funder.agreements[0] : null;

  useEffect(() => {
    if (!open || !funder) return;
    setName(funder.name === 'Funder not set' ? '' : funder.name || '');
    setStream(funder.stream || '');
    setContract(singleAgreement?.contract_number || '');
    setError('');
  }, [open, funder, singleAgreement]);

  if (!funder) return null;

  const recordCount = funder.agreements.length + funder.budgets.length;

  const save = async () => {
    if (!name.trim()) {
      setError('Enter the funder’s name.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const shared = {
        funder_name: name.trim(),
        funding_stream: stream.trim(),
      };
      const agreementPatches = funder.agreements.map((agreement) => ({
        id: agreement.id,
        ...shared,
        ...(singleAgreement ? { contract_number: contract.trim() } : {}),
      }));
      const budgetPatches = funder.budgets.map((budget) => ({ id: budget.id, ...shared }));

      if (agreementPatches.length) await base44.entities.FunderAgreement.bulkUpdate(agreementPatches);
      if (budgetPatches.length) await base44.entities.Budget.bulkUpdate(budgetPatches);

      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      setError(err.message || 'Could not save the funder details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit funder</DialogTitle>
          <DialogDescription>
            These details are shared by the {recordCount} record{recordCount === 1 ? '' : 's'} on this
            card.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="funder-name">Funder name</Label>
            <Input
              id="funder-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. GOA Ministry of Child and Family Services"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="funder-stream">Funding stream</Label>
            <Input
              id="funder-stream"
              value={stream}
              onChange={(event) => setStream(event.target.value)}
              placeholder="e.g. Family Resource Network"
            />
            <p className="text-xs text-muted-foreground">
              Optional second line under the funder name — the program or stream the money is granted
              under.
            </p>
          </div>

          {singleAgreement && (
            <div className="space-y-1.5">
              <Label htmlFor="funder-contract">Contract number</Label>
              <Input
                id="funder-contract"
                value={contract}
                onChange={(event) => setContract(event.target.value)}
                placeholder="e.g. ACS293494"
              />
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save funder'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}