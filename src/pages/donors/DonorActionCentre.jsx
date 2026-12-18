import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search } from 'lucide-react';
import DonorActionItem from '@/components/donors/DonorActionItem';
import { loadDonorActionItems } from '@/lib/donorActionCentre';
import { addDays, orgToday } from '@/lib/orgDate';

const RETENTION_RULES = new Set(['reconnect_approaching_lapse', 'reengage_recently_lapsed', 'acknowledge_resumed_giving', 'follow_up_pattern_change']);
const DEVELOPMENT_RULES = new Set(['follow_up_prospect', 'develop_major_donor', 'share_interest_information']);
const STEWARDSHIP_RULES = new Set(['welcome_new_donor', 'thank_first_time_donor', 'acknowledge_significant_gift', 'recognize_giving_milestone', 'recognize_recurring_donor']);
const RELATIONSHIP_RULES = new Set(['follow_up_relationship_commitment']);

function actionType(item) {
  if (item.kind === 'task' && (item.source === 'manual' || !item.rule_key)) return 'manual';
  if (RETENTION_RULES.has(item.rule_key)) return 'retention';
  if (DEVELOPMENT_RULES.has(item.rule_key)) return 'development';
  if (STEWARDSHIP_RULES.has(item.rule_key)) return 'stewardship';
  if (RELATIONSHIP_RULES.has(item.rule_key)) return 'relationship';
  return 'other';
}

const TYPE_LABELS = {
  manual: 'Manual task',
  retention: 'Retention',
  development: 'Development',
  stewardship: 'Stewardship',
  relationship: 'Relationship',
  other: 'Other',
};

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'upcoming', label: 'Upcoming (14 days)' },
  { value: 'deferred', label: 'Deferred' },
  { value: 'completed', label: 'Completed' },
  { value: 'dismissed', label: 'Dismissed' },
  { value: 'all', label: 'All' },
];

export default function DonorActionCentre() {
  const [searchParams] = useSearchParams();
  const initialStatus = searchParams.get('status') || searchParams.get('filter') || 'active';
  const [status, setStatus] = useState(STATUS_OPTIONS.some((s) => s.value === initialStatus) ? initialStatus : 'active');
  const [priority, setPriority] = useState(searchParams.get('priority') || 'all');
  const [type, setType] = useState(searchParams.get('type') || 'all');
  const [assigned, setAssigned] = useState(searchParams.get('assigned') || 'all');
  const [classification, setClassification] = useState(searchParams.get('classification') || 'all');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const today = orgToday();
  const soon = addDays(today, 14);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['donor-actions', 'items'],
    queryFn: loadDonorActionItems,
  });

  const staffOptions = useMemo(() => {
    const names = new Set(items.map((i) => i.assigned_to_name).filter(Boolean));
    return Array.from(names).sort();
  }, [items]);

  const counts = useMemo(() => ({
    active: items.filter((i) => ['open', 'accepted'].includes(i.status)).length,
    overdue: items.filter((i) => ['open', 'accepted'].includes(i.status) && i.due_date && i.due_date < today).length,
    upcoming: items.filter((i) => ['open', 'accepted'].includes(i.status) && i.due_date >= today && i.due_date <= soon).length,
    high: items.filter((i) => ['open', 'accepted', 'deferred'].includes(i.status) && i.priority === 'high').length,
    deferred: items.filter((i) => i.status === 'deferred').length,
  }), [items, today, soon]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const isActive = ['open', 'accepted'].includes(item.status);
      if (status === 'active' && !isActive) return false;
      if (status === 'overdue' && !(isActive && item.due_date && item.due_date < today)) return false;
      if (status === 'upcoming' && !(isActive && item.due_date >= today && item.due_date <= soon)) return false;
      if (status === 'deferred' && item.status !== 'deferred') return false;
      if (status === 'completed' && item.status !== 'completed') return false;
      if (status === 'dismissed' && !['dismissed', 'cancelled'].includes(item.status)) return false;
      if (priority !== 'all' && item.priority !== priority) return false;
      if (type !== 'all' && actionType(item) !== type) return false;
      if (assigned === 'unassigned' && item.assigned_to_name) return false;
      if (assigned !== 'all' && assigned !== 'unassigned' && item.assigned_to_name !== assigned) return false;
      if (classification !== 'all') {
        const [kind, value] = classification.split(':');
        if (kind === 'lifecycle' && item.donor_lifecycle !== value) return false;
        if (kind === 'characteristic' && !(item.donor_characteristics || []).includes(value)) return false;
      }
      if (q && ![item.title, item.donor_name, item.reason, item.supporting_info].filter(Boolean).join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, status, priority, type, assigned, classification, search, today, soon]);

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-2xl font-bold font-display">Action Centre</h1>
        <p className="text-sm text-muted-foreground">One workspace for donor follow-ups, stewardship recommendations and retention concerns. Accept a recommendation to turn it into a task, or act on it directly.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card><CardContent className="p-3"><div className="text-xs uppercase tracking-wide text-muted-foreground">Active</div><div className="text-xl font-bold">{counts.active}</div></CardContent></Card>
        <Card><CardContent className="p-3"><div className="text-xs uppercase tracking-wide text-muted-foreground">Overdue</div><div className="text-xl font-bold text-rose-700">{counts.overdue}</div></CardContent></Card>
        <Card><CardContent className="p-3"><div className="text-xs uppercase tracking-wide text-muted-foreground">Upcoming</div><div className="text-xl font-bold">{counts.upcoming}</div></CardContent></Card>
        <Card><CardContent className="p-3"><div className="text-xs uppercase tracking-wide text-muted-foreground">High priority</div><div className="text-xl font-bold">{counts.high}</div></CardContent></Card>
        <Card><CardContent className="p-3"><div className="text-xs uppercase tracking-wide text-muted-foreground">Deferred</div><div className="text-xl font-bold">{counts.deferred}</div></CardContent></Card>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search action, donor or reason" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>{STATUS_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={priority} onValueChange={setPriority}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All action types</SelectItem>
            {Object.entries(TYPE_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={assigned} onValueChange={setAssigned}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All staff</SelectItem>
            <SelectItem value="unassigned">Unassigned</SelectItem>
            {staffOptions.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={classification} onValueChange={setClassification}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All donor classifications</SelectItem>
            <SelectItem value="lifecycle:prospect">Prospect</SelectItem>
            <SelectItem value="lifecycle:new">New</SelectItem>
            <SelectItem value="lifecycle:active">Active</SelectItem>
            <SelectItem value="lifecycle:lapsed">Lapsed</SelectItem>
            <SelectItem value="lifecycle:inactive">Inactive</SelectItem>
            <SelectItem value="characteristic:recurring">Recurring</SelectItem>
            <SelectItem value="characteristic:major">Major</SelectItem>
            <SelectItem value="characteristic:returning">Returning</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-4">
          {isLoading ? (
            <div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" /></div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">No donor actions match this view.</div>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => <DonorActionItem key={`${item.kind}-${item.id}`} item={item} showDonor />)}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}