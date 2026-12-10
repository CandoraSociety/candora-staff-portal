import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

function slugify(name) {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

// A new survey starts from the same questionnaire; only its name, web address
// and status are new.
export default function SurveyCreateDialog({ open, onOpenChange, surveys, onCreated }) {
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('open');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setName('');
    setNotes('');
    setStatus('open');
    setError('');
  };

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Give the survey a name.');
      return;
    }

    const base = slugify(trimmed) || `survey-${Date.now()}`;
    const taken = new Set((surveys || []).map(survey => survey.slug));
    let slug = base;
    let counter = 2;
    while (taken.has(slug)) {
      slug = `${base}-${counter}`;
      counter += 1;
    }

    setSaving(true);
    setError('');
    try {
      const user = await base44.auth.me().catch(() => null);
      await base44.entities.CommunitySurvey.create({
        name: trimmed,
        slug,
        status,
        notes: notes.trim() || undefined,
        created_by_name: user?.full_name || user?.email || '',
      });
      onCreated();
      onOpenChange(false);
      reset();
    } catch {
      setError('The survey could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New survey</DialogTitle>
          <DialogDescription>
            The new survey gets its own public page and QR code, and keeps its responses separate from every other
            survey.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-foreground" htmlFor="survey-name">Survey name</label>
            <Input
              id="survey-name"
              value={name}
              onChange={event => setName(event.target.value)}
              placeholder="2027-2030 Strat plan community survey"
              className="mt-1"
            />
            {name.trim() && (
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                /community-survey/{slugify(name) || '…'}
              </p>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground" htmlFor="survey-status">Status</label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="survey-status" className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="open">Open — accepting responses</SelectItem>
                <SelectItem value="draft">Draft — not published</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground" htmlFor="survey-notes">
              Internal note <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="survey-notes"
              value={notes}
              onChange={event => setNotes(event.target.value)}
              placeholder="What this round of consultation is for"
              className="mt-1 min-h-[70px] text-sm"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">Staff only — never shown on the public page.</p>
          </div>

          {error && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">{error}</p>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Create survey'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}