import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ExternalLink, Eye, Plus, QrCode } from 'lucide-react';
import CommunitySurveyQrDialog from './CommunitySurveyQrDialog';
import SurveyCreateDialog from './SurveyCreateDialog';

// Every stored survey, each with its own public page and QR code.
export default function CommunitySurveysTab({ surveys, counts, onChanged, onPreview }) {
  const [qrSurvey, setQrSurvey] = useState(null);
  const [creating, setCreating] = useState(false);

  const setStatus = async (survey, status) => {
    await base44.entities.CommunitySurvey.update(survey.id, { status });
    onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Surveys</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Each survey has its own public page and QR code, and its responses are kept and reported separately.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreating(true)} className="gap-1.5">
          <Plus className="h-3.5 w-3.5" /> New survey
        </Button>
      </div>

      <div className="space-y-3">
        {surveys.map(survey => (
          <div key={survey.id} className="rounded-xl border bg-card p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-base font-bold text-accent">{survey.name}</p>
                  <Badge variant={survey.status === 'open' ? 'default' : 'secondary'} className="text-[10px] capitalize">
                    {survey.status}
                  </Badge>
                </div>
                <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                  /community-survey/{survey.slug}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {counts[survey.id] || 0} {(counts[survey.id] || 0) === 1 ? 'response' : 'responses'}
                  {survey.notes ? ` · ${survey.notes}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => onPreview(survey)} className="gap-1.5">
                  <Eye className="h-3.5 w-3.5" /> Preview
                </Button>
                <Button size="sm" variant="outline" asChild className="gap-1.5">
                  <a href={`/community-survey/${survey.slug}`} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" /> Open public page
                  </a>
                </Button>
                <Button size="sm" variant="outline" onClick={() => setQrSurvey(survey)} className="gap-1.5">
                  <QrCode className="h-3.5 w-3.5" /> QR code
                </Button>
                <Select value={survey.status} onValueChange={value => setStatus(survey, value)}>
                  <SelectTrigger className="h-8 w-[112px] text-xs" aria-label={`Status for ${survey.name}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        ))}

        {surveys.length === 0 && (
          <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No surveys yet. Create one to get its public page and QR code.
          </p>
        )}
      </div>

      <CommunitySurveyQrDialog
        survey={qrSurvey}
        open={Boolean(qrSurvey)}
        onOpenChange={next => { if (!next) setQrSurvey(null); }}
      />
      <SurveyCreateDialog
        open={creating}
        onOpenChange={setCreating}
        surveys={surveys}
        onCreated={onChanged}
      />
    </div>
  );
}