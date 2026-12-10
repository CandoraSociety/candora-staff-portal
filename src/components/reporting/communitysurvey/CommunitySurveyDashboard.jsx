import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MessageSquare, UserCheck, Contact, CalendarDays } from 'lucide-react';
import SurveyChartCard from './SurveyChartCard';
import { QUESTION_BY_KEY } from '@/lib/communitySurvey';
import {
  consentStats,
  optionCounts,
  recentCount,
  responsesOverTime,
  sourceCounts,
} from '@/lib/communitySurveyStats';

const MULTI_NOTE = 'Percentages are of respondents who answered this question, so they can add up to more than 100%.';

function Metric({ label, value, detail, icon: Icon }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <span className="rounded-lg bg-accent/5 p-1.5 text-accent"><Icon className="h-4 w-4" /></span>
      </div>
      <p className="mt-2 text-2xl font-bold text-foreground">{value}</p>
      {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}

export default function CommunitySurveyDashboard({ rows }) {
  const trend = useMemo(() => responsesOverTime(rows), [rows]);
  const consent = useMemo(() => consentStats(rows), [rows]);
  const sources = useMemo(() => sourceCounts(rows), [rows]);
  const recent = useMemo(() => recentCount(rows), [rows]);

  const neighbourhood = useMemo(() => optionCounts(rows, QUESTION_BY_KEY.neighbourhood), [rows]);
  const familiarity = useMemo(() => optionCounts(rows, QUESTION_BY_KEY.familiarity), [rows]);
  const challenges = useMemo(() => optionCounts(rows, QUESTION_BY_KEY.household_challenges), [rows]);
  const programs = useMemo(() => optionCounts(rows, QUESTION_BY_KEY.programs_requested), [rows]);
  const barriers = useMemo(() => optionCounts(rows, QUESTION_BY_KEY.barriers), [rows]);
  const connection = useMemo(() => optionCounts(rows, QUESTION_BY_KEY.community_connection), [rows]);
  const priorities = useMemo(() => optionCounts(rows, QUESTION_BY_KEY.strategic_priorities), [rows]);

  const consentChart = [
    { label: 'Agreed to be contacted', count: consent.consented },
    { label: 'No consent given', count: consent.total - consent.consented },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Total responses" value={consent.total} detail="Excludes removed entries" icon={MessageSquare} />
        <Metric label="Last 7 days" value={recent} detail="New responses this week" icon={CalendarDays} />
        <Metric
          label="Shared contact details"
          value={`${consent.withContact}`}
          detail={`${consent.contactPct}% of respondents`}
          icon={Contact}
        />
        <Metric
          label="Consented to be contacted"
          value={`${consent.consented}`}
          detail={`${consent.consentPct}% of respondents`}
          icon={UserCheck}
        />
      </div>

      <div className="rounded-xl border bg-card p-4 sm:p-5">
        <h3 className="text-sm font-semibold">Responses over time</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">Submissions per day across the selected filters</p>
        {trend.length === 0 ? (
          <p className="mt-6 rounded-lg bg-muted/50 px-3 py-8 text-center text-xs text-muted-foreground">
            No responses match these filters yet.
          </p>
        ) : (
          <div className="mt-3 h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="survey-trend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--accent))" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="hsl(var(--accent))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={28} />
                <Tooltip formatter={(value) => [`${value} responses`, '']} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="hsl(var(--accent))"
                  strokeWidth={2}
                  fill="url(#survey-trend)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SurveyChartCard
          title="Responses by neighbourhood"
          subtitle={`${neighbourhood.base} respondents answered`}
          data={neighbourhood.data}
        />
        <SurveyChartCard
          title="Familiarity with Candora"
          subtitle={`${familiarity.base} respondents answered`}
          data={familiarity.data}
          variant="pie"
        />
        <SurveyChartCard
          title="Household challenges"
          subtitle={`${challenges.base} respondents answered`}
          data={challenges.data}
          note={MULTI_NOTE}
        />
        <SurveyChartCard
          title="Requested programs, services and opportunities"
          subtitle={`${programs.base} respondents answered`}
          data={programs.data}
          note={MULTI_NOTE}
        />
        <SurveyChartCard
          title="Barriers to accessing programs and services"
          subtitle={`${barriers.base} respondents answered`}
          data={barriers.data}
          note={MULTI_NOTE}
        />
        <SurveyChartCard
          title="Community connection"
          subtitle={`${connection.base} respondents answered`}
          data={connection.data}
          variant="pie"
        />
        <SurveyChartCard
          title="Future strategic priorities"
          subtitle={`${priorities.base} respondents answered`}
          data={priorities.data}
          note={MULTI_NOTE}
        />
        <SurveyChartCard
          title="Response source breakdown"
          subtitle={`${consent.total} responses`}
          data={sources}
          variant="pie"
        />
        <SurveyChartCard
          title="Contact consent"
          subtitle={`${consent.total} responses`}
          data={consentChart}
          variant="pie"
        />
      </div>
    </div>
  );
}