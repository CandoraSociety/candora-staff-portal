import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Check, Copy, Download } from 'lucide-react';
import { downloadSurveyQr, surveyQrUrl } from '@/lib/communitySurveyQr';

function copyText(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const field = document.createElement('textarea');
  field.value = text;
  document.body.appendChild(field);
  field.select();
  document.execCommand('copy');
  document.body.removeChild(field);
  return Promise.resolve();
}

// Always hand out the published address, even when this page is open in a
// preview or local session.
function publicOrigin() {
  const liveOrigin = 'https://candora360.ca';
  const browserOrigin = typeof window !== 'undefined' ? window.location.origin : liveOrigin;
  return /^https:\/\/(www\.)?candora360\.ca$/.test(browserOrigin) ? browserOrigin : liveOrigin;
}

export default function CommunitySurveyQrDialog({ survey, open, onOpenChange }) {
  const [copied, setCopied] = useState(false);
  if (!survey) return null;

  const link = `${publicOrigin()}/community-survey/${survey.slug}`;

  const copy = async () => {
    await copyText(link);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">{survey.name}</DialogTitle>
          <DialogDescription>
            Print this code on posters, table cards or handouts. It opens this survey's public page.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4">
          <img
            src={surveyQrUrl(link, 600)}
            alt={`QR code for ${survey.name}`}
            className="h-56 w-56 rounded-xl border bg-white p-3"
          />
          <Input readOnly value={link} className="font-mono text-xs" aria-label="Public survey link" />
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={copy} className="flex-1 gap-1.5">
              {copied ? <><Check className="h-4 w-4" /> Copied</> : <><Copy className="h-4 w-4" /> Copy link</>}
            </Button>
            <Button
              onClick={() => downloadSurveyQr(link, `${survey.slug}-qr.png`)}
              className="flex-1 gap-1.5"
            >
              <Download className="h-4 w-4" /> Download PNG
            </Button>
          </div>
          <p className="text-center text-[11px] text-muted-foreground">
            The downloaded image is 1000 × 1000 pixels, suitable for print.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}