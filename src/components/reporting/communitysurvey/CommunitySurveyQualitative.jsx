import React, { useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Quote, Sparkles } from 'lucide-react';
import { OPEN_ENDED_QUESTIONS } from '@/lib/communitySurvey';

// The written answers, and an AI-assisted reading of them. Statistics stay
// separate: anything the model produces is clearly labelled as interpretation.
export default function CommunitySurveyQualitative({ rows, filters, analyses, survey, onAnalysisSaved }) {
  const [busyKey, setBusyKey] = useState('');
  const [errors, setErrors] = useState({});
  const [expanded, setExpanded] = useState({});

  const answersByKey = useMemo(() => {
    const map = {};
    OPEN_ENDED_QUESTIONS.forEach(question => {
      map[question.key] = rows
        .map(row => ({ id: row.id, text: (row[question.key] || '').trim() }))
        .filter(item => item.text);
    });
    return map;
  }, [rows]);

  const runAnalysis = async (question) => {
    setBusyKey(question.key);
    setErrors(current => ({ ...current, [question.key]: '' }));
    try {
      const response = await base44.functions.invoke('communitySurveyAnalysis', {
        question_key: question.key,
        filters,
        survey_id: survey?.id || '',
        survey_name: survey?.name || '',
      });
      if (response.data?.analysis) {
        onAnalysisSaved(response.data.analysis);
      } else {
        setErrors(current => ({ ...current, [question.key]: response.data?.error || 'The analysis could not be generated.' }));
      }
    } catch (error) {
      setErrors(current => ({
        ...current,
        [question.key]: error?.response?.data?.error || 'The analysis could not be generated just now.',
      }));
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-highlight/30 bg-highlight/5 p-4">
        <p className="text-sm font-semibold text-accent">Written responses</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          These are the answers exactly as respondents wrote them, with no names attached. The analysis beside each
          question is an AI-assisted interpretation of that text, clearly separated from the counted survey statistics.
          Contact details are never sent for analysis.
        </p>
      </div>

      {OPEN_ENDED_QUESTIONS.map(question => {
        const answers = answersByKey[question.key] || [];
        const saved = analyses?.[question.key];
        const analysis = saved?.analysis;
        const isOpen = expanded[question.key] === true;
        const visible = isOpen ? answers : answers.slice(0, 4);

        return (
          <div key={question.key} className="rounded-xl border bg-card">
            <div className="border-b p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold leading-snug text-foreground">{question.label}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {answers.length} written {answers.length === 1 ? 'answer' : 'answers'} in the current filters
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={analysis ? 'outline' : 'default'}
                  onClick={() => runAnalysis(question)}
                  disabled={busyKey === question.key || answers.length === 0}
                  className="gap-1.5"
                >
                  {busyKey === question.key ? (
                    <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Analysing…</>
                  ) : (
                    <><Sparkles className="h-3.5 w-3.5" /> {analysis ? 'Re-run analysis' : 'Analyse with AI'}</>
                  )}
                </Button>
              </div>
              {errors[question.key] && (
                <p className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                  {errors[question.key]}
                </p>
              )}
            </div>

            <div className="grid gap-0 lg:grid-cols-2">
              <div className="border-b p-4 sm:p-5 lg:border-b-0 lg:border-r">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">As written</p>
                {answers.length === 0 ? (
                  <p className="mt-3 text-xs text-muted-foreground">No written answers match these filters.</p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {visible.map(item => (
                      <blockquote key={item.id} className="rounded-lg bg-muted/40 p-3 text-sm leading-relaxed text-foreground">
                        <Quote className="mb-1 h-3.5 w-3.5 text-muted-foreground" />
                        {item.text}
                      </blockquote>
                    ))}
                    {answers.length > 4 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs"
                        onClick={() => setExpanded(current => ({ ...current, [question.key]: !isOpen }))}
                      >
                        {isOpen ? 'Show fewer' : `Show all ${answers.length} answers`}
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">AI interpretation</p>
                  <Badge variant="outline" className="border-highlight/40 text-[10px] text-accent">AI-generated</Badge>
                </div>

                {!analysis ? (
                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                    Generate an interpretation to see recurring themes, emerging gaps and representative quotes drawn
                    from these answers.
                  </p>
                ) : (
                  <div className="mt-3 space-y-4">
                    <p className="text-xs text-muted-foreground">
                      Based on {saved.response_count} anonymized answers · {saved.filters_summary}
                    </p>
                    <p className="text-sm leading-relaxed text-foreground">{analysis.summary}</p>

                    {(analysis.themes || []).length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-accent">Recurring themes</p>
                        <ul className="mt-2 space-y-3">
                          {analysis.themes.map(theme => (
                            <li key={theme.theme} className="rounded-lg border p-3">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-semibold leading-snug">{theme.theme}</p>
                                <Badge variant="secondary" className="shrink-0 text-[10px]">
                                  ~{theme.respondents} respondents
                                </Badge>
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{theme.detail}</p>
                              {(theme.quotes || []).length > 0 && (
                                <ul className="mt-2 space-y-1.5">
                                  {theme.quotes.map((quote, index) => (
                                    <li key={`${theme.theme}-${index}`} className="border-l-2 border-primary pl-2 text-xs italic leading-relaxed text-foreground">
                                      “{quote}”
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {(analysis.gaps || []).length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-accent">Emerging gaps</p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-foreground">
                          {analysis.gaps.map(gap => <li key={gap}>{gap}</li>)}
                        </ul>
                      </div>
                    )}

                    {[
                      { key: 'needs', label: 'Commonly identified needs' },
                      { key: 'perceptions', label: 'Community perceptions of Candora' },
                      { key: 'misconceptions', label: 'Possible misconceptions about Candora' },
                      { key: 'opportunities', label: 'Frequently suggested opportunities' },
                    ].map(item => (analysis[item.key] || []).length === 0 ? null : (
                      <div key={item.key}>
                        <p className="text-xs font-semibold text-accent">{item.label}</p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-foreground">
                          {analysis[item.key].map(entry => <li key={entry}>{entry}</li>)}
                        </ul>
                      </div>
                    ))}

                    {(analysis.considerations || []).length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-accent">Strategic planning considerations</p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-foreground">
                          {analysis.considerations.map(item => <li key={item}>{item}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}