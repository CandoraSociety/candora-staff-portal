import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search } from 'lucide-react';
import { buildDonorQuery } from '@/lib/donorQuery';

export default function DonorGroupAddMembersDialog({ open, onOpenChange, groupId, existingIds = [] }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState([]);

  const { data: donors = [], isLoading } = useQuery({
    queryKey: ['donor-group-add-search', search],
    enabled: open,
    queryFn: async () => {
      const page = await base44.entities.Donor.filter(buildDonorQuery({ search }), { sort: 'last_name', limit: 25 });
      return Array.isArray(page) ? page : (page?.items || []);
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const res = await base44.functions.invoke('donorGroups', { action: 'addMembers', group_id: groupId, donor_ids: selected });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
      qc.invalidateQueries({ queryKey: ['donor-groups', 'detail', groupId] });
      setSelected([]);
      onOpenChange(false);
    },
  });

  const toggle = (id) => setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  const already = new Set(existingIds);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Add donors to manual group</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search donor name, organization, email or tag" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="max-h-80 overflow-y-auto rounded-md border divide-y">
            {isLoading ? (
              <div className="p-6 text-center text-sm text-muted-foreground">Searching donors…</div>
            ) : donors.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">No donors match this search.</div>
            ) : donors.map((d) => {
              const isAlready = already.has(d.id);
              return (
                <label key={d.id} className={`flex items-center gap-3 p-3 text-sm ${isAlready ? 'opacity-50' : 'cursor-pointer hover:bg-muted/40'}`}>
                  <Checkbox checked={isAlready || selected.includes(d.id)} disabled={isAlready} onCheckedChange={() => toggle(d.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{[d.first_name, d.last_name].filter(Boolean).join(' ') || d.organization}</span>
                    <span className="block text-xs text-muted-foreground">{d.organization || d.email || d.phone || '—'}</span>
                  </span>
                  {isAlready && <span className="text-xs text-muted-foreground">Already in group</span>}
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={() => add.mutate()} disabled={selected.length === 0 || add.isPending}>
              {add.isPending ? 'Adding…' : `Add ${selected.length || ''} donor${selected.length === 1 ? '' : 's'}`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}