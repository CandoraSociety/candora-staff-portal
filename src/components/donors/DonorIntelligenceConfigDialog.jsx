import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import useDonorStaff from '@/lib/useDonorStaff';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const NUMBER_GROUPS = [
  {
    title: 'Classification thresholds',
    description: 'These values drive the Stage 2 lifecycle and major-donor classifications.',
    fields: [
      { key: 'activeWindowMonths', label: 'Active window (months)' },
      { key: 'lapsedWindowMonths', label: 'Lapsed window (months)' },
      { key: 'newWindowMonths', label: 'New donor period (months)' },
      { key: 'returningMinGifts', label: 'Gifts to be Returning' },
      { key: 'majorLargestGift', label: 'Major single gift threshold ($)' },
      { key: 'majorLifetimeTotal', label: 'Major lifetime threshold ($)' },
    ],
  },
  {
    title: 'Retention and giving trends',
    description: 'Pattern-aware thresholds reduce false lapse signals for annual and seasonal donors.',
    fields: [
      { key: 'approachingLapseDays', label: 'Approaching-lapse window (days)' },
      { key: 'recentLapseDays', label: 'Recently lapsed window (days)' },
      { key: 'patternGraceDays', label: 'Pattern grace period (days)' },
      { key: 'givingIncreasePct', label: 'Giving increase threshold (%)' },
      { key: 'givingDeclinePct', label: 'Giving decline threshold (%)' },
      { key: 'frequencyChangeMinDifference', label: 'Gift frequency change (gifts)' },
      { key: 'resumedGivingDays', label: 'Resumed-giving window (days)' },
      { key: 'firstGiftFollowUpDays', label: 'First-gift follow-up (days)' },
    ],
  },
  {
    title: 'Stewardship recommendations',
    description: 'Sensible defaults keep recommendations proportionate and avoid overwhelming staff.',
    fields: [
      { key: 'firstSignificantGiftAmount', label: 'First significant gift threshold ($)' },
      { key: 'unusualGiftMultiplier', label: 'Unusual gift multiple of prior average' },
      { key: 'milestoneLookaheadDays', label: 'Milestone look-ahead (days)' },
      { key: 'prospectFollowUpDays', label: 'New prospect follow-up (days)' },
      { key: 'recommendationRegenerationDays', label: 'Recommendation waiting period (days)' },
      { key: 'autoTaskWaitDays', label: 'Automatic task waiting period (days)' },
      { key: 'initialGenerationLimit', label: 'Generation limit per run' },
    ],
  },
];

