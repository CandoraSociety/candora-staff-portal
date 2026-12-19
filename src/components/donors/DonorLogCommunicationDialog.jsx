import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2 } from 'lucide-react';

const CHANNELS = [
  { value: 'phone', label: 'Phone call' },
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'Text message' },
  { value: 'mail', label: 'Mail' },
  { value: 'in_person', label: 'In person' },
  { value: 'other', label: 'Other' },
];
const PURPOSES = [
  { value: 'relationship_stewardship', label: 'Relationship and stewardship' },
  { value: 'transactional', label: 'Transactional' },
  { value: 'charitable_fundraising', label: 'Charitable fundraising' },
  { value: 'fundraising_promotional', label: 'Promotional' },
  { value: 'other', label: 'Other' },
];

export default function DonorLogCommunicationDialog({ open, onOpenChange, donor }) {
  const qc = useQueryClient();
  const [channel, setChannel] = useState('phone');
  const [direction, setDirection] = useState('outbound');
  const [sentAt, setSentAt] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [purpose, setPurpose] = useState('relationship_stewardship');
  const [taskId, setTaskId] = useState('');
  const [recommendationId, setRecommendationId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const { data: tasks = [] } = useQuery({
    queryKey: ['donor', 'open-tasks', donor?.id],
    queryFn: () => base44.entities.DonorTask.filter({ donor_id: donor.id, status: 'open' }, { sort: 'due_date', limit: 50 }),
    enabled: open && !!donor?.id,
  });
  const { data: recommendations = [] } = useQuery({
    queryKey: ['donor-recommendations', donor?.id],
    queryFn: () => base44.entities.DonorRecommendation.filter({ donor_id: donor.id, status: { $in: ['open', 'accepted'] } }, { sort: '-generated_at', limit: 50 }),
    enabled: open && !!donor?.id,
  });

  useEffect(() => {
    if (!open) return;
    setChannel('phone');
    setDirection('outbound');
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setSentAt(local);
    setSubject('');
    setBody('');
    setPurpose('relationship_stewardship');
    setTaskId('');
    setRecommendationId('');
    setError('');
  }, [open, donor?.id]);

  const save = async () => {
    if (!subject.trim() && !body.trim()) { setError('Add a subject or a description of the communication.'); return; }
    setSaving(true);
    setError('');
    try {
      const res = await base44.functions.invoke('donorCommunication', {
        action: 'record',
        donor_id: donor.id,
        channel,
        direction,
        sent_at: sentAt ? new Date(sentAt).toISOString() : new Date().toISOString(),
        subject: subject.trim(),
        body: body.trim(),
        purpose,
        task_id: taskId,
        recommendation_id: recommendationId,
      });
      const data = res?.data || {};
      if (data.error) throw new Error(data.error);
      qc.invalidateQueries({ queryKey: ['donor', 'activity', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor', 'communications', donor.id] });
      qc.invalidateQueries({ queryKey: ['donor', donor.id] });
      qc.invalidateQueries({ queryKey: ['donors'] });
      qc.invalidateQueries({ queryKey: ['donor-actions'] });
      onOpenChange(false);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Could not record this communication.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Log a donor communication</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <Label>Channel</Label>
              <Select value={channel} onValueChange={setChannel}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CHANNELS.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Direction</Label>
              <Select value={direction} onValueChange={setDirection}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="outbound">Outbound — we contacted donor</SelectItem>
                  <SelectItem value="inbound">Inbound — donor contacted us</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Date and time</Label>
              <Input type="datetime-local" value={sentAt} onChange={(e) => setSentAt(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Purpose</Label>
            <Select value={purpose} onValueChange={setPurpose}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{PURPOSES.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Subject</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Phone call about Christmas campaign" />
          </div>
          <div>
            <Label>What happened</Label>
            <Textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Associate with task (optional)</Label>
              <Select value={taskId || 'none'} onValueChange={(v) => setTaskId(v === 'none' ? '' : v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No task</SelectItem>
                  {(tasks || []).map((t) => <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Associate with recommendation (optional)</Label>
              <Select value={recommendationId || 'none'} onValueChange={(v) => setRecommendationId(v === 'none' ? '' : v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No recommendation</SelectItem>
                  {(recommendations || []).map((r) => <SelectItem key={r.id} value={r.id}>{r.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Save communication
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}