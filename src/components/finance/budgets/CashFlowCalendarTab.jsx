import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { AlertTriangle, CalendarClock, CheckCircle2, Clock } from 'lucide-react';
import { formatMoney } from '@/lib/budgetExcel';
import {
  expectedPayments, isoDay, monthBuckets, paymentYears, undatedPayments, yearSummary,
} from '@/lib/cashFlowCalendar';
import ExpectedPaymentsMonth from './ExpectedPaymentsMonth';

function Stat({ icon: Icon, label, value, sub, tone = 'default' }) {
  const toneClass =
    tone === 'red' ? 'text-red-600' : tone === 'green' ? 'text-emerald-600' : 'text-foreground';
  return (
    <Card>
      <CardContent className="p-4">
        <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <Icon className="h-3.5 w-3.5" /> {label}
        </p>
        <p className={`mt-1.5 text-xl font-semibold ${toneClass}`}>{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

/**
 * When money is expected to arrive, month by month — built from the payment
 * schedule on every funder agreement.
 */
export default function CashFlowCalendarTab() {
  const [year, setYear] = useState('');

  const { data: agreements, isLoading } = useQuery({
    queryKey: ['finance-agreements'],
    queryFn: async () => {
      const res = await base44.entities.FunderAgreement.list({ sort: '-updated_date', limit: 200 });
      return res?.items ?? res ?? [];
    },
  });

  const payments = useMemo(() => expectedPayments(agreements || []), [agreements]);
  const years = useMemo(() => paymentYears(payments), [payments]);
  const thisYear = String(new Date().getFullYear());
  const activeYear = year || (years.includes(thisYear) ? thisYear : years[0]) || thisYear;
  const yearChoices = useMemo(
    () => [...new Set([...years, thisYear, activeYear])].sort((a, b) => b.localeCompare(a)),
    [years, thisYear, activeYear],
  );

  const todayIso = isoDay(new Date());
  const buckets = useMemo(() => monthBuckets(payments, activeYear), [payments, activeYear]);
  const summary = useMemo(() => yearSummary(payments, activeYear), [payments, activeYear]);
  const undated = useMemo(() => undatedPayments(payments), [payments]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Cash flow calendar</h2>
          <p className="text-sm text-muted-foreground">
            When money is expected to arrive, month by month — taken from the payment schedule on each
            funder agreement.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Year</span>
          <Select value={activeYear} onValueChange={setYear}>
            <SelectTrigger className="h-9 w-[130px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearChoices.map((choice) => (
                <SelectItem key={choice} value={choice}>
                  {choice}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icon={CalendarClock}
          label={`Expected in ${activeYear}`}
          value={formatMoney(summary.expected)}
          sub="All scheduled payments"
        />
        <Stat
          icon={CheckCircle2}
          label="Received"
          value={formatMoney(summary.received)}
          tone="green"
        />
        <Stat icon={Clock} label="Still expected" value={formatMoney(summary.outstanding)} />
        <Stat
          icon={AlertTriangle}
          label="Past due"
          value={formatMoney(summary.overdueAmount)}
          sub={`${summary.overdueCount} payment${summary.overdueCount === 1 ? '' : 's'} not marked received`}
          tone={summary.overdueCount ? 'red' : 'default'}
        />
      </div>

      {isLoading ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Reading the payment schedules…</p>
      ) : payments.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <CalendarClock className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              No expected payments yet. Add a payment schedule to a funder agreement and it will appear
              on this calendar.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {buckets.map((bucket) => (
              <ExpectedPaymentsMonth key={bucket.month} bucket={bucket} todayIso={todayIso} />
            ))}
          </div>

          {undated.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
              <p className="text-sm font-medium text-amber-900">
                {undated.length} payment{undated.length === 1 ? '' : 's'} with no date
              </p>
              <p className="mt-1 text-sm text-amber-800">
                These cannot be placed on a month until a due date is set on the agreement.
              </p>
              <ul className="mt-2 space-y-1">
                {undated.map((payment) => (
                  <li key={payment.id} className="flex flex-wrap justify-between gap-2 text-sm text-amber-900">
                    <span>
                      {payment.agreement} — {payment.label}
                    </span>
                    <span className="font-semibold">{formatMoney(payment.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}