import React from 'react';
import { format, parseISO } from 'date-fns';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatMoney } from '@/lib/budgetExcel';

const STATUS_STYLE = {
  received: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  overdue: 'border-red-200 bg-red-50 text-red-700',
  scheduled: 'border-amber-200 bg-amber-50 text-amber-800',
};

const STATUS_LABEL = {
  received: 'Received',
  overdue: 'Overdue',
  scheduled: 'Expected',
};

/** One month of the cash-flow calendar: what is expected and when. */
export default function ExpectedPaymentsMonth({ bucket, todayIso }) {
  const empty = bucket.payments.length === 0;

  return (
    <Card className={empty ? 'opacity-70' : undefined}>
      <CardContent className="p-3">
        <div className="flex items-baseline justify-between gap-2 border-b pb-2">
          <h3 className="text-sm font-semibold text-foreground">{bucket.name}</h3>
          <span className={`text-sm font-semibold ${empty ? 'text-muted-foreground' : 'text-foreground'}`}>
            {empty ? '—' : formatMoney(bucket.total)}
          </span>
        </div>

        {empty ? (
          <p className="pt-3 text-xs text-muted-foreground">No money expected.</p>
        ) : (
          <ul className="divide-y">
            {bucket.payments.map((payment) => {
              const status =
                payment.status === 'received' ? 'received' : payment.date < todayIso ? 'overdue' : 'scheduled';
              return (
                <li key={payment.id} className="py-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {format(parseISO(payment.date), 'MMM d')}
                      </p>
                      <p className="truncate text-sm font-medium text-foreground" title={payment.label}>
                        {payment.label}
                      </p>
                      <p className="truncate text-xs text-muted-foreground" title={payment.funder}>
                        {payment.funder}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold text-foreground">{formatMoney(payment.amount)}</p>
                      <Badge variant="outline" className={`mt-0.5 text-[10px] ${STATUS_STYLE[status]}`}>
                        {STATUS_LABEL[status]}
                      </Badge>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}