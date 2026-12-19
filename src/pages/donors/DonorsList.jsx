import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Search, Users, HandCoins, TrendingUp, Repeat, Download, Mail, MessageSquare, Loader2 } from 'lucide-react';
import DonorDialog from '@/components/donors/DonorDialog';
import DonorMessageDialog from '@/components/donors/DonorMessageDialog';
import DonorExportDialog from '@/components/donors/DonorExportDialog';
import DonorsTable from '@/components/donors/DonorsTable';
import { GIVING_LEVELS, DONOR_TYPES, formatMoney, donorName } from '@/lib/donorConstants';
import { DONORS_PAGE_SIZE, buildDonorQuery, buildDonorSort, classificationCondition, withDonorCondition, describeDonorView } from '@/lib/donorQuery';
import { CLASSIFICATION_FILTERS } from '@/lib/donorClassification';

const Stat = ({ label, value, icon: Icon }) => (
  <Card>
    <CardContent className="p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
        <Icon className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="mt-1.5 text-xl font-bold font-display">{value}</div>
    </CardContent>
  </Card>
);

export default function DonorsList() {
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const initialClassification = searchParams.get('classification') || 'all';
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [level, setLevel] = useState('all');
  const [type, setType] = useState('all');
  const [activity, setActivity] = useState('all');
  const [classification, setClassification] = useState(initialClassification);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [sort, setSort] = useState({ key: 'total', dir: 'desc' });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [messageChannel, setMessageChannel] = useState(null);
  const [bulkSelection, setBulkSelection] = useState(null);
  const [preparing, setPreparing] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [search, level, type, activity, classification]);

  const qc = useQueryClient();

  // Year-rollover refresh is handled by the scheduled Daily Donor Integrity
  // Check workflow, so opening the list never triggers a database-wide recalculation.

  const query = useMemo(
    () => buildDonorQuery({ search, level, type, activity, classification }),
    [search, level, type, activity, classification]
  );
  const sortStr = useMemo(() => buildDonorSort(sort), [sort]);

  const listQuery = useInfiniteQuery({
    queryKey: ['donors', 'list', query, sortStr],
    queryFn: ({ pageParam }) => base44.entities.Donor.filter(query, {
      sort: sortStr,
      limit: DONORS_PAGE_SIZE,
      ...(pageParam ? { cursor: pageParam } : {}),
    }),
    initialPageParam: undefined,
    getNextPageParam: (last) => (last?.has_more && last?.next_cursor ? last.next_cursor : undefined),
  });

  const donors = useMemo(
    () => (listQuery.data?.pages || []).flatMap((p) => (Array.isArray(p) ? p : (p.items || []))),
    [listQuery.data]
  );

  // Summary cards describe the whole filtered set, not just the loaded page.
  const statsQuery = useQuery({
    queryKey: ['donors', 'stats', search, level, type, activity, classification],
    queryFn: async () => {
      const [shown, agg, active, recurring] = await Promise.all([
        base44.entities.Donor.count(query),
        base44.entities.Donor.aggregate({ query, sum: ['recorded_total'] }),
        base44.entities.Donor.count(withDonorCondition(query, classificationCondition('active'))),
        base44.entities.Donor.count(withDonorCondition(query, classificationCondition('recurring'))),
      ]);
      const row = agg?.rows?.[0] || {};
      return { shown, lifetime: Number(row.sum_recorded_total) || 0, active, recurring };
    },
  });
  const totals = statsQuery.data || { shown: 0, lifetime: 0, active: 0, recurring: 0 };

  const donorIds = useMemo(() => donors.map((d) => d.id), [donors]);
  const { data: openTaskCounts = {} } = useQuery({
    queryKey: ['donor', 'open-task-counts', donorIds.join(',')],
    enabled: donorIds.length > 0,
    queryFn: async () => {
      const tasks = await base44.entities.DonorTask.filter(
        { donor_id: { $in: donorIds }, status: 'open' },
        { limit: 500 }
      );
      return (tasks || []).reduce((acc, task) => {
        acc[task.donor_id] = (acc[task.donor_id] || 0) + 1;
        return acc;
      }, {});
    },
  });

  const toggleContact = useMutation({
    mutationFn: async (donor) => {
      const res = await base44.functions.invoke('donorAdmin', {
        action: 'setDoNotContact',
        donor_id: donor.id,
        do_not_contact: !donor.do_not_contact,
        reason: !donor.do_not_contact ? 'Set from donor list' : 'Cleared from donor list',
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
    },
  });

  const onSort = (key) => setSort((prev) => (
    prev.key === key
      ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
      : { key, dir: key === 'name' || key === 'type' || key === 'level' ? 'asc' : 'desc' }
  ));

  // Bulk message and export act on the complete intended selection. The
  // selection is resolved server-side so it is not limited to the loaded page.
  const prepareBulk = (kind) => {
    const selected = selectedIds.size > 0;
    const selection = selected
      ? { type: 'selected', donor_ids: Array.from(selectedIds), description: `${selectedIds.size} selected donors` }
      : {
          type: 'filtered',
          filters: { search, level, type, activity, classification },
          description: describeDonorView({ search, level, type, activity, classification }),
        };
    setBulkSelection(selection);
    if (kind === 'email' || kind === 'text') setMessageChannel(kind);
    else setExportOpen(true);
  };

  const toggleSelect = (id) => setSelectedIds((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const selectAllLoaded = (checked) => setSelectedIds(checked ? new Set(donors.map((d) => d.id)) : new Set());

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display">Donor database</h1>
          <p className="text-sm text-muted-foreground">
            Every donor on file with their giving history — click a donor to open their full profile and gifts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => prepareBulk('email')} disabled={totals.shown === 0 || !!preparing}>
            {preparing === 'email' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Mail className="w-4 h-4 mr-2" />} Send email
          </Button>
          <Button variant="outline" onClick={() => prepareBulk('text')} disabled={totals.shown === 0 || !!preparing}>
            {preparing === 'text' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <MessageSquare className="w-4 h-4 mr-2" />} Send text
          </Button>
          <Button variant="outline" onClick={() => prepareBulk('export')} disabled={totals.shown === 0 || !!preparing}>
            {preparing === 'export' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />} Download list
          </Button>
          <Button onClick={() => { setEditing(null); setDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" /> Add donor
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Donors shown" value={totals.shown} icon={Users} />
        <Stat label="All-time giving" value={formatMoney(totals.lifetime)} icon={HandCoins} />
        <Stat label="Active (12 mo)" value={totals.active} icon={TrendingUp} />
        <Stat label="Recurring" value={totals.recurring} icon={Repeat} />
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search name, organization, email, phone or tag" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        </div>
        <Select value={level} onValueChange={setLevel}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All levels</SelectItem>
            {Object.entries(GIVING_LEVELS).map(([value, meta]) => (
              <SelectItem key={value} value={value}>{meta.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {DONOR_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={activity} onValueChange={setActivity}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any activity</SelectItem>
            <SelectItem value="active">Gave in last 12 months</SelectItem>
            <SelectItem value="lapsed">No gift in 12 months</SelectItem>
            <SelectItem value="never">Never gave</SelectItem>
            <SelectItem value="needs_review">Needs review</SelectItem>
          </SelectContent>
        </Select>
        <Select value={classification} onValueChange={setClassification}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            {CLASSIFICATION_FILTERS.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedIds.size > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>
            Clear selection ({selectedIds.size})
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {listQuery.isLoading ? (
            <div className="flex justify-center py-16">
              <div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" />
            </div>
          ) : listQuery.isError ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              <p>The donor list could not be loaded.</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => listQuery.refetch()}>Try again</Button>
            </div>
          ) : donors.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground text-sm">No donors match this view.</div>
          ) : (
            <>
              <DonorsTable
                donors={donors}
                sort={sort}
                onSort={onSort}
                onEdit={(donor) => { setEditing(donor); setDialogOpen(true); }}
                onToggleContact={(donor) => toggleContact.mutate(donor)}
                openTaskCounts={openTaskCounts}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelect}
                onSelectAll={selectAllLoaded}
              />
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t text-xs text-muted-foreground">
                <span>
                  Showing {donors.length} of {totals.shown} matching donor{totals.shown === 1 ? '' : 's'}
                </span>
                {listQuery.hasNextPage && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => listQuery.fetchNextPage()}
                    disabled={listQuery.isFetchingNextPage}
                  >
                    {listQuery.isFetchingNextPage ? 'Loading…' : 'Load more donors'}
                  </Button>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <DonorDialog open={dialogOpen} onOpenChange={setDialogOpen} donor={editing} />
      <DonorExportDialog open={exportOpen} onOpenChange={setExportOpen} selection={bulkSelection} />
      <DonorMessageDialog
        open={!!messageChannel}
        onOpenChange={(open) => { if (!open) setMessageChannel(null); }}
        channel={messageChannel || 'email'}
        context={bulkSelection?.description || ''}
        selection={bulkSelection}
      />
    </div>
  );
}