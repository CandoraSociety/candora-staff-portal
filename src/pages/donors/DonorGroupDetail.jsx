import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Download, Loader2, Mail, MessageSquare, Plus, Search } from 'lucide-react';
import DonorGroupMembersTable from '@/components/donors/DonorGroupMembersTable';
import DonorGroupAddMembersDialog from '@/components/donors/DonorGroupAddMembersDialog';
import DonorExportDialog from '@/components/donors/DonorExportDialog';
import DonorMessageDialog from '@/components/donors/DonorMessageDialog';
import { fetchGroupPage } from '@/lib/donorGroups';
import { formatMoney, donorName } from '@/lib/donorConstants';

const TYPE_BADGE = {
  system: 'bg-slate-100 text-slate-700',
  dynamic: 'bg-blue-100 text-blue-700',
  manual: 'bg-purple-100 text-purple-700',
};

export default function DonorGroupDetail() {
  const { groupId: rawGroupId } = useParams();
  const groupId = decodeURIComponent(rawGroupId || '');
  const qc = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('total_desc');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [messageChannel, setMessageChannel] = useState(null);
  const [bulkSelection, setBulkSelection] = useState(null);
  const [preparing, setPreparing] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => { setSelectedIds(new Set()); }, [search, sort, groupId]);

  const query = useInfiniteQuery({
    queryKey: ['donor-groups', 'detail', groupId, search, sort],
    queryFn: ({ pageParam }) => fetchGroupPage({ groupId, search, sort, cursor: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (last) => (last?.has_more && last?.next_cursor ? last.next_cursor : undefined),
  });

  const pages = query.data?.pages || [];
  const group = pages[0]?.group;
  const members = useMemo(() => pages.flatMap((p) => p.members || []), [pages]);
  const total = pages[pages.length - 1]?.total ?? pages[0]?.total ?? 0;
  const manual = group?.group_type === 'manual';

  const remove = useMutation({
    mutationFn: async (donor) => {
      const res = await base44.functions.invoke('donorGroups', { action: 'removeMembers', group_id: groupId, donor_ids: [donor.id] });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
      qc.invalidateQueries({ queryKey: ['donor-groups', 'detail', groupId] });
    },
  });

  const toggleSelect = (id) => setSelectedIds((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const selectAllLoaded = (checked) => setSelectedIds(checked ? new Set(members.map((d) => d.id)) : new Set());

  const prepareBulk = (kind) => {
    const selected = selectedIds.size > 0;
    const selection = selected
      ? { type: 'selected', donor_ids: Array.from(selectedIds), description: `${selectedIds.size} selected donors` }
      : { type: 'group', group_id: groupId, search, sort, description: group?.name || 'donor group' };
    setBulkSelection(selection);
    if (kind === 'email' || kind === 'text') setMessageChannel(kind);
    else setExportOpen(true);
  };

  if (query.isLoading && !group) {
    return <div className="p-6"><div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" /></div></div>;
  }

  if (query.isError && !group) {
    return (
      <div className="p-6">
        <Link to="/donors/groups" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-4"><ArrowLeft className="w-4 h-4" /> Back to groups</Link>
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground space-y-3">
            <p>The donor group could not be loaded.</p>
            <Button variant="outline" size="sm" onClick={() => query.refetch()}>Try again</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="p-6">
        <Link to="/donors/groups" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-4"><ArrowLeft className="w-4 h-4" /> Back to groups</Link>
        <Card><CardContent className="py-16 text-center text-muted-foreground">This donor group could not be found.</CardContent></Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5">
      <Link to="/donors/groups" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Back to donor groups</Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold font-display">{group.name}</h1>
            <Badge className={TYPE_BADGE[group.type] || TYPE_BADGE.system}>{group.type === 'system' ? 'System group' : group.type === 'dynamic' ? 'Dynamic group' : 'Manual group'}</Badge>
          </div>
          {group.description && <p className="text-sm text-muted-foreground max-w-3xl">{group.description}</p>}
          {group.criteria_summary && <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Criteria:</span> {group.criteria_summary}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {manual && <Button onClick={() => setAddOpen(true)}><Plus className="w-4 h-4 mr-2" /> Add donors</Button>}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card><CardContent className="p-4"><div className="text-xs uppercase tracking-wide text-muted-foreground">Donors in group</div><div className="text-2xl font-bold mt-1">{group.count || 0}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs uppercase tracking-wide text-muted-foreground">Lifetime recorded</div><div className="text-2xl font-bold mt-1">{formatMoney(group.total_recorded || 0)}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs uppercase tracking-wide text-muted-foreground">This year recorded</div><div className="text-2xl font-bold mt-1">{formatMoney(group.this_year_recorded || 0)}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs uppercase tracking-wide text-muted-foreground">Average lifetime</div><div className="text-2xl font-bold mt-1">{formatMoney(group.average_recorded || 0)}</div></CardContent></Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search within this group" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        </div>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="total_desc">Lifetime giving: high to low</SelectItem>
            <SelectItem value="total_asc">Lifetime giving: low to high</SelectItem>
            <SelectItem value="lastDate_desc">Most recent gift</SelectItem>
            <SelectItem value="name_asc">Donor name</SelectItem>
            <SelectItem value="count_desc">Gift count</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => prepareBulk('email')} disabled={total === 0 || !!preparing}>
          {preparing === 'email' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Mail className="w-4 h-4 mr-2" />} Send email
        </Button>
        <Button variant="outline" onClick={() => prepareBulk('text')} disabled={total === 0 || !!preparing}>
          {preparing === 'text' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <MessageSquare className="w-4 h-4 mr-2" />} Send text
        </Button>
        <Button variant="outline" onClick={() => prepareBulk('export')} disabled={total === 0 || !!preparing}>
          {preparing === 'export' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />} Download list
        </Button>
        {selectedIds.size > 0 && <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>Clear selection ({selectedIds.size})</Button>}
      </div>

      <Card>
        <CardContent className="p-0">
          {query.isLoading ? (
            <div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" /></div>
          ) : members.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">{search ? 'No donors in this group match this search.' : 'No donors currently belong to this group.'}</div>
          ) : (
            <>
              <DonorGroupMembersTable
                donors={members}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelect}
                onSelectAll={selectAllLoaded}
                manual={manual}
                onRemove={(d) => { if (window.confirm(`Remove ${donorName(d)} from this manual group?`)) remove.mutate(d); }}
              />
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t text-xs text-muted-foreground">
                <span>Showing {members.length} of {total} matching donor{total === 1 ? '' : 's'}</span>
                {query.hasNextPage && (
                  <Button variant="outline" size="sm" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
                    {query.isFetchingNextPage ? 'Loading…' : 'Load more donors'}
                  </Button>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <DonorGroupAddMembersDialog open={addOpen} onOpenChange={setAddOpen} groupId={groupId} existingIds={members.map((d) => d.id)} />
      <DonorExportDialog open={exportOpen} onOpenChange={setExportOpen} selection={bulkSelection} />
      <DonorMessageDialog
        open={!!messageChannel}
        onOpenChange={(open) => { if (!open) setMessageChannel(null); }}
        channel={messageChannel || 'email'}
        context={bulkSelection?.description || group.name}
        selection={bulkSelection}
      />
    </div>
  );
}