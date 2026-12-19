import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { FileText, Loader2, Download } from 'lucide-react';

function base64ToBlob(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: 'application/pdf' });
}

// Shows the tax receipt the gift produces, on screen, before it is emailed.
// The document is drawn on the server, so what staff read here is the same file
// a donor receives.
export default function PreviewReceiptButton({ gift }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState(null);

  useEffect(() => () => {
    if (file?.url) URL.revokeObjectURL(file.url);
  }, [file]);

  const openPreview = async (event) => {
    event.stopPropagation();
    setOpen(true);
    if (file) return;
    setLoading(true);
    try {
      const response = await base44.functions.invoke('previewDonationReceipt', {
        donation_id: gift.id,
      });
      const data = response.data || {};
      if (!data.base64) throw new Error(data.error || 'The receipt could not be prepared.');
      setFile({
        url: URL.createObjectURL(base64ToBlob(data.base64)),
        filename: data.filename || 'receipt.pdf',
        receiptNumber: data.receipt_number,
        issued: data.issued,
        wouldIssue: data.would_issue,
      });
    } catch (err) {
      toast({
        title: 'Could not prepare the receipt',
        description:
          err?.response?.data?.error
          || err?.message
          || 'The receipt could not be prepared.',
        variant: 'destructive',
      });
      setOpen(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="h-7 gap-1 px-2 text-xs"
        onClick={openPreview}
        title="Preview the tax receipt for this gift"
      >
        <FileText className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Preview</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-w-3xl sm:max-w-3xl"
          onClick={(event) => event.stopPropagation()}
        >
          <DialogHeader>
            <DialogTitle className="text-base">
              Tax receipt{file?.receiptNumber ? ` · ${file.receiptNumber}` : ''}
            </DialogTitle>
          </DialogHeader>

          {loading || !file ? (
            <div className="flex items-center justify-center py-20 text-sm text-muted-foreground gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Preparing the receipt…
            </div>
          ) : (
            <div className="space-y-2">
              <iframe
                src={file.url}
                title="Tax receipt preview"
                className="w-full h-[68vh] rounded-md border bg-muted"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {file.issued
                    ? `Receipt ${file.receiptNumber} has been issued and retained for this gift.`
                    : `Receipt number ${file.receiptNumber} is issued and retained when the thank-you is processed.`}
                  {file.wouldIssue === false
                    ? ' Gifts under $20 are recorded without an individual receipt.'
                    : ''}
                </p>
                <a
                  href={file.url}
                  download={file.filename}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </a>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}