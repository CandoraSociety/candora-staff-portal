import React, { useState } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import moment from 'moment';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, Plus, Pencil, Trash2, UserX, UserCheck } from 'lucide-react';
import DonorDialog from '@/components/donors/DonorDialog';
import DonationDialog from '@/components/donors/DonationDialog';
import { GIVING_LEVELS, DONOR_TYPES, formatMoney, formatMoneyExact, labelFor, donorName } from '@/lib/donorConstants';
import { recalcDonorTotals } from '@/lib/donorTotals';

const GIFTS_PAGE_SIZE = 100;

export default function DonorDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [donorOpen, setDonorOpen] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [editingGift, setEditingGift] = useState(null);

  const { data: donor, isLoading } = useQuery({
    queryKey: ['donor', id],
    queryFn: () => base44.entities.Donor.get(id),
    enabled: !!id,
  });
  const giftsQuery = useInfiniteQuery({
    queryKey: ['donations', 'donor', id],
    queryFn: ({ pageParam }) => base44.entities.Donation.filter(
      { donor_id: id },
      { sort: '-donation_date', limit: GIFTS_PAGE_SIZE, ...(pageParam ? { cursor: pageParam } : {}) }
    ),
    initialPageParam: undefined,
    getNextPageParam: (last) => (last?.has_more && last?.next_cursor ? last.next_cursor : undefined),
    enabled: !!id,
  });
  const gifts = (giftsQuery.data?.pages || []).flatMap((p) => (Array.isArray(p) ? p : (p.items || [])));

  const { data: campaigns = [] } = useQuery({
    queryKey: ['donation-campaigns'],
    queryFn: () => base44.entities.DonationCampaign.list('-created_date'),
  });

  const removeGift = useMutation({
    mutationFn: async (gift) => {
      await base44.entities.Donation.delete(gift.id);
      await recalcDonorTotals(gift.donor_id);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donations'] });
      qc.invalidateQueries({ queryKey: ['donor', id] });
      qc.invalidateQueries({ queryKey: ['donors'] });
    },
  });

  const markReviewed = useMutation({
    mutationFn: () => base44.entities.Donor.update(id, { needs_review: false }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', id] });
      qc.invalidateQueries({ queryKey: ['donors'] });
    },
  });

  const toggleContact = useMutation({
    mutationFn: () => base44.entities.Donor.update(id, { do_not_contact: !donor?.do_not_contact }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', id] });
      qc.invalidateQueries({ queryKey: ['donors'] });
    },
  });

  const markReconciled = useMutation({
    mutationFn: () => base44.entities.Donor.update(id, { historical_status: 'reconciled' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', id] });
      qc.invalidateQueries({ queryKey: ['donors'] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!donor) {
    return (
      <div className="p-6">
        <Link to="/donors/list" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 mb-4">
          <ArrowLeft className="w-4 h-4" /> Back to donors
        </Link>
        <Card><CardContent className="py-16 text-center text-muted-foreground">This donor could not be found.</CardContent></Card>
      </div>
    );
  }

  const level = GIVING_LEVELS[donor.giving_level] || GIVING_LEVELS.prospect;

  // Recorded giving comes from the summary kept in sync with the gift records,
  // so it reflects the donor's complete history. Historical giving imported
  // from an earlier donor list is shown separately and never added to it.
  const recordedTotal = Number(donor.recorded_total) || 0;
  const recordedCount = Number(donor.recorded_gift_count) || 0;
  const recordedThisYear = donor.recorded_year === String(new Date().getFullYear())
    ? Number(donor.recorded_this_year) || 0
    : 0;
  const historicalTotal = Number(donor.historical_total) || 0;
  const historicalStatus = donor.historical_status || 'none';
  const listFirstDate = donor.historical_first_date || '';
  const listLastDate = donor.historical_last_date || '';
  const hasHistorical = historicalTotal > 0 || Boolean(listFirstDate || listLastDate);

  const detailStats = [
    { label: 'Lifetime giving (all time)', value: formatMoney(recordedTotal) },
    ...(hasHistorical ? [{ label: 'Historical imported giving (kept separate)', value: formatMoney(historicalTotal) }] : []),
    { label: 'Gifts recorded', value: recordedCount },
    { label: 'Giving this year', value: formatMoney(recordedThisYear) },
    { label: 'First gift', value: donor.recorded_first_date ? moment(donor.recorded_first_date).format('MMM D, YYYY') : '—' },
    { label: 'Last gift', value: donor.recorded_last_date ? moment(donor.recorded_last_date).format('MMM D, YYYY') : '—' },
  ];

  return (
    <div className="p-6 space-y-5">
      <Link to="/donors/list" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1">
        <ArrowLeft className="w-4 h-4" /> Back to donors
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display">{donorName(donor)}</h1>
          <div className="flex items-center gap-2 mt-1">
            <Badge className={level.className}>{level.label}</Badge>
            <span className="text-sm text-muted-foreground">{labelFor(DONOR_TYPES, donor.donor_type)}</span>
            {donor.do_not_contact && <Badge className="bg-rose-100 text-rose-700">Do not contact</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => toggleContact.mutate()} disabled={toggleContact.isPending}>
            {donor.do_not_contact
              ? <><UserCheck className="w-4 h-4 mr-2" /> Allow contact</>
              : <><UserX className="w-4 h-4 mr-2" /> Do not contact</>}
          </Button>
          <Button variant="outline" onClick={() => setDonorOpen(true)}><Pencil className="w-4 h-4 mr-2" /> Edit</Button>
          <Button onClick={() => { setEditingGift(null); setGiftOpen(true); }}><Plus className="w-4 h-4 mr-2" /> Record gift</Button>
        </div>
      </div>

      {donor.needs_review && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3">
          <div>
            <div className="text-sm font-semibold text-amber-900">New donor — needs review</div>
            <p className="text-sm text-amber-800">
              {donor.review_note || 'Added from an imported list — decide whether to include in future campaigns.'}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => markReviewed.mutate()} disabled={markReviewed.isPending}>
            Mark as reviewed
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {detailStats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-4">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">{stat.label}</div>
              <div className="text-lg font-semibold mt-1">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {hasHistorical && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border px-4 py-3">
          <div className="space-y-1">
            <div className="text-sm font-semibold">
              Historical giving from an imported donor list
              {historicalStatus === 'reconciled'
                ? <Badge className="ml-2 bg-emerald-100 text-emerald-700">Reconciled</Badge>
                : <Badge className="ml-2 bg-amber-100 text-amber-800">Needs review</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">
              {formatMoney(historicalTotal)} recorded before the donor database, with gift dates from
              {' '}{listFirstDate ? moment(listFirstDate).format('MMM D, YYYY') : '—'} to {listLastDate ? moment(listLastDate).format('MMM D, YYYY') : '—'}.
              These amounts are shown separately and are not added to recorded giving, because some of them may already be among the recorded gifts.
            </p>
            {donor.historical_note && <p className="text-sm">{donor.historical_note}</p>}
          </div>
          {historicalStatus !== 'reconciled' && (
            <Button variant="outline" size="sm" onClick={() => markReconciled.mutate()} disabled={markReconciled.isPending}>
              Mark as reconciled
            </Button>
          )}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Contact</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div>
              <span className="text-muted-foreground">Email: </span>{donor.email || '—'}
              {!donor.email && (
                <span className="ml-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                  No email
                </span>
              )}
            </div>
            <div><span className="text-muted-foreground">Phone: </span>{donor.phone || '—'}</div>
            <div>
              <span className="text-muted-foreground">Address: </span>
              {[donor.address, donor.city, donor.province, donor.postal_code].filter(Boolean).join(', ') || '—'}
            </div>
            <div><span className="text-muted-foreground">Receipts: </span>{donor.receipt_preference || 'email'}</div>
            {donor.notes && (
              <div className="pt-2 border-t">
                <div className="text-muted-foreground mb-1">Notes</div>
                <p className="whitespace-pre-line">{donor.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Gift history</CardTitle></CardHeader>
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
                        <TableCell className="text-sm capitalize">{(gift.donation_type || '').replace(/_/g, ' ')}</TableCell>
                        <TableCell className="text-right font-medium">{formatMoneyExact(gift.amount)}</TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <button
                              className="p-1 rounded hover:bg-muted"
                              onClick={() => { setEditingGift(gift); setGiftOpen(true); }}
                              title="Edit gift"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              className="p-1 rounded hover:bg-muted text-destructive"
                              onClick={() => { if (window.confirm('Delete this gift?')) removeGift.mutate(gift); }}
                              title="Delete gift"
                            >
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
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => giftsQuery.fetchNextPage()}
                      disabled={giftsQuery.isFetchingNextPage}
                    >
                      {giftsQuery.isFetchingNextPage ? 'Loading…' : `Load more gifts (${recordedCount - gifts.length} remaining)`}
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <DonorDialog open={donorOpen} onOpenChange={setDonorOpen} donor={donor} />
      <DonationDialog
        open={giftOpen}
        onOpenChange={setGiftOpen}
        donation={editingGift}
        donors={[donor]}
        defaultDonorId={donor.id}
        campaigns={campaigns}
      />
    </div>
  );
}