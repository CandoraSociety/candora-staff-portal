import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, Search, Settings2 } from 'lucide-react';
import DonorGroupCard from '@/components/donors/DonorGroupCard';
import DonorGroupDialog from '@/components/donors/DonorGroupDialog';
import DonorIntelligenceConfigDialog from '@/components/donors/DonorIntelligenceConfigDialog';

export default function DonorGroups() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [configOpen, setConfigOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['donor-groups', 'list'],
    queryFn: async () => {
      const res = await base44.functions.invoke('donorGroups', { action: 'list' });
      return res.data;
    },
  });

  const duplicate = useMutation({
    mutationFn: async (group) => {
      const res = await base44.functions.invoke('donorGroups', { action: 'duplicate', group_id: group.id, name: `${group.name} copy` });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
      qc.invalidateQueries({ queryKey: ['donor', 'groups'] });
    },
  });

  const remove = useMutation({
    mutationFn: async (group) => {
      const res = await base44.functions.invoke('donorGroups', { action: 'delete', group_id: group.id });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
      qc.invalidateQueries({ queryKey: ['donor', 'groups'] });
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const keep = (g) => !q || [g.name, g.description, g.criteria_summary].filter(Boolean).join(' ').toLowerCase().includes(q);
    return {
      system: (data?.system || []).filter(keep),
      custom: (data?.custom || []).filter(keep),
    };
  }, [data, search]);

  if (isError) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="py-16 text-center text-sm text-muted-foreground space-y-3">
            <p>The donor groups could not be loaded.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>Try again</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading || !data) {
    return <div className="p-6"><div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" /></div></div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display">Donor Groups</h1>
          <p className="text-sm text-muted-foreground">Automatic system segments, dynamic custom groups and manual groups. Membership is calculated from donor records; no donor records are duplicated.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setConfigOpen(true)}><Settings2 className="w-4 h-4 mr-2" /> Rules & configuration</Button>
          <Button onClick={() => { setEditing(null); setDialogOpen(true); }}><Plus className="w-4 h-4 mr-2" /> New group</Button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search groups or criteria" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">System groups</h2>
            <p className="text-xs text-muted-foreground">Protected automatic groups based on Stage 2 classifications, giving behaviour and retention signals.</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.system.map((group) => <DonorGroupCard key={group.id} group={group} />)}
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Custom groups</h2>
          <p className="text-xs text-muted-foreground">Dynamic groups update automatically. Manual groups are maintained explicitly by staff.</p>
        </div>
        {filtered.custom.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No custom groups yet. Create a dynamic or manual group to organize donor work.</CardContent></Card>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {filtered.custom.map((group) => (
              <DonorGroupCard
                key={group.id}
                group={group}
                onEdit={(g) => { setEditing(g); setDialogOpen(true); }}
                onDuplicate={(g) => duplicate.mutate(g)}
                onDelete={(g) => { if (window.confirm(`Delete the custom group “${g.name}”? Donor records will not be affected.`)) remove.mutate(g); }}
              />
            ))}
          </div>
        )}
      </section>

      <DonorGroupDialog open={dialogOpen} onOpenChange={setDialogOpen} group={editing} criteriaFields={data.criteria_fields || []} />
      <DonorIntelligenceConfigDialog open={configOpen} onOpenChange={setConfigOpen} />
    </div>
  );
}