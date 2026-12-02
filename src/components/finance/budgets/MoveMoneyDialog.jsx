import React, { useEffect, useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { formatMoney } from '@/lib/budgetExcel';

const optionLabel = (line) => `${line.budget_name} · ${line.section_name} · ${line.name}`;

export default function MoveMoneyDialog({ open, onOpenChange, lines = [], totals = {}, onMove }) {
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFromId('');
    setToId('');
    setAmount('');
    setNote('');
    setError('');
  }, [open]);

  const fromLine = lines.find((line) => line.id === fromId);
  const available = fromLine ? totals[fromLine.id]?.current ?? 0 : 0;

  const submit = () => {
    if (!fromLine) {
      setError('Choose the line the money comes from.');
      return;
    }
    if (!toId) {
      setError('Choose the line the money goes to.');
      return;
    }
    if (fromId === toId) {
      setError('Choose two different lines.');
      return;
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (value > available + 0.005) {
      setError(`Only ${formatMoney(available)} is available on that line.`);
      return;
    }
    const toLine = lines.find((line) => line.id === toId);
    onMove?.({
      from_line_id: fromLine.id,
      from_label: optionLabel(fromLine),
      to_line_id: toLine.id,
      to_label: optionLabel(toLine),
      amount: Math.round(value * 100) / 100,
      note: note.trim(),
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Move money between lines</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label>From</Label>
            <Select value={fromId} onValueChange={setFromId}>
              <SelectTrigger><SelectValue placeholder="Choose a line" /></SelectTrigger>
              <SelectContent className="max-h-72">
                {lines.map((line) => (
                  <SelectItem key={line.id} value={line.id}>
                    {optionLabel(line)} ({formatMoney(totals[line.id]?.current)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fromLine && (
              <p className="mt-1 text-xs text-muted-foreground">
                {formatMoney(available)} available on this line
              </p>
            )}
          </div>

          <div>
            <Label>To</Label>
            <Select value={toId} onValueChange={setToId}>
              <SelectTrigger><SelectValue placeholder="Choose a line" /></SelectTrigger>
              <SelectContent className="max-h-72">
                {lines.filter((line) => line.id !== fromId).map((line) => (
                  <SelectItem key={line.id} value={line.id}>{optionLabel(line)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Amount</Label>
            <Input
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
          </div>

          <div>
            <Label>Why (optional)</Label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Covering extra facilitator hours"
            />
          </div>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit}>Move money</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}