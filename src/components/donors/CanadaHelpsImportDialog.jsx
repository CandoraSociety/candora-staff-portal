import React, { useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2, Upload, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import { formatMoneyExact } from '@/lib/donorConstants';

// Upload a CanadaHelps donation report (the CSV downloaded from the CanadaHelps
// dashboard). Only gifts that are not already in the gift history are added;
// supporters not yet on file get a new donor profile flagged for review, and
// every affected donor's all-time total is recalculated.
export default function CanadaHelpsImportDialog({ open, onOpenChange }) {
  const qc = useQueryClient();
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const reset = () => {
    setFile(null);
    setError('');
    setResult(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleFile = (event) => {
    const picked = event.target.files?.[0] || null;
    setFile(picked);
    setError('');
    setResult(null);
  };

  const handleImport = async () => {
    if (!file) {
      setError('Choose the CanadaHelps report file first.');
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const response = await base44.functions.invoke('importCanadaHelpsDonations', { file_uri });
      const data = response?.data || response;
      if (data?.error) {
        setError(data.error);
        return;
      }
      setResult(data);
      qc.invalidateQueries({ queryKey: ['donations'] });
      qc.invalidateQueries({ queryKey: ['donors'] });
    } catch (err) {
      setError(err?.response?.data?.error || 'The report could not be imported. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const close = (next) => {
    if (!next) reset();
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Import a CanadaHelps report</DialogTitle>
          <DialogDescription>
            Upload the donation report CSV downloaded from CanadaHelps. Gifts already in the gift history are
            skipped, new gifts are added, new supporters get a donor profile flagged for review, and each
            affected donor's all-time total is recalculated.
          </DialogDescription>
        </DialogHeader>

        {!result ? (
          <div className="space-y-4">
            <label className="flex items-center gap-3 rounded-lg border border-dashed p-4 cursor-pointer hover:bg-muted/40">
              <FileSpreadsheet className="w-6 h-6 text-muted-foreground flex-shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{file ? file.name : 'Choose the report file (.csv)'}</div>
                <div className="text-xs text-muted-foreground">CanadaHelps donation report, CSV format</div>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={handleFile}
                disabled={busy}
              />
            </label>

            {error && (
              <div className="rounded-md bg-destructive/10 text-destructive text-sm px-3 py-2">{error}</div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => close(false)} disabled={busy}>Cancel</Button>
              <Button onClick={handleImport} disabled={busy || !file}>
                {busy ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Importing…</> : <><Upload className="w-4 h-4 mr-2" /> Import report</>}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border bg-muted/30 p-4 space-y-2 text-sm">
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                {result.gifts_added > 0
                  ? `${result.gifts_added} new gift${result.gifts_added === 1 ? '' : 's'} added — ${formatMoneyExact(result.total_amount)}`
                  : 'No new gifts to add'}
              </div>
              {result.gifts_added > 0 && result.date_from && (
                <div className="text-muted-foreground">Gift dates: {result.date_from} to {result.date_to}</div>
              )}
              <ul className="list-disc pl-5 text-muted-foreground space-y-1">
                {result.new_donors > 0 && (
                  <li>
                    {result.new_donors} new donor profile{result.new_donors === 1 ? '' : 's'} added, flagged for review
                    {result.new_donor_names?.length ? `: ${result.new_donor_names.join(', ')}` : ''}
                  </li>
                )}
                {result.existing_donors > 0 && (
                  <li>{result.existing_donors} existing donor{result.existing_donors === 1 ? '' : 's'} matched — totals updated</li>
                )}
                {result.duplicates_skipped > 0 && (
                  <li>{result.duplicates_skipped} gift{result.duplicates_skipped === 1 ? '' : 's'} already in the history were skipped</li>
                )}
                {result.voided_skipped > 0 && (
                  <li>{result.voided_skipped} voided gift{result.voided_skipped === 1 ? '' : 's'} skipped</li>
                )}
                {result.invalid_skipped > 0 && (
                  <li>{result.invalid_skipped} row{result.invalid_skipped === 1 ? '' : 's'} could not be read and {result.invalid_skipped === 1 ? 'was' : 'were'} skipped</li>
                )}
              </ul>
              {result.message && <div className="text-muted-foreground">{result.message}</div>}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { reset(); }}>Import another report</Button>
              <Button onClick={() => close(false)}>Done</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}