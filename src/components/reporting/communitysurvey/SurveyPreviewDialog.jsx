import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Eye, Info } from 'lucide-react';
import SurveyQuestionField from '@/components/communitysurvey/SurveyQuestionField';
import SurveyContactStep from '@/components/communitysurvey/SurveyContactStep';
import {
  SURVEY_CONFIDENTIALITY,
  SURVEY_EYEBROW,
  SURVEY_INTRO,
  SURVEY_SECTIONS,
  SURVEY_TITLE,
  emptyAnswers,
} from '@/lib/communitySurvey';

// The questionnaire exactly as the public page shows it, opened from the staff
// side so a survey can be read through without filling anything in. Nothing
// typed here is validated, saved or submitted.
export default function SurveyPreviewDialog({ survey, open, onOpenChange }) {
  const [answers, setAnswers] = useState(emptyAnswers);
  const [contact, setContact] = useState({ email: '', phone: '', consent: false });

  useEffect(() => {
    if (!open) return;
    setAnswers(emptyAnswers());
    setContact({ email: '', phone: '', consent: false });
  }, [open]);

  const setAnswer = (key, value) => setAnswers(current => ({ ...current, [key]: value }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 font-display text-lg font-bold text-accent">
            <Eye className="h-4 w-4" /> Survey preview
            {survey?.status && (
              <Badge variant={survey.status === 'open' ? 'default' : 'secondary'} className="text-[10px] capitalize">
                {survey.status}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>{survey?.name || 'Survey'}</DialogDescription>
        </DialogHeader>

        <div className="flex items-start gap-2 rounded-lg bg-primary/15 px-3 py-2 text-xs leading-relaxed text-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>This is a preview. Nothing chosen or typed here is saved, and no response is created.</span>
        </div>

        <div className="rounded-xl border bg-card p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{SURVEY_EYEBROW}</p>
          <h2 className="mt-1 font-display text-2xl font-bold leading-tight text-accent">{SURVEY_TITLE}</h2>
          <div className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
            {SURVEY_INTRO.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
          </div>
          <div className="mt-4 space-y-1.5 rounded-lg bg-muted/60 p-3">
            {SURVEY_CONFIDENTIALITY.map(line => (
              <p key={line} className="text-xs leading-relaxed text-muted-foreground">{line}</p>
            ))}
          </div>
        </div>

        {SURVEY_SECTIONS.map((section, index) => (
          <div key={section.id} className="rounded-xl border bg-card p-5 sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Section {index + 1} of {SURVEY_SECTIONS.length}
            </p>
            <h3 className="mt-1 font-display text-lg font-bold text-accent">{section.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{section.description}</p>

            <div className="mt-5 space-y-7">
              {section.questions.map(question => (
                <SurveyQuestionField
                  key={question.key}
                  question={question}
                  answers={answers}
                  onChange={setAnswer}
                />
              ))}
            </div>
          </div>
        ))}

        <div className="rounded-xl border bg-card p-5 sm:p-6">
          <SurveyContactStep contact={contact} onChange={setContact} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            On the public page this is where respondents submit their answers.
          </p>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Close preview</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}