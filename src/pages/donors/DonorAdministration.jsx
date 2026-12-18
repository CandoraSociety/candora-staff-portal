import React, { useEffect, useMemo, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import moment from 'moment';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertTriangle, Archive, CheckCircle2, Copy, History, Loader2, RefreshCw, RotateCcw, Search, Settings2, ShieldAlert, Users } from 'lucide-react';
import DonorMergeDialog from '@/components/donors/DonorMergeDialog';
import DonorReconciliationDialog from '@/components/donors/DonorReconciliationDialog';
import DonorConsentDialog from '@/components/donors/DonorConsentDialog';
import DonorIntelligenceConfigDialog from '@/components/donors/DonorIntelligenceConfigDialog';
import DonorExportDialog from '@/components/donors/DonorExportDialog';
import { donorName } from '@/lib/donorConstants';

const QUALITY_CARDS = [
  { key: 'active', label: 'Active donor records', icon: Users },
  { key: 'archived', label: 'Archived donors', icon: Archive },
  { key: 'open_duplicate_candidates', label: 'Open duplicate candidates', icon: Copy },
  { key: 'unreconciled_historical', label: 'Historical giving needing reconciliation', icon: History },
  { key: 'missing_email', label: 'Missing email address', icon: MailIcon },
  { key: 'missing_phone', label: 'Missing phone number', icon: ShieldAlert },
  { key: 'no_contact_information', label: 'No email or phone', icon: AlertTriangle },
  { key: 'do_not_contact', label: 'Do not contact', icon: ShieldAlert },
];

function MailIcon(props) {
  return <span {...props}>@</span>;
}

const STRENGTH_CLASS = {
  strong: 'bg-rose-100 text-rose-700',
  possible: 'bg-amber-100 text-amber-800',
};

