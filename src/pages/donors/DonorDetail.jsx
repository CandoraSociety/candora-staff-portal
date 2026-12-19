import React, { useState } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowLeft, Plus, Pencil, UserX, UserCheck, Archive, RotateCcw } from 'lucide-react';
import DonorDialog from '@/components/donors/DonorDialog';
import DonationDialog from '@/components/donors/DonationDialog';
import DonorClassificationBadges from '@/components/donors/DonorClassificationBadges';
import DonorProfileSummary from '@/components/donors/DonorProfileSummary';
import DonorGivingSection from '@/components/donors/DonorGivingSection';
import DonorContactsSection from '@/components/donors/DonorContactsSection';
import DonorRelationshipsSection from '@/components/donors/DonorRelationshipsSection';
import DonorInterestsSection from '@/components/donors/DonorInterestsSection';
import DonorNotesSection from '@/components/donors/DonorNotesSection';
import DonorTasksSection from '@/components/donors/DonorTasksSection';
import DonorActivityTimeline from '@/components/donors/DonorActivityTimeline';
import DonorCommunicationsSection from '@/components/donors/DonorCommunicationsSection';
import { donorName } from '@/lib/donorConstants';
import { receivedFinancialGiftQuery } from '@/lib/donationMath';

const GIFTS_PAGE_SIZE = 100;

