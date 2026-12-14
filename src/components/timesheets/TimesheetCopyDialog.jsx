import React, { useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer } from 'lucide-react';
import TimesheetCopyDocument from './TimesheetCopyDocument';

// Opens a copy of one submitted timesheet that can be saved as a PDF or printed.
export default function TimesheetCopyDialog({ timesheet, open, onOpenChange }) {
  useEffect(() => {
    const cleanup = () => document.body.classList.remove('timesheet-copy-printing');
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    };
  }, []);

  const save = () => {
    document.body.classList.add('timesheet-copy-printing');
    window.setTimeout(() => window.print(), 80);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-timesheet-copy-dialog
        className="max-w-4xl max-h-[92vh] overflow-y-auto p-4 sm:p-6"
      >
        <DialogHeader>
          <DialogTitle>Timesheet copy</DialogTitle>
          <DialogDescription>
            {timesheet ? `${timesheet.employee_name} · ${timesheet.pay_period_start} → ${timesheet.pay_period_end}` : ''}
          </DialogDescription>
        </DialogHeader>

        {timesheet && (
          <div className="rounded-lg border overflow-hidden">
            <TimesheetCopyDocument timesheet={timesheet} />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button onClick={save} className="gap-1.5">
            <Printer className="h-4 w-4" /> Save / Print
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}