export default function DonorAdministration() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('duplicates');
  const [mergeReview, setMergeReview] = useState(null);
  const [consentDonor, setConsentDonor] = useState(null);
  const [reconcileDonor, setReconcileDonor] = useState(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [exportArchivedOpen, setExportArchivedOpen] = useState(false);
  const [donorSearch, setDonorSearch] = useState('');
  const [donorSearchTerm, setDonorSearchTerm] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDonorSearchTerm(donorSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [donorSearch]);

  const qualityQuery = useQuery({
    queryKey: ['donor-admin', 'quality'],
    queryFn: async () => (await base44.functions.invoke('donorAdmin', { action: 'quality' })).data,
  });

  const duplicatesQuery = useQuery({
    queryKey: ['donor-admin', 'duplicates'],
    queryFn: async () => (await base44.functions.invoke('donorAdmin', { action: 'listDuplicates' })).data,
  });

  const archivedQuery = useInfiniteQuery({
    queryKey: ['donor-admin', 'archived'],
    queryFn: ({ pageParam }) => base44.entities.Donor.filter(
      { archived: true },
      { sort: '-archived_at', limit: 25, ...(pageParam ? { cursor: pageParam } : {}) }
    ),
    initialPageParam: undefined,
    getNextPageParam: (last) => (last?.has_more && last?.next_cursor ? last.next_cursor : undefined),
  });
  const archivedDonors = useMemo(
    () => (archivedQuery.data?.pages || []).flatMap((p) => (Array.isArray(p) ? p : (p.items || []))),
    [archivedQuery.data]
  );

  const unreconciledQuery = useQuery({
    queryKey: ['donor-admin', 'unreconciled'],
    queryFn: () => base44.entities.Donor.filter({ historical_status: 'unreconciled' }, { sort: '-updated_date', limit: 50 }),
  });

  const recentConsentsQuery = useQuery({
    queryKey: ['donor-admin', 'recent-consents'],
    queryFn: () => base44.entities.DonorConsent.list('-created_date', 25),
  });

  const donorSearchQuery = useQuery({
    queryKey: ['donor-admin', 'donor-search', donorSearchTerm],
    enabled: donorSearchTerm.length >= 2,
    queryFn: () => {
      const rx = { $regex: donorSearchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      return base44.entities.Donor.filter({
        $or: [{ first_name: rx }, { last_name: rx }, { organization: rx }, { email: rx }, { phone: rx }],
      }, { sort: '-created_date', limit: 25 });
    },
  });

  const scan = useMutation({
    mutationFn: async () => (await base44.functions.invoke('donorAdmin', { action: 'scanDuplicates' })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor-admin', 'duplicates'] });
      qc.invalidateQueries({ queryKey: ['donor-admin', 'quality'] });
    },
  });

  const dismiss = useMutation({
    mutationFn: async ({ review, reason }) => {
      const res = await base44.functions.invoke('donorAdmin', { action: 'dismissDuplicate', review_id: review.id, reason });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor-admin', 'duplicates'] });
      qc.invalidateQueries({ queryKey: ['donor-admin', 'quality'] });
    },
  });

  const restore = useMutation({
    mutationFn: async ({ donor, reason }) => {
      const res = await base44.functions.invoke('donorAdmin', { action: 'restore', donor_id: donor.id, reason });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor-admin', 'archived'] });
      qc.invalidateQueries({ queryKey: ['donor-admin', 'quality'] });
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
    },
  });

  const reviews = duplicatesQuery.data?.reviews || [];
  const openReviews = reviews.filter((r) => r.status === 'open');
  const closedReviews = reviews.filter((r) => r.status !== 'open');
  const quality = qualityQuery.data || {};

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display">Donor administration</h1>
          <p className="text-sm text-muted-foreground">Duplicate review, donor merge, archived records, historical reconciliation, communication preferences and data quality.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setConfigOpen(true)}><Settings2 className="w-4 h-4 mr-2" /> Intelligence configuration</Button>
          <Button variant="outline" onClick={() => scan.mutate()} disabled={scan.isPending}>
            {scan.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
            Scan for duplicates
          </Button>
        </div>
      </div>

      {scan.isSuccess && (
        <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          Duplicate scan complete: {scan.data.scanned} active donors scanned, {scan.data.created} new candidate{scan.data.created === 1 ? '' : 's'} created, {scan.data.open} open and {scan.data.dismissed} dismissed pair{scan.data.dismissed === 1 ? '' : 's'} on record.
        </div>
      )}
      {scan.isError && <p className="text-sm text-destructive">{scan.error?.response?.data?.error || scan.error?.message || 'The duplicate scan could not be completed.'}</p>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {QUALITY_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.key}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{card.label}</span>
                  <Icon className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="mt-1.5 text-2xl font-bold font-display">{qualityQuery.isLoading ? '—' : (quality[card.key] ?? 0)}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="flex w-full justify-start overflow-x-auto">
          <TabsTrigger value="duplicates">Potential duplicates {openReviews.length > 0 ? `(${openReviews.length})` : ''}</TabsTrigger>
          <TabsTrigger value="archived">Archived donors</TabsTrigger>
          <TabsTrigger value="reconciliation">Historical reconciliation</TabsTrigger>
          <TabsTrigger value="preferences">Consent & preferences</TabsTrigger>
        </TabsList>

        <TabsContent value="duplicates" className="space-y-4">
          {duplicatesQuery.isLoading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">Loading duplicate reviews…</div>
          ) : openReviews.length === 0 ? (
            <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No open potential duplicates. Run a scan to check current donor records.</CardContent></Card>
          ) : (
            <div className="space-y-3">
              {openReviews.map((review) => (
                <Card key={review.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{review.donor_a_name || review.donor_a?.first_name || 'Donor A'}</span>
                          <span className="text-muted-foreground">vs</span>
                          <span className="font-semibold">{review.donor_b_name || review.donor_b?.first_name || 'Donor B'}</span>
                          <Badge className={STRENGTH_CLASS[review.strength] || STRENGTH_CLASS.possible}>{review.strength} match</Badge>
                          <Badge className="bg-muted text-muted-foreground">Score {review.score || 0}</Badge>
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {review.donor_a ? `${review.donor_a.email || 'no email'} · ${review.donor_a.phone || 'no phone'}` : 'Donor A details unavailable'}
                          {' — '}
                          {review.donor_b ? `${review.donor_b.email || 'no email'} · ${review.donor_b.phone || 'no phone'}` : 'Donor B details unavailable'}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={() => {
                          const reason = window.prompt('Why are these different donors? (optional)') || 'Different donors';
                          dismiss.mutate({ review, reason });
                        }} disabled={dismiss.isPending}>Dismiss</Button>
                        <Button size="sm" onClick={() => setMergeReview(review)} disabled={!review.donor_a || !review.donor_b}>Review & merge</Button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(review.evidence || []).map((ev, i) => (
                        <Badge key={i} className="bg-secondary text-secondary-foreground">{ev.label}: {ev.value}</Badge>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs">
                      <Link to={`/donors/${review.donor_a_id}`} className="text-primary hover:underline">Open {review.donor_a_name || 'first donor'}</Link>
                      <Link to={`/donors/${review.donor_b_id}`} className="text-primary hover:underline">Open {review.donor_b_name || 'second donor'}</Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {closedReviews.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Previously dismissed or merged matches</h3>
              <div className="rounded-md border divide-y">
                {closedReviews.slice(0, 25).map((review) => (
                  <div key={review.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span>{review.donor_a_name} vs {review.donor_b_name}</span>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-muted text-muted-foreground">{review.status}</Badge>
                      {review.dismissal_reason && <span className="text-xs text-muted-foreground">{review.dismissal_reason}</span>}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Dismissed pairs are not shown again unless new matching evidence is found.</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="archived" className="space-y-3">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => setExportArchivedOpen(true)}>
              <Archive className="w-3.5 h-3.5 mr-1" /> Export archived donors
            </Button>
          </div>
          {archivedQuery.isLoading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">Loading archived donors…</div>
          ) : archivedDonors.length === 0 ? (
            <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No archived donors.</CardContent></Card>
          ) : (
            <>
              <div className="rounded-md border divide-y">
                {archivedDonors.map((donor) => (
                  <div key={donor.id} className="flex flex-wrap items-start justify-between gap-3 p-3 text-sm">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/donors/${donor.id}`} className="font-medium text-primary hover:underline">{donorName(donor) || 'Unnamed donor'}</Link>
                        {donor.merged_into_id && <Badge className="bg-muted text-muted-foreground">Merged into {donor.merged_into_name || 'another donor'}</Badge>}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Archived {donor.archived_at ? moment(donor.archived_at).format('MMM D, YYYY') : '—'}
                        {donor.archived_by_name ? ` by ${donor.archived_by_name}` : ''}
                        {donor.archive_reason ? ` · ${donor.archive_reason}` : ''}
                      </div>
                    </div>
                    {!donor.merged_into_id && (
                      <Button variant="outline" size="sm" onClick={() => {
                        const reason = window.prompt('Reason for restoring this donor (optional)') || 'Restored from archive';
                        restore.mutate({ donor, reason });
                      }} disabled={restore.isPending}>
                        <RotateCcw className="w-3.5 h-3.5 mr-1" /> Restore
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              {archivedQuery.hasNextPage && (
                <div className="flex justify-center">
                  <Button variant="outline" size="sm" onClick={() => archivedQuery.fetchNextPage()} disabled={archivedQuery.isFetchingNextPage}>
                    {archivedQuery.isFetchingNextPage ? 'Loading…' : 'Load more archived donors'}
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="reconciliation" className="space-y-3">
          {(unreconciledQuery.data || []).length === 0 ? (
            <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No donors with imported historical giving awaiting reconciliation.</CardContent></Card>
          ) : (
            <div className="rounded-md border divide-y">
              {(unreconciledQuery.data || []).map((donor) => (
                <div key={donor.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                  <div>
                    <Link to={`/donors/${donor.id}`} className="font-medium text-primary hover:underline">{donorName(donor) || 'Unnamed donor'}</Link>
                    <div className="text-xs text-muted-foreground">
                      Imported total: ${Number(donor.imported_total ?? donor.historical_total ?? 0).toFixed(2)} · Recorded gifts: ${Number(donor.recorded_total || 0).toFixed(2)}
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setReconcileDonor(donor)}>Reconcile</Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="preferences" className="space-y-4">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="text-sm font-semibold">Find a donor to manage communication preferences</div>
              <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input className="pl-9" placeholder="Search donor name, organization, email or phone" value={donorSearch} onChange={(e) => setDonorSearch(e.target.value)} />
              </div>
              {donorSearchTerm.length >= 2 && (
                <div className="rounded-md border divide-y">
                  {donorSearchQuery.isLoading ? (
                    <div className="p-3 text-sm text-muted-foreground">Searching…</div>
                  ) : (donorSearchQuery.data || []).length === 0 ? (
                    <div className="p-3 text-sm text-muted-foreground">No donors match this search.</div>
                  ) : (donorSearchQuery.data || []).map((donor) => (
                    <div key={donor.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                      <div>
                        <div className="font-medium">{donorName(donor) || 'Unnamed donor'}</div>
                        <div className="text-xs text-muted-foreground">{donor.email || 'no email'} · {donor.phone || 'no phone'}</div>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => setConsentDonor(donor)}>Manage preferences</Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div>
            <h3 className="text-sm font-semibold mb-2">Recent consent and preference changes</h3>
            {(recentConsentsQuery.data || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No consent records yet.</p>
            ) : (
              <div className="rounded-md border divide-y">
                {(recentConsentsQuery.data || []).map((c) => (
                  <div key={c.id} className="p-3 text-sm flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-medium">{c.donor_name || 'Donor'}</span>
                      <span className="text-muted-foreground"> · {c.channel === 'all' ? 'all channels' : c.channel} · {c.purpose === 'all' ? 'all purposes' : String(c.purpose || '').replace(/_/g, ' ')}</span>
                      {c.source && <div className="text-xs text-muted-foreground">Source: {c.source}{c.recorded_by_name ? ` · ${c.recorded_by_name}` : ''}</div>}
                    </div>
                    <Badge className={c.status === 'withdrawn' ? 'bg-rose-100 text-rose-700' : c.status === 'express' ? 'bg-emerald-100 text-emerald-700' : c.status === 'implied' ? 'bg-blue-100 text-blue-700' : 'bg-muted text-muted-foreground'}>
                      {String(c.status || 'unknown').replace(/_/g, ' ')}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <DonorMergeDialog
        open={!!mergeReview}
        onOpenChange={(open) => { if (!open) setMergeReview(null); }}
        review={mergeReview}
        onMerged={() => {
          setMergeReview(null);
          qc.invalidateQueries({ queryKey: ['donor-admin', 'duplicates'] });
          qc.invalidateQueries({ queryKey: ['donor-admin', 'quality'] });
        }}
      />
      <DonorConsentDialog open={!!consentDonor} onOpenChange={(open) => { if (!open) setConsentDonor(null); }} donor={consentDonor} />
      <DonorReconciliationDialog open={!!reconcileDonor} onOpenChange={(open) => { if (!open) setReconcileDonor(null); }} donor={reconcileDonor} />
      <DonorIntelligenceConfigDialog open={configOpen} onOpenChange={setConfigOpen} />
      <DonorExportDialog
        open={exportArchivedOpen}
        onOpenChange={setExportArchivedOpen}
        selection={{ type: 'archived', description: 'Archived donor records' }}
      />
    </div>
  );
}