import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Check, Copy, Download, ExternalLink, QrCode } from 'lucide-react';
import { SURVEY_SOURCES } from '@/lib/communitySurvey';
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

// One public survey, many doors: every link and QR code below opens the same
// survey and only records which source the respondent arrived from.
export default function CommunitySurveyDistribution({ publicPath = '/community-survey' }) {
  const [copied, setCopied] = useState('');

  // Always hand out the published address, even when this page is open in a
  // preview or local session.
  const liveOrigin = 'https://candora360.ca';
  const browserOrigin = typeof window !== 'undefined' ? window.location.origin : liveOrigin;
  const origin = /^https:\/\/(www\.)?candora360\.ca$/.test(browserOrigin) ? browserOrigin : liveOrigin;
  const publicUrl = `${origin}${publicPath}`;

  const copy = async (key, link) => {
    await copyText(link);
    setCopied(key);
    window.setTimeout(() => setCopied(current => (current === key ? '' : current)), 2000);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <QrCode className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-semibold">Public survey link</h3>
          <Badge variant="secondary" className="text-[10px]">No login required</Badge>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Share this link or print the QR code. Everyone who uses it is recorded as General Public unless they came
          through a source-specific link.
        </p>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex-1 space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input value={publicUrl} readOnly className="h-9 font-mono text-xs" aria-label="Public survey link" />
              <div className="flex gap-2">
                <Button size="sm" onClick={() => copy('main', publicUrl)} className="gap-1.5">
                  {copied === 'main' ? <><Check className="h-3.5 w-3.5" /> Copied</> : <><Copy className="h-3.5 w-3.5" /> Copy link</>}
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <a href={publicUrl} target="_blank" rel="noreferrer" className="gap-1.5">
                    <ExternalLink className="h-3.5 w-3.5" /> Open
                  </a>
                </Button>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => downloadSurveyQr(publicUrl, 'candora-community-survey-qr.png')}
              className="gap-1.5"
            >
              <Download className="h-3.5 w-3.5" /> Download high-resolution QR code
            </Button>
            <p className="text-[11px] text-muted-foreground">
              The downloaded PNG is 1000 × 1000 pixels, suitable for posters, table cards and printed handouts.
            </p>
          </div>

          <div className="rounded-xl border bg-white p-3">
            <img
              src={surveyQrUrl(publicUrl, 600)}
              alt="QR code for the community consultation survey"
              className="h-36 w-36"
            />
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card">
        <div className="border-b p-4 sm:p-5">
          <h3 className="text-sm font-semibold">Source-specific links and QR codes</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Each link opens the same survey and records where the respondent came from, so feedback can be compared
            across community segments.
          </p>
        </div>

        <div className="divide-y">
          {SURVEY_SOURCES.map(source => {
            const link = `${publicUrl}?src=${source.value}`;
            const key = `source-${source.value}`;
            return (
              <div key={source.value} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{source.label}</p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">{link}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => copy(key, link)} className="gap-1.5">
                    {copied === key ? <><Check className="h-3.5 w-3.5" /> Copied</> : <><Copy className="h-3.5 w-3.5" /> Copy</>}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => downloadSurveyQr(link, `candora-survey-${source.value}.png`)}
                    className="gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" /> QR
                  </Button>
                  <img
                    src={surveyQrUrl(link, 200)}
                    alt={`QR code for the ${source.label} survey link`}
                    className="h-11 w-11 rounded border bg-white p-0.5"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}