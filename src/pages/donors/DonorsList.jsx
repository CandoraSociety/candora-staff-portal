import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Search, Users, HandCoins, TrendingUp, Repeat, Download, Mail, MessageSquare } from 'lucide-react';
import DonorDialog from '@/components/donors/DonorDialog';
import DonorMessageDialog from '@/components/donors/DonorMessageDialog';
import DonorExportDialog from '@/components/donors/DonorExportDialog';
import DonorDeleteDialog from '@/components/donors/DonorDeleteDialog';
import DonorsTable from '@/components/donors/DonorsTable';
import { GIVING_LEVELS, DONOR_TYPES, formatMoney, donorName } from '@/lib/donorConstants';
import { buildGivingStats, donorIsActive } from '@/lib/donorGivingStats';
import { fetchAllDonations } from '@/lib/donorDonations';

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
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('all');
  const [type, setType] = useState('all');
  const [activity, setActivity] = useState('all');
  const [sort, setSort] = useState({ key: 'total', dir: 'desc' });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [messageChannel, setMessageChannel] = useState(null);

  const { data: donors = [], isLoading } = useQuery({
    queryKey: ['donors'],
    queryFn: () => base44.entities.Donor.list('-created_date', 500),
  });
  const { data: donations = [] } = useQuery({
    queryKey: ['donations'],
    queryFn: fetchAllDonations,
  });

  const stats = useMemo(() => buildGivingStats(donations), [donations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return donors.filter((d) => {
      const s = stats[d.id];
      const haystack = [d.first_name, d.last_name, d.organization, d.email, d.phone, d.city, ...(d.tags || [])]
        .filter(Boolean).join(' ').toLowerCase();
      if (q && !haystack.includes(q)) return false;
      if (level !== 'all' && d.giving_level !== level) return false;
      if (type !== 'all' && d.donor_type !== type) return false;
      if (activity === 'active' && !donorIsActive(d, s)) return false;
      if (activity === 'lapsed' && donorIsActive(d, s)) return false;
      if (activity === 'never' && (s?.count || 0) > 0) return false;
      if (activity === 'needs_review' && !d.needs_review) return false;
      return true;
    });
  }, [donors, stats, search, level, type, activity]);

  const sorted = useMemo(() => {
    const value = (d) => {
      const s = stats[d.id] || {};
      switch (sort.key) {
        case 'name': return ([d.first_name, d.last_name].filter(Boolean).join(' ') || d.organization || '').toLowerCase();
        case 'type': return d.donor_type || '';
        case 'level': return d.giving_level || '';
        case 'count': return s.count || 0;
        case 'total': return Number(s.total) || 0;
        case 'thisYear': return s.thisYear || 0;
        case 'lastDate': return s.lastDate || '';
        default: return 0;
      }
    };
    return [...filtered].sort((a, b) => {
      const av = value(a); const bv = value(b);
      if (av === bv) return 0;
      const cmp = av > bv ? 1 : -1;
      return sort.dir === 'asc' ? cmp : -cmp;
    });
  }, [filtered, stats, sort]);

  const onSort = (key) => setSort((prev) => (
    prev.key === key
      ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
      : { key, dir: key === 'name' || key === 'type' || key === 'level' ? 'asc' : 'desc' }
  ));

  // Donors added from the imported list who still need a decision, with a usable email
  const reviewDonors = useMemo(
    () => donors.filter((d) => d.needs_review && d.email && !d.do_not_contact),
    [donors]
  );

  const exportReviewEmails = () => {
    const esc = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
    const rows = [
      'Email,First name,Last name',
      ...reviewDonors.map((d) => [esc(d.email), esc(d.first_name), esc(d.last_name)].join(',')),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'review-donor-emails.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const totals = useMemo(() => {
    const lifetime = filtered.reduce((sum, d) => sum + (Number(stats[d.id]?.total) || 0), 0);
    const active = filtered.filter((d) => donorIsActive(d, stats[d.id])).length;
    const recurring = filtered.filter((d) => d.giving_level === 'recurring').length;
    return { lifetime, active, recurring };
  }, [filtered, stats]);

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
          <Button variant="outline" onClick={() => setMessageChannel('email')} disabled={sorted.length === 0}>
            <Mail className="w-4 h-4 mr-2" /> Send email
          </Button>
          <Button variant="outline" onClick={() => setMessageChannel('text')} disabled={sorted.length === 0}>
            <MessageSquare className="w-4 h-4 mr-2" /> Send text
          </Button>
          {reviewDonors.length > 0 && (
            <Button variant="outline" onClick={exportReviewEmails} title="Emails of donors highlighted for review, excluding do-not-contact">
              <Download className="w-4 h-4 mr-2" /> Export review emails ({reviewDonors.length})
            </Button>
          )}
          <Button variant="outline" onClick={() => setExportOpen(true)} disabled={sorted.length === 0}>
            <Download className="w-4 h-4 mr-2" /> Download list
          </Button>
          <Button onClick={() => { setEditing(null); setDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" /> Add donor
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Donors shown" value={filtered.length} icon={Users} />
        <Stat label="All-time giving" value={formatMoney(totals.lifetime)} icon={HandCoins} />
        <Stat label="Active (12 mo)" value={totals.active} icon={TrendingUp} />
        <Stat label="Recurring" value={totals.recurring} icon={Repeat} />
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search name, organization, email, phone or tag" value={search} onChange={(e) => setSearch(e.target.value)} />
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
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-16">
              <div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" />
            </div>
          ) : sorted.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground text-sm">No donors match this view.</div>
          ) : (
            <DonorsTable
              donors={sorted}
              stats={stats}
              sort={sort}
              onSort={onSort}
              onEdit={(donor) => { setEditing(donor); setDialogOpen(true); }}
              onDelete={(donor) => setDeleteTarget(donor)}
            />
          )}
        </CardContent>
      </Card>

      <DonorDialog open={dialogOpen} onOpenChange={setDialogOpen} donor={editing} />
      <DonorExportDialog open={exportOpen} onOpenChange={setExportOpen} donors={sorted} stats={stats} />
      <DonorMessageDialog
        open={!!messageChannel}
        onOpenChange={(open) => { if (!open) setMessageChannel(null); }}
        channel={messageChannel || 'email'}
        context="donors shown"
        donors={sorted.map((d) => ({
          id: d.id,
          name: donorName(d) || d.organization || '',
          email: d.email,
          phone: d.phone,
        }))}
      />
      <DonorDeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        donor={deleteTarget}
        giftCount={deleteTarget ? (stats[deleteTarget.id]?.count || 0) : 0}
      />
    </div>
  );
}