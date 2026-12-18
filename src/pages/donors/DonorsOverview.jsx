import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import moment from 'moment';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Users, HandCoins, AlertTriangle, ClipboardList, Sparkles, TrendingUp, ArrowRight, StickyNote, Activity } from 'lucide-react';
import { formatMoney } from '@/lib/donorConstants';
import { groupPath } from '@/lib/donorGroups';

const LIFECYCLE_LABELS = {
  prospect: 'Prospect',
  new: 'New',
  active: 'Active',
  lapsed: 'Lapsed',
  inactive: 'Inactive',
};

const CHARACTERISTIC_LABELS = {
  first_time: 'First-time',
  returning: 'Returning',
  recurring: 'Recurring',
  major: 'Major',
  historical: 'Historical',
  needs_review: 'Needs review',
};

const TREND_LABELS = {
  increasing: 'Increasing',
  declining: 'Declining',
  stable: 'Stable',
  insufficient_data: 'Insufficient data',
};

const RETENTION_LABELS = {
  approaching_lapse: 'Approaching lapse',
  recently_lapsed: 'Recently lapsed',
  interrupted_recurring: 'Interrupted recurring',
  declining_giving: 'Declining giving',
  resumed_giving: 'Resumed giving',
  first_gift_not_repeated: 'First gift not repeated',
};

const TYPE_LABELS = {
  individual: 'Individual',
  corporate: 'Corporate',
  foundation: 'Foundation',
  government: 'Government',
  other: 'Other',
};

const SYSTEM_GROUP_KEYS = new Set([
  'prospect', 'new', 'active', 'lapsed', 'inactive',
  'first_time', 'returning', 'recurring', 'major', 'historical',
  'approaching_lapse', 'recently_lapsed', 'interrupted_recurring',
  'resumed_giving', 'first_gift_not_repeated',
]);

function pct(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return `${Number(value).toFixed(1)}%`;
}

