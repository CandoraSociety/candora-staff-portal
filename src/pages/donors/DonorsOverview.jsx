import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import moment from 'moment';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, UserPlus, ClipboardList, AlertTriangle, ArrowRight, StickyNote } from 'lucide-react';
import { DONOR_TYPES, labelFor } from '@/lib/donorConstants';
import { buildDonorQuery } from '@/lib/donorQuery';
import { CLASSIFICATION_FILTERS } from '@/lib/donorClassification';
import { orgToday } from '@/lib/orgDate';

const Stat = ({ label, value, icon: Icon, hint }) => (
  <Card>
    <CardContent className="p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
        <Icon className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="mt-1.5 text-2xl font-bold font-display">{value}</div>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </CardContent>
  </Card>
);

const CLASS_KEYS = CLASSIFICATION_FILTERS.filter((f) => f.value !== 'all');

export default function DonorsOverview() {
  const { data, isLoading } = useQuery({
    queryKey: ['donor', 'overview'],
    queryFn: async () => {
      const today = orgToday();
      const [
        total,
        typeCounts,
        classCounts,
        openTasks,
        overdueTasks,
        assigned,
        doNotContact,
        recentNotes,
        upcomingTasks,
      ] = await Promise.all([
        base44.entities.Donor.count({}),
        Promise.all(DONOR_TYPES.map(async (t) => ({ type: t.value, label: t.label, count: await base44.entities.Donor.count({ donor_type: t.value }) }))),
        Promise.all(CLASS_KEYS.map(async (c) => ({ key: c.value, label: c.label, count: await base44.entities.Donor.count(buildDonorQuery({ classification: c.value })) }))),
        base44.entities.DonorTask.count({ status: 'open' }),
        base44.entities.DonorTask.count({ status: 'open', due_date: { $lt: today } }),
        base44.entities.Donor.count({ assigned_to: { $exists: true, $ne: '' } }),
        base44.entities.Donor.count({ do_not_contact: true }),
        base44.entities.DonorNote.filter({}, { sort: '-created_date', limit: 5 }),
        base44.entities.DonorTask.filter({ status: 'open' }, { sort: 'due_date', limit: 5 }),
      ]);
      return { total, typeCounts, classCounts, openTasks, overdueTasks, assigned, doNotContact, recentNotes, upcomingTasks };
    },
  });

  if (isLoading || !data) {
    return <div className="p-6"><div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" /></div></div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display">Donor relationships</h1>
          <p className="text-sm text-muted-foreground">A population view of donor relationships, classifications and follow-ups.</p>
        </div>
        <Link to="/donors/list" className="text-sm text-primary hover:underline">Open All Donors</Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Total donors" value={data.total} icon={Users} />
        <Stat label="Active donors" value={data.classCounts.find((c) => c.key === 'active')?.count || 0} icon={UserPlus} hint="Gave in the last 12 months" />
        <Stat label="Open follow-ups" value={data.openTasks} icon={ClipboardList} hint={`${data.overdueTasks} overdue`} />
        <Stat label="Assigned relationships" value={data.assigned} icon={Users} hint={`${data.doNotContact} marked do not contact`} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Donor classification population</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {data.classCounts.filter((c) => c.count > 0).map((row) => (
              <Link
                key={row.key}
                to={`/donors/list?classification=${encodeURIComponent(row.key)}`}
                className="flex items-center justify-between rounded-lg px-2 py-1.5 -mx-2 hover:bg-muted"
              >
                <span className="text-sm">{row.label}</span>
                <span className="text-sm font-semibold">{row.count}</span>
              </Link>
            ))}
            {data.classCounts.every((c) => c.count === 0) && <p className="text-sm text-muted-foreground">No donors yet.</p>}
            <p className="pt-2 text-xs text-muted-foreground">
              Classifications overlap where a donor has multiple characteristics, such as active and recurring.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Donor type mix</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {data.typeCounts.map((row) => (
              <div key={row.type} className="flex items-center justify-between">
                <span className="text-sm">{row.label}</span>
                <span className="text-sm font-semibold">{row.count}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-base">Upcoming follow-ups</CardTitle>
            <Link to="/donors/actions" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">Action Centre <ArrowRight className="w-3 h-3" /></Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.upcomingTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">No outstanding donor tasks.</p>
            ) : data.upcomingTasks.map((task) => (
              <Link key={task.id} to={`/donors/${task.donor_id}`} className="block rounded-lg border px-3 py-2 hover:bg-muted/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{task.title}</span>
                  <Badge className={task.priority === 'high' ? 'bg-rose-100 text-rose-700' : 'bg-secondary text-secondary-foreground'}>{task.priority || 'medium'}</Badge>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {task.donor_name || 'Donor'} · {task.due_date ? moment(task.due_date).format('MMM D, YYYY') : 'No due date'}
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Recent relationship notes</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {data.recentNotes.length === 0 ? (
              <p className="text-sm text-muted-foreground">No relationship notes recorded yet.</p>
            ) : data.recentNotes.map((note) => (
              <Link key={note.id} to={`/donors/${note.donor_id}`} className="block rounded-lg border px-3 py-2 hover:bg-muted/40">
                <div className="flex items-center gap-2">
                  <StickyNote className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-sm font-medium">{note.subject || (note.note_type || 'general').replace(/_/g, ' ')}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{note.body}</p>
                <div className="mt-1 text-[11px] text-muted-foreground">{note.author_name || 'Staff'} · {moment(note.created_date).format('MMM D, YYYY')}</div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}