export default function DonorIntelligenceConfigDialog({ open, onOpenChange }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: staff = [] } = useDonorStaff();
  const [config, setConfig] = useState(null);
  const [rules, setRules] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['donor-intelligence', 'config'],
    enabled: open,
    queryFn: async () => {
      const res = await base44.functions.invoke('donorIntelligence', { action: 'getConfig' });
      return res.data;
    },
  });

  useEffect(() => {
    if (!data) return;
    setConfig(data.config);
    setRules(data.rule_definitions || []);
    setMessage('');
    setError('');
  }, [data, open]);

  const save = useMutation({
    mutationFn: async () => {
      const res = await base44.functions.invoke('donorIntelligence', { action: 'updateConfig', config, recalculate: true });
      return res.data;
    },
    onSuccess: (result) => {
      setConfig(result.config);
      setMessage(`Configuration saved. Recalculated ${result.refreshed?.updated ?? 0} donor record${result.refreshed?.updated === 1 ? '' : 's'}.`);
      qc.invalidateQueries({ queryKey: ['donor', 'overview'] });
      qc.invalidateQueries({ queryKey: ['donor-groups'] });
      qc.invalidateQueries({ queryKey: ['donors'] });
    },
    onError: (err) => setError(err?.response?.data?.error || err?.message || 'Could not save configuration.'),
  });

  const generate = useMutation({
    mutationFn: async () => {
      const res = await base44.functions.invoke('donorIntelligence', { action: 'generate', all: true, source: 'manual' });
      return res.data;
    },
    onSuccess: (result) => {
      setMessage(`Generated ${result.generated || 0} recommendation${result.generated === 1 ? '' : 's'}${result.initial ? ' in controlled initial mode' : ''}${result.tasks_created ? ` and ${result.tasks_created} automatic task${result.tasks_created === 1 ? '' : 's'}` : ''}${result.recalculated ? `. Recalculated ${result.recalculated.updated ?? 0} donor record${result.recalculated.updated === 1 ? '' : 's'}` : ''}.`);
      qc.invalidateQueries({ queryKey: ['donor-recommendations'] });
      qc.invalidateQueries({ queryKey: ['donor', 'overview'] });
      qc.invalidateQueries({ queryKey: ['donor-tasks'] });
    },
    onError: (err) => setError(err?.response?.data?.error || err?.message || 'Could not generate recommendations.'),
  });

  const updateNumber = (key, value) => setConfig({ ...config, [key]: Number(value) });
  const updateRule = (key, patch) => setConfig({
    ...config,
    rules: { ...(config.rules || {}), [key]: { ...(config.rules?.[key] || {}), ...patch } },
  });

  if (isLoading || !config) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl"><div className="py-12 text-center text-sm text-muted-foreground">Loading donor intelligence rules…</div></DialogContent>
      </Dialog>
    );
  }

  const isAdmin = ['admin', 'super_admin', 'executive_director'].includes(user?.role);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Donor intelligence rules</DialogTitle></DialogHeader>
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">
            These defaults reuse the existing donor classifications and are intentionally conservative. Changing thresholds recalculates donor intelligence in the background. Recommendations remain suggestions unless an automatic task rule is enabled.
          </p>

          <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/20 p-3">
            <div className="min-w-[220px] flex-1">
              <Label>Default staff assignment for new recommendations</Label>
              <Select
                value={config.default_assignee_id || 'unassigned'}
                onValueChange={(v) => {
                  const picked = staff.find((s) => s.id === v);
                  setConfig({ ...config, default_assignee_id: v === 'unassigned' ? '' : v, default_assignee_name: picked?.name || '' });
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Use donor's assigned staff, otherwise unassigned</SelectItem>
                  {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="text-xs text-muted-foreground">
              {config.initial_backfill_completed_at ? `Initial activation completed ${String(config.initial_backfill_completed_at).slice(0, 10)}.` : 'Initial activation has not run yet. The first generation is capped to a manageable number of recommendations.'}
            </div>
          </div>

          {NUMBER_GROUPS.map((group) => (
            <section key={group.title} className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold">{group.title}</h3>
                <p className="text-xs text-muted-foreground">{group.description}</p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {group.fields.map((field) => (
                  <div key={field.key}>
                    <Label className="text-xs">{field.label}</Label>
                    <Input type="number" min="0" value={config[field.key] ?? ''} onChange={(e) => updateNumber(field.key, e.target.value)} />
                  </div>
                ))}
              </div>
            </section>
          ))}

          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold">Stewardship recommendation rules</h3>
              <p className="text-xs text-muted-foreground">Recommendations always explain their evidence. Automatic internal tasks are off by default and can be enabled per rule.</p>
            </div>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="p-2 text-left">Rule</th>
                    <th className="p-2 text-center">Enabled</th>
                    <th className="p-2 text-center">Auto task</th>
                    <th className="p-2 text-left">Priority</th>
                    <th className="p-2 text-left">Follow-up days</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rules.map((rule) => {
                    const setting = config.rules?.[rule.key] || {};
                    return (
                      <tr key={rule.key}>
                        <td className="p-2">
                          <div className="font-medium">{rule.label}</div>
                          <div className="text-xs text-muted-foreground">{rule.description}</div>
                        </td>
                        <td className="p-2 text-center"><Checkbox checked={setting.enabled !== false} onCheckedChange={(checked) => updateRule(rule.key, { enabled: !!checked })} /></td>
                        <td className="p-2 text-center"><Checkbox checked={setting.auto_task_enabled === true} onCheckedChange={(checked) => updateRule(rule.key, { auto_task_enabled: !!checked })} /></td>
                        <td className="p-2">
                          <Select value={setting.priority || rule.defaultPriority} onValueChange={(v) => updateRule(rule.key, { priority: v })}>
                            <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="low">Low</SelectItem>
                              <SelectItem value="medium">Medium</SelectItem>
                              <SelectItem value="high">High</SelectItem>
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="p-2">
                          <Input type="number" min="0" className="w-24" value={setting.timeframe_days ?? rule.defaultTimeframeDays} onChange={(e) => updateRule(rule.key, { timeframe_days: Number(e.target.value) })} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {message && <div className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</div>}
          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
            {isAdmin && (
              <Button variant="outline" onClick={() => generate.mutate()} disabled={generate.isPending}>
                {generate.isPending ? 'Generating…' : config.initial_backfill_completed_at ? 'Generate recommendations now' : 'Run initial backfill'}
              </Button>
            )}
            <Button onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save and recalculate'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}