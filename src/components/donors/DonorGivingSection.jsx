import React from 'react';
import { useQuery } from '@tanstack/react-query';
import moment from 'moment';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Pencil, Trash2 } from 'lucide-react';
import DonorHistoricalSection from '@/components/donors/DonorHistoricalSection';
import { formatMoneyExact, labelFor, DONATION_TYPES } from '@/lib/donorConstants';
import { donorThisYear, orgYear } from '@/lib/orgDate';
import { receivedFinancialGiftQuery } from '@/lib/donationMath';

export default function DonorGivingSection({
  donor, gifts = [], giftsQuery, campaignRows = [], onEditGift, onDeleteGift,
}) {
  const year = Number(orgYear());
  const prevStart = `${year - 1}-01-01`;
  const prevEnd = `${year - 1}-12-31`;

  const { data: previousYear = 0 } = useQuery({
    queryKey: ['donor', 'previous-year', donor.id, year],
    enabled: !!donor.id,
    queryFn: async () => {
      const agg = await base44.entities.Donation.aggregate({
        query: receivedFinancialGiftQuery({
          donor_id: donor.id,
          donation_date: { $gte: prevStart, $lte: prevEnd },
        }),
        sum: ['amount'],
      });
      return Number(agg?.rows?.[0]?.sum_amount) || 0;
    },
  });

  const recordedTotal = Number(donor.recorded_total) || 0;
  const recordedCount = Number(donor.recorded_gift_count) || 0;
  const recordedPledges = Number(donor.recorded_pledge_total) || 0;
  const recordedInKind = Number(donor.recorded_in_kind_total) || 0;
  const recordedRefunded = Number(donor.recorded_refunded_total) || 0;

  const stats = [
    { label: 'Lifetime recorded giving', value: formatMoneyExact(recordedTotal) },
    { label: 'Current-year recorded giving', value: formatMoneyExact(donorThisYear(donor)) },
    { label: 'Previous-year recorded giving', value: formatMoneyExact(previousYear) },
    { label: 'Recorded gifts', value: recordedCount },
    { label: 'First recorded gift', value: donor.recorded_first_date ? moment(donor.recorded_first_date).format('MMM D, YYYY') : '—' },
    { label: 'Most recent recorded gift', value: donor.recorded_last_date ? moment(donor.recorded_last_date).format('MMM D, YYYY') : '—' },
    { label: 'Largest recorded gift', value: formatMoneyExact(donor.recorded_largest) },
    ...(recordedPledges > 0 ? [{ label: 'Outstanding pledges (not in total)', value: formatMoneyExact(recordedPledges) }] : []),
    ...(recordedInKind > 0 ? [{ label: 'In-kind gifts (not in total)', value: formatMoneyExact(recordedInKind) }] : []),
    ...(recordedRefunded > 0 ? [{ label: 'Refunded gifts (not in total)', value: formatMoneyExact(recordedRefunded) }] : []),
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-4">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">{stat.label}</div>
              <div className="text-lg font-semibold mt-1">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {campaignRows.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Campaign participation</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {campaignRows.map((row) => (
              <Badge key={row.campaign_name} className="bg-blue-100 text-blue-700">
                {row.campaign_name || 'General giving'} · {formatMoneyExact(row.total)}
              </Badge>
            ))}
            <p className="w-full text-xs text-muted-foreground">
              Participation is calculated from recorded received financial gifts. It is not an explicit interest or a restriction on gift use.
            </p>
          </CardContent>
        </Card>
      )}

      <DonorHistoricalSection donor={donor} />

      <Card>
        <CardHeader><CardTitle className="text-base">Complete recorded gift history</CardTitle></CardHeader>
        <CardContent className="p-0">
          {giftsQuery.isLoading ? (
            <div className="flex justify-center py-10">
              <div className="w-6 h-6 border-4 border-border border-t-primary rounded-full animate-spin" />
            </div>
          ) : gifts.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">No gifts recorded for this donor yet.</p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Campaign</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="w-16" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {gifts.map((gift) => (
                    <TableRow key={gift.id}>
                      <TableCell className="text-sm">{gift.donation_date ? moment(gift.donation_date).format('MMM D, YYYY') : '—'}</TableCell>
                      <TableCell className="text-sm">
                        {gift.campaign_name || 'General'}
                        {gift.source === 'canadahelps' && (
                          <span className="ml-1.5 inline-block rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-700">
                            CanadaHelps
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">{labelFor(DONATION_TYPES, gift.donation_type)}</TableCell>
                      <TableCell className="text-sm capitalize">{gift.status || 'received'}</TableCell>
                      <TableCell className="text-right font-medium">{formatMoneyExact(gift.amount)}</TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <button className="p-1 rounded hover:bg-muted" onClick={() => onEditGift(gift)} title="Edit gift">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button className="p-1 rounded hover:bg-muted text-destructive" onClick={() => onDeleteGift(gift)} title="Delete gift">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {giftsQuery.hasNextPage && (
                <div className="flex justify-center px-4 py-3 border-t">
                  <Button variant="outline" size="sm" onClick={() => giftsQuery.fetchNextPage()} disabled={giftsQuery.isFetchingNextPage}>
                    {giftsQuery.isFetchingNextPage ? 'Loading…' : `Load more gifts (${Math.max(0, recordedCount - gifts.length)} remaining)`}
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}