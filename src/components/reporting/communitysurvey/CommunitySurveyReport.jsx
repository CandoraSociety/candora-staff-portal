import React, { useEffect, useMemo } from 'react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { FileText, Printer } from 'lucide-react';
import { CANDORA_BRAND } from '@/lib/candoraBrand';
import { OPEN_ENDED_QUESTIONS, QUESTION_BY_KEY } from '@/lib/communitySurvey';
import { consentStats, optionCounts, sourceCounts } from '@/lib/communitySurveyStats';

function ReportSection({ number, title, children }) {
  return (
    <section className="mt-6">
      <h2 className="border-b-2 border-primary pb-1 font-display text-[15px] font-bold text-accent">
        {number}. {title}
      </h2>
      <div className="mt-2 space-y-2 text-[12.5px] leading-relaxed text-foreground">{children}</div>
    </section>
  );
}

function CountTable({ data, limit = 8, emptyText }) {
  const rows = data.filter(item => item.count > 0).slice(0, limit);
  if (rows.length === 0) {
    return <p className="text-[12px] italic text-muted-foreground">{emptyText || 'No responses in this selection.'}</p>;
  }
  return (
    <table className="w-full border-collapse text-[12px]">
      <thead>
        <tr className="text-left text-muted-foreground">
          <th className="py-1 pr-2 font-medium">Response</th>
          <th className="py-1 text-right font-medium">Count</th>
          <th className="py-1 text-right font-medium">%</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(row => (
          <tr key={row.value} className="border-t border-border/60">
            <td className="py-1 pr-2">{row.label}</td>
            <td className="py-1 text-right font-semibold">{row.count}</td>
            <td className="py-1 text-right text-muted-foreground">{row.pct}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function AnalysisBlock({ record }) {
  if (!record?.analysis) return null;
  const { analysis } = record;
  return (
    <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-accent">
        AI-assisted interpretation · {record.response_count} written answers
      </p>
      <p className="mt-1 text-[12.5px]">{analysis.summary}</p>
      {(analysis.themes || []).length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {analysis.themes.map(theme => (
            <li key={theme.theme} className="text-[12px]">
              <span className="font-semibold">{theme.theme}</span>{' '}
              <span className="text-muted-foreground">(~{theme.respondents} respondents)</span>
              {theme.detail && <span> — {theme.detail}</span>}
            </li>
          ))}
        </ul>
      )}
      {(analysis.gaps || []).length > 0 && (
        <div className="mt-2">
          <p className="text-[11px] font-semibold">Emerging gaps</p>
          <ul className="list-disc pl-4 text-[12px]">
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
        <div key={item.key} className="mt-2">
          <p className="text-[11px] font-semibold">{item.label}</p>
          <ul className="list-disc pl-4 text-[12px]">
            {analysis[item.key].map(entry => <li key={entry}>{entry}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

// The consolidated report for the Board and strategic planning. Personal contact
// details are never part of it.
export default function CommunitySurveyReport({ rows, analyses }) {
  useEffect(() => {
    const cleanup = () => document.body.classList.remove('survey-report-printing');
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    };
  }, []);

  const numbers = useMemo(() => {
    const consent = consentStats(rows);
    return {
      consent,
      neighbourhood: optionCounts(rows, QUESTION_BY_KEY.neighbourhood),
      familiarity: optionCounts(rows, QUESTION_BY_KEY.familiarity),
      challenges: optionCounts(rows, QUESTION_BY_KEY.household_challenges),
      programs: optionCounts(rows, QUESTION_BY_KEY.programs_requested),
      barriers: optionCounts(rows, QUESTION_BY_KEY.barriers),
      connection: optionCounts(rows, QUESTION_BY_KEY.community_connection),
      priorities: optionCounts(rows, QUESTION_BY_KEY.strategic_priorities),
      sources: sourceCounts(rows),
    };
  }, [rows]);

  const period = useMemo(() => {
    const dates = rows.map(row => row.submitted_at).filter(Boolean).sort();
    if (dates.length === 0) return 'No responses yet';
    return `${format(new Date(dates[0]), 'MMMM d, yyyy')} to ${format(new Date(dates[dates.length - 1]), 'MMMM d, yyyy')}`;
  }, [rows]);

  const topLabels = (data, limit = 3) =>
    data.filter(item => item.count > 0).slice(0, limit).map(item => item.label).join(', ') || 'no clear front-runner';

  const themeGroups = OPEN_ENDED_QUESTIONS
    .map(question => ({ question, record: analyses?.[question.key] }))
    .filter(group => group.record?.analysis?.themes?.length);

  const implications = Array.from(new Set(
    OPEN_ENDED_QUESTIONS.flatMap(question => analyses?.[question.key]?.analysis?.considerations || []),
  ));

  const print = () => {
    document.body.classList.add('survey-report-printing');
    window.setTimeout(() => window.print(), 80);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-accent" />
          <div>
            <p className="text-sm font-semibold">Community consultation report</p>
            <p className="text-xs text-muted-foreground">
              Prepared for the Board of Directors and strategic planning · {rows.length} responses
            </p>
          </div>
        </div>
        <Button size="sm" onClick={print} className="gap-1.5">
          <Printer className="h-3.5 w-3.5" /> Export PDF
        </Button>
      </div>

      <div className="survey-report rounded-xl border bg-white p-6 text-foreground sm:p-10">
        <header className="border-b-4 border-primary pb-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img src={CANDORA_BRAND.logoUrl} alt="Candora Society" className="h-14 w-14 object-contain" />
              <div>
                <p className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                  {CANDORA_BRAND.legalName}
                </p>
                <h1 className="font-display text-xl font-extrabold leading-tight text-accent sm:text-2xl">
                  Community Consultation Report
                </h1>
              </div>
            </div>
            <div className="text-right text-[11px] text-muted-foreground">
              <p>Prepared {format(new Date(), 'MMMM d, yyyy')}</p>
              <p>{period}</p>
            </div>
          </div>
        </header>

        <ReportSection number={1} title="Executive summary">
          <p>
            During the consultation period ({period}), {numbers.consent.total} community members completed Candora's
            Community Consultation Survey. {numbers.consent.contactPct}% chose to share contact details and{' '}
            {numbers.consent.consented} respondents ({numbers.consent.consentPct}%) agreed to be contacted about their
            responses or future consultation opportunities.
          </p>
          <p>
            Respondents most often named {topLabels(numbers.challenges)} as the challenges their households face, and
            identified {topLabels(numbers.programs)} as the programs and services they would most like to see. When
            asked where Candora should focus over the next three years, the community pointed to{' '}
            {topLabels(numbers.priorities)}.
          </p>
        </ReportSection>

        <ReportSection number={2} title="Respondent and neighbourhood profile">
          <p>{numbers.consent.total} valid responses were received. The most represented areas were:</p>
          <CountTable data={numbers.neighbourhood.data} limit={8} />
          <p className="mt-2 text-[11px] text-muted-foreground">
            Responses arrived from {numbers.sources.length} distribution {numbers.sources.length === 1 ? 'source' : 'sources'}:
          </p>
          <CountTable data={numbers.sources} limit={11} />
        </ReportSection>

        <ReportSection number={3} title="Priority household challenges">
          <p>Based on {numbers.challenges.base} respondents who answered this question:</p>
          <CountTable data={numbers.challenges.data} limit={10} />
        </ReportSection>

        <ReportSection number={4} title="Unmet community needs">
          {analyses?.unmet_needs?.analysis ? (
            <AnalysisBlock record={analyses.unmet_needs} />
          ) : (
            <p className="italic text-muted-foreground">
              A written analysis of unmet needs has not been generated yet. Open the Written responses tab and run the
              analysis for this question to include it here.
            </p>
          )}
        </ReportSection>

        <ReportSection number={5} title="Requested programs and services">
          <p>Based on {numbers.programs.base} respondents who answered this question:</p>
          <CountTable data={numbers.programs.data} limit={12} />
        </ReportSection>

        <ReportSection number={6} title="Barriers to participation">
          <p>Based on {numbers.barriers.base} respondents who answered this question:</p>
          <CountTable data={numbers.barriers.data} limit={12} />
        </ReportSection>

        <ReportSection number={7} title="Community connection and belonging">
          <p>Based on {numbers.connection.base} respondents who answered this question:</p>
          <CountTable data={numbers.connection.data} limit={6} />
        </ReportSection>

        <ReportSection number={8} title="Community awareness and perception of Candora">
          <CountTable data={numbers.familiarity.data} limit={6} />
          {analyses?.candora_purpose?.analysis ? (
            <AnalysisBlock record={analyses.candora_purpose} />
          ) : (
            <p className="mt-2 italic text-muted-foreground">
              Perception of Candora's purpose can be summarised from the Written responses tab.
            </p>
          )}
        </ReportSection>

        <ReportSection number={9} title="Community-identified strategic priorities">
          <p>Based on {numbers.priorities.base} respondents who answered this question:</p>
          <CountTable data={numbers.priorities.data} limit={12} />
        </ReportSection>

        <ReportSection number={10} title="Qualitative findings">
          {themeGroups.length === 0 ? (
            <p className="italic text-muted-foreground">
              No AI-assisted analysis has been generated yet. Written answers can be reviewed in the Written responses
              tab, and an analysis generated there will appear in this section.
            </p>
          ) : (
            themeGroups.map(({ question, record }) => (
              <div key={question.key} className="mt-3">
                <p className="text-[12px] font-semibold">{question.label}</p>
                <AnalysisBlock record={record} />
              </div>
            ))
          )}
        </ReportSection>

        <ReportSection number={11} title="Potential strategic implications">
          {implications.length === 0 ? (
            <p className="italic text-muted-foreground">
              Strategic implications are drawn from the AI-assisted analysis. Generate the analysis in the Written
              responses tab to include them.
            </p>
          ) : (
            <ul className="list-disc space-y-1 pl-4">
              {implications.map(item => <li key={item}>{item}</li>)}
            </ul>
          )}
        </ReportSection>

        <ReportSection number={12} title="Survey limitations">
          <ul className="list-disc space-y-1 pl-4">
            <li>This was an open, voluntary survey, so the responses reflect the views of those who chose to take part rather than a random sample of the community.</li>
            <li>Percentages for multiple-selection questions are based on respondents who answered that question and may add to more than 100%.</li>
            <li>Written answers are self-reported and have not been independently verified.</li>
            <li>AI-assisted theme counts are estimates based on reading the written answers, not exact statistics.</li>
            <li>Contact details were optional, so the number of respondents willing to be contacted is a subset of all respondents.</li>
          </ul>
        </ReportSection>

        <footer className="mt-8 border-t pt-3 text-[10px] text-muted-foreground">
          {CANDORA_BRAND.legalName} · {CANDORA_BRAND.address}, {CANDORA_BRAND.city}, {CANDORA_BRAND.province}{' '}
          {CANDORA_BRAND.postalCode} · {CANDORA_BRAND.phone} · {CANDORA_BRAND.email}
        </footer>
      </div>
    </div>
  );
}