export default function DonorDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [tab, setTab] = useState('summary');
  const [donorOpen, setDonorOpen] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [editingGift, setEditingGift] = useState(null);

  const { data: donor, isLoading, isError, refetch } = useQuery({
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

  const { data: openTasks = [] } = useQuery({
    queryKey: ['donor', 'open-tasks', id],
    queryFn: () => base44.entities.DonorTask.filter({ donor_id: id, status: 'open' }, { sort: 'due_date', limit: 20 }),
    enabled: !!id,
  });

  const { data: openTaskCount = 0 } = useQuery({
    queryKey: ['donor', 'open-task-count', id],
    queryFn: () => base44.entities.DonorTask.count({ donor_id: id, status: 'open' }),
    enabled: !!id,
  });

  const { data: campaignRows = [] } = useQuery({
    queryKey: ['donor', 'campaign-participation', id],
    enabled: !!id,
    queryFn: async () => {
      const agg = await base44.entities.Donation.aggregate({
        query: receivedFinancialGiftQuery({ donor_id: id }),
        groupBy: 'campaign_name',
        sum: ['amount'],
      });
      return (agg?.rows || [])
        .map((row) => ({
          campaign_name: row.campaign_name || 'General giving',
          total: Number(row.sum_amount) || 0,
        }))
        .filter((row) => row.total > 0)
        .sort((a, b) => b.total - a.total);
    },
  });

  const removeGift = useMutation({
    mutationFn: async (gift) => {
      const res = await base44.functions.invoke('donorGift', { action: 'delete', donation_id: gift.id });
      return res.data;
    },
    onSuccess: (data) => {
      if (data?.summary_sync === 'failed') {
        window.alert('The gift was deleted, but the donor summary could not be updated automatically. An administrator has been notified and the nightly check will repair it.');
      }
      qc.invalidateQueries({ queryKey: ['donations'] });
      qc.invalidateQueries({ queryKey: ['donor', id] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', id] });
      qc.invalidateQueries({ queryKey: ['donor', 'campaign-participation', id] });
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donor-recommendations', id] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
      qc.invalidateQueries({ queryKey: ['donor', 'overview'] });
    },
  });

  const markReviewed = useMutation({
    mutationFn: () => base44.entities.Donor.update(id, { needs_review: false }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', id] });
      qc.invalidateQueries({ queryKey: ['donors'] });
    },
  });

  const archiveToggle = useMutation({
    mutationFn: async ({ restore, reason }) => {
      const res = await base44.functions.invoke('donorAdmin', {
        action: restore ? 'restore' : 'archive',
        donor_id: id,
        reason,
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', id] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', id] });
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
      qc.invalidateQueries({ queryKey: ['donor-admin'] });
    },
  });

  const toggleContact = useMutation({
    mutationFn: async () => {
      const res = await base44.functions.invoke('donorAdmin', {
        action: 'setDoNotContact',
        donor_id: id,
        do_not_contact: !donor?.do_not_contact,
        reason: !donor?.do_not_contact ? 'Set from donor profile' : 'Cleared from donor profile',
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', id] });
      qc.invalidateQueries({ queryKey: ['donor', 'consents', id] });
      qc.invalidateQueries({ queryKey: ['donor', 'activity', id] });
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6">
        <Link to="/donors/list" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 mb-4">
          <ArrowLeft className="w-4 h-4" /> Back to donors
        </Link>
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground space-y-3">
            <p>The donor profile could not be loaded.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>Try again</Button>
          </CardContent>
        </Card>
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

  return (
    <div className="p-6 space-y-5">
      <Link to="/donors/list" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1">
        <ArrowLeft className="w-4 h-4" /> Back to all donors
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold font-display">{donorName(donor)}</h1>
          <DonorClassificationBadges donor={donor} limit={6} />
          {donor.do_not_contact && <Badge className="bg-rose-100 text-rose-700">Do not contact</Badge>}
          {donor.archived && <Badge className="bg-slate-200 text-slate-700">Archived</Badge>}
          {donor.merged_into_id && (
            <Badge className="bg-muted text-muted-foreground">
              Merged into <Link className="underline ml-1" to={`/donors/${donor.merged_into_id}`}>{donor.merged_into_name || 'surviving donor'}</Link>
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => toggleContact.mutate()} disabled={toggleContact.isPending}>
            {donor.do_not_contact
              ? <><UserCheck className="w-4 h-4 mr-2" /> Allow contact</>
              : <><UserX className="w-4 h-4 mr-2" /> Do not contact</>}
          </Button>
          <Button variant="outline" onClick={() => setDonorOpen(true)}><Pencil className="w-4 h-4 mr-2" /> Edit</Button>
          {!donor.merged_into_id && (
            <Button
              variant="outline"
              onClick={() => {
                const restore = donor.archived === true;
                const reason = window.prompt(restore ? 'Reason for restoring this donor (optional)' : 'Reason for archiving this donor (optional)') || (restore ? 'Restored from archive' : 'Archived from donor profile');
                archiveToggle.mutate({ restore, reason });
              }}
              disabled={archiveToggle.isPending}
            >
              {donor.archived ? <><RotateCcw className="w-4 h-4 mr-2" /> Restore</> : <><Archive className="w-4 h-4 mr-2" /> Archive</>}
            </Button>
          )}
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

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="flex w-full justify-start overflow-x-auto">
          <TabsTrigger value="summary">Summary</TabsTrigger>
          <TabsTrigger value="giving">Giving</TabsTrigger>
          <TabsTrigger value="relationships">Relationships</TabsTrigger>
          <TabsTrigger value="notes">Notes</TabsTrigger>
          <TabsTrigger value="communications">Communications</TabsTrigger>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="summary">
          <DonorProfileSummary donor={donor} openTasks={openTasks} openTaskCount={openTaskCount} />
        </TabsContent>

        <TabsContent value="giving">
          <DonorGivingSection
            donor={donor}
            gifts={gifts}
            giftsQuery={giftsQuery}
            campaignRows={campaignRows}
            onEditGift={(gift) => { setEditingGift(gift); setGiftOpen(true); }}
            onDeleteGift={(gift) => { if (window.confirm('Delete this gift?')) removeGift.mutate(gift); }}
          />
        </TabsContent>

        <TabsContent value="relationships" className="space-y-6">
          <DonorContactsSection donorId={donor.id} />
          <DonorRelationshipsSection donorId={donor.id} />
          <DonorInterestsSection donorId={donor.id} inferred={campaignRows} />
        </TabsContent>

        <TabsContent value="notes">
          <DonorNotesSection donorId={donor.id} />
        </TabsContent>

        <TabsContent value="communications">
          <DonorCommunicationsSection donor={donor} />
        </TabsContent>

        <TabsContent value="tasks">
          <DonorTasksSection donorId={donor.id} donorName={donorName(donor)} />
        </TabsContent>

        <TabsContent value="activity">
          <DonorActivityTimeline donor={donor} />
        </TabsContent>
      </Tabs>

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