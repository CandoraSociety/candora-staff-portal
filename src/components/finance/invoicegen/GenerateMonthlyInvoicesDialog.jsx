import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, CalendarClock, CheckCircle2 } from 'lucide-react';

const monthValue = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const previousMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return monthValue(d);
};

const monthLabel = (value) => {
  const [y, m] = value.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

// Generates the monthly-billed invoices for a chosen month — used when a month
// was missed, since the scheduled run only ever bills the current month.
export default function GenerateMonthlyInvoicesDialog({ open, onOpenChange, onGenerated }) {
  const [month, setMonth] = useState(previousMonth());
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleOpenChange = (next) => {
    if (next) {
      setMonth(previousMonth());
      setResult(null);
      setError('');
    }
    onOpenChange(next);
  };

  const run = async () => {
    setRunning(true);
    setError('');
    try {
      const res = await base44.functions.invoke('generateMonthlyInvoices', { month });
      const data = res.data || {};
      if (data.error) throw new Error(data.error);
      setResult(data);
      onGenerated?.();
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'The invoices could not be generated.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4" />Generate monthly invoices
          </DialogTitle>
          <DialogDescription>
            Creates a To-Be-Sent invoice for every customer on monthly billing who doesn't already have one for that month. Existing invoices are left alone.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-green-700">
              <CheckCircle2 className="w-4 h-4" />
              {result.created || 0} invoice{result.created === 1 ? '' : 's'} created for {monthLabel(result.month || month)}
            </div>
            {(result.created_invoices || []).length > 0 && (
              <ul className="text-sm space-y-1">
                {result.created_invoices.map(row => (
                  <li key={row.invoice_number} className="flex justify-between gap-3">
                    <span className="font-medium">{row.customer}</span>
                    <span className="font-mono text-xs text-muted-foreground">{row.invoice_number}</span>
                  </li>
                ))}
              </ul>
            )}
            {(result.skipped || []).length > 0 && (
              <div className="text-xs text-muted-foreground space-y-1">
                <div className="font-semibold uppercase tracking-wide">Skipped</div>
                {result.skipped.map((row, i) => (
                  <div key={`${row.customer}-${i}`}>{row.customer} — {row.reason}</div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Month to bill</Label>
              <Input type="month" value={month} onChange={e => { setMonth(e.target.value); setError(''); }} />
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>
        )}

        <DialogFooter>
          {result ? (
            <DialogClose asChild><Button>Done</Button></DialogClose>
          ) : (
            <>
              <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
              <Button className="gap-2" disabled={running || !month} onClick={run}>
                {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarClock className="w-4 h-4" />}
                Generate for {month ? monthLabel(month) : 'month'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}