function StatCard({ label, value, hint, icon: Icon, tone = 'default' }) {
  const toneClass = tone === 'warn'
    ? 'text-amber-700'
    : tone === 'danger'
      ? 'text-rose-700'
      : tone === 'success'
        ? 'text-emerald-700'
        : '';
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
          <Icon className={`w-4 h-4 flex-shrink-0 ${toneClass || 'text-muted-foreground'}`} />
        </div>
        <div className={`mt-1.5 text-2xl font-bold font-display ${toneClass}`}>{value}</div>
        {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function DistributionCard({ title, rows, labels, linkKey }) {
  const items = rows || [];
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader>
      <CardContent className="space-y-1.5">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No data yet.</p>
        ) : items.map(([key, count]) => {
          const content = (
            <>
              <span className="text-sm">{labels[key] || key.replace(/_/g, ' ')}</span>
              <span className="text-sm font-semibold">{count}</span>
            </>
          );
          const canLink = linkKey && SYSTEM_GROUP_KEYS.has(key);
          return canLink ? (
            <Link key={key} to={groupPath(`system:${key}`)} className="flex items-center justify-between rounded-lg px-2 py-1.5 -mx-2 hover:bg-muted">
              {content}
            </Link>
          ) : (
            <div key={key} className="flex items-center justify-between px-2 py-1.5 -mx-2">{content}</div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export default function DonorsOverview() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['donor', 'overview'],
    queryFn: async () => {
      const res = await base44.functions.invoke('donorIntelligence', { action: 'overview' });
      return res.data;
    },
  });

  if (isLoading) {
    return <div className="p-6"><div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" /></div></div>;
  }

  if (isError || !data) {
    return (
      <div className="p-6">
        <Card><CardContent className="py-16 text-center text-sm text-muted-foreground">The donor overview could not be loaded. Try refreshing the page.</CardContent></Card>
      </div>
    );
  }

  const lifecycle = data.lifecycle || {};
  const characteristics = data.characteristics || {};
  const trends = data.trends || {};
  const retention = data.retention || {};
  const donorTypes = data.donor_types || {};
  const metrics = data.metrics || {};

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display">Donors overview</h1>
          <p className="text-sm text-muted-foreground">Population health, retention signals, stewardship opportunities and relationship activity.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><Link to="/donors/actions">Action Centre</Link></Button>
          <Button variant="outline" asChild><Link to="/donors/groups">Donor groups</Link></Button>
          <Button variant="outline" asChild><Link to="/donors/list">All donors</Link></Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard
          label="Total donors"
          value={data.total ?? 0}
          hint={`${formatMoney(data.total_recorded_giving || 0)} lifetime recorded giving`}
          icon={Users}
        />
        <StatCard
          label="Active donors"
          value={lifecycle.active ?? 0}
          hint={`Retention rate ${pct(metrics.retention_rate)}`}
          icon={TrendingUp}
          tone="success"
        />
        <StatCard
          label="Stewardship attention"
          value={data.stewardship_attention ?? 0}
          hint="Donors with a retention signal or review flag"
          icon={AlertTriangle}
          tone={Number(data.stewardship_attention) > 0 ? 'warn' : 'default'}
        />
        <StatCard
          label="Open recommendations"
          value={data.open_recommendations ?? 0}
          hint={`${data.high_priority_recommendations ?? 0} high priority`}
          icon={Sparkles}
        />
        <StatCard
          label="Open follow-ups"
          value={data.open_tasks ?? 0}
          hint={`${data.overdue_tasks ?? 0} overdue · ${data.upcoming_tasks ?? 0} due in 14 days`}
          icon={ClipboardList}
          tone={Number(data.overdue_tasks) > 0 ? 'danger' : 'default'}
        />
        <StatCard
          label="Recorded giving"
          value={formatMoney(data.total_recorded_giving || 0)}
          hint="Recorded financial gifts only; imported history is separate"
          icon={HandCoins}
        />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Relationship health measures</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Retention rate</div>
            <div className="text-2xl font-bold font-display mt-1">{pct(metrics.retention_rate)}</div>
            <p className="text-xs text-muted-foreground mt-1">{metrics.retention_definition}</p>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Reactivation rate</div>
            <div className="text-2xl font-bold font-display mt-1">{pct(metrics.reactivation_rate)}</div>
            <p className="text-xs text-muted-foreground mt-1">{metrics.reactivation_definition}</p>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">First-time conversion</div>
            <div className="text-2xl font-bold font-display mt-1">{pct(metrics.first_time_conversion_rate)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {metrics.first_time_conversion_definition} ({metrics.first_time_conversion_numerator ?? 0} of {metrics.first_time_conversion_denominator ?? 0})
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <DistributionCard
          title="Lifecycle distribution"
          rows={Object.entries(LIFECYCLE_LABELS).map(([key]) => [key, lifecycle[key] ?? 0])}
          labels={LIFECYCLE_LABELS}
          linkKey
        />
        <DistributionCard
          title="Giving characteristics"
          rows={Object.entries(CHARACTERISTIC_LABELS).map(([key]) => [key, characteristics[key] ?? 0])}
          labels={CHARACTERISTIC_LABELS}
          linkKey
        />
        <DistributionCard
          title="Giving trends"
          rows={Object.entries(TREND_LABELS).map(([key]) => [key, trends[key] ?? 0])}
          labels={TREND_LABELS}
          linkKey
        />
        <DistributionCard
          title="Retention signals"
          rows={Object.entries(RETENTION_LABELS).map(([key]) => [key, retention[key] ?? 0])}
          labels={RETENTION_LABELS}
          linkKey
        />
        <DistributionCard
          title="Donor type mix"
          rows={Object.entries(TYPE_LABELS).map(([key]) => [key, donorTypes[key] ?? 0])}
          labels={TYPE_LABELS}
        />
        <Card>
          <CardHeader><CardTitle className="text-base">Recent group changes</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {(data.recent_group_changes || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No recent classification changes.</p>
            ) : (data.recent_group_changes || []).map((change, index) => (
              <Link key={`${change.type}-${change.donor_id}-${index}`} to={`/donors/${change.donor_id}`} className="flex items-start justify-between gap-2 rounded-lg border px-3 py-2 hover:bg-muted/40">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{change.donor_name}</div>
                  <div className="text-xs text-muted-foreground">{change.label}</div>
                </div>
                <span className="text-[11px] text-muted-foreground whitespace-nowrap">{change.date ? moment(change.date).format('MMM D') : ''}</span>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-base">Recent recorded gifts</CardTitle>
            <Link to="/donors/donations" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">All gifts <ArrowRight className="w-3 h-3" /></Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {(data.recent_activity || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No recorded gifts yet.</p>
            ) : (data.recent_activity || []).map((gift) => (
              <Link key={gift.id} to={`/donors/${gift.donor_id}`} className="flex items-start justify-between gap-3 rounded-lg border px-3 py-2 hover:bg-muted/40">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{gift.donor_name || 'Donor'}</div>
                  <div className="text-xs text-muted-foreground">
                    {gift.campaign_name || 'General giving'} · {gift.donation_date ? moment(gift.donation_date).format('MMM D, YYYY') : 'No date'}
                  </div>
                </div>
                <span className="text-sm font-semibold whitespace-nowrap">{formatMoney(gift.amount || 0)}</span>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Recent relationship notes</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {(data.recent_notes || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No relationship notes recorded yet.</p>
            ) : (data.recent_notes || []).map((note) => (
              <Link key={note.id} to={`/donors/${note.donor_id}`} className="block rounded-lg border px-3 py-2 hover:bg-muted/40">
                <div className="flex items-center gap-2">
                  <StickyNote className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-sm font-medium">{note.subject || (note.note_type || 'general').replace(/_/g, ' ')}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{note.body}</p>
                <div className="mt-1 text-[11px] text-muted-foreground">
                  {note.author_name || 'Staff'} · {note.created_date ? moment(note.created_date).format('MMM D, YYYY') : ''}
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2"><Activity className="w-4 h-4" /> Data notes & limitations</CardTitle>
          <Badge className="bg-muted text-muted-foreground">Config v{data.config_version ?? 1}</Badge>
        </CardHeader>
        <CardContent>
          <ul className="list-disc pl-5 space-y-1 text-xs text-muted-foreground">
            {(data.data_limitations || []).map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p className="mt-3 text-[11px] text-muted-foreground">Generated {data.generated_at ? moment(data.generated_at).format('MMM D, YYYY h:mm A') : 'just now'}.</p>
        </CardContent>
      </Card>
    </div>
  );
}