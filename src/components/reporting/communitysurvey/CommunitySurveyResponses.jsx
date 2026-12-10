import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Download, Eye, Search, ShieldOff, Trash2 } from 'lucide-react';
import { ALL_QUESTIONS, QUESTION_BY_KEY, SURVEY_SOURCE_LABELS, optionLabel } from '@/lib/communitySurvey';
import { buildCsv, downloadCsv } from '@/lib/communitySurveyStats';

function answerText(question, row) {
  const value = row[question.key];
  if (Array.isArray(value)) return value.map(item => optionLabel(question, item)).join(', ');
  if (question.type === 'single' && value) return optionLabel(question, value);
  return value || '';
}

function submittedLabel(value) {
  if (!value) return '—';
  try {
    return format(new Date(value), 'MMM d, yyyy · h:mm a');
  } catch {
    return value;
  }
}

// The individual response table: search, read a whole response, export with or
// without contact details, and remove a test or invalid entry with an audit trail.
export default function CommunitySurveyResponses({ rows, allRows = [], userName, onChanged }) {
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(row => {
      const haystack = [
        row.response_code,
        SURVEY_SOURCE_LABELS[row.source] || row.source,
        optionLabel(QUESTION_BY_KEY.neighbourhood, row.neighbourhood),
        row.neighbourhood_other,
        row.contact_email,
        row.contact_phone,
        ...ALL_QUESTIONS.map(question => answerText(question, row)),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [rows, search]);

  const exportRows = (anonymized, source = filtered) => {
    const stamp = format(new Date(), 'yyyy-MM-dd');
    downloadCsv(
      `community-consultation-${anonymized ? 'anonymized' : 'full'}-${stamp}.csv`,
      buildCsv(source, { anonymized }),
    );
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    setError('');
    try {
      await base44.entities.CommunitySurveyResponse.update(deleting.id, {
        status: 'deleted',
        deleted_at: new Date().toISOString(),
        deleted_by_name: userName || 'Staff',
        delete_reason: reason.trim() || 'Removed by staff as a test or invalid response',
      });
      setDeleting(null);
      setReason('');
      onChanged();
    } catch (err) {
      setError(err?.message || 'The response could not be removed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search responses, neighbourhoods or comments"
            className="h-9 pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => exportRows(false)} className="gap-1.5">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => exportRows(true)} className="gap-1.5">
            <ShieldOff className="h-3.5 w-3.5" /> Export anonymized
          </Button>
          {allRows.length > filtered.length && (
            <Button variant="ghost" size="sm" onClick={() => exportRows(false, allRows)} className="gap-1.5">
              <Download className="h-3.5 w-3.5" /> Export all
            </Button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Reference</th>
                <th className="px-3 py-2 font-medium">Submitted</th>
                <th className="px-3 py-2 font-medium">Neighbourhood</th>
                <th className="px-3 py-2 font-medium">Familiarity</th>
                <th className="px-3 py-2 font-medium">Source</th>
                <th className="px-3 py-2 font-medium">Contact</th>
                <th className="px-3 py-2 font-medium">Consent</th>
                <th className="px-3 py-2 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-10 text-center text-xs text-muted-foreground">
                    No responses match these filters.
                  </td>
                </tr>
              ) : (
                filtered.map(row => (
                  <tr key={row.id} className="hover:bg-muted/30">
                    <td className="px-3 py-2 font-mono text-xs">{row.response_code || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{submittedLabel(row.submitted_at)}</td>
                    <td className="px-3 py-2 text-xs">{optionLabel(QUESTION_BY_KEY.neighbourhood, row.neighbourhood) || '—'}</td>
                    <td className="px-3 py-2 text-xs">{optionLabel(QUESTION_BY_KEY.familiarity, row.familiarity) || '—'}</td>
                    <td className="px-3 py-2 text-xs">{SURVEY_SOURCE_LABELS[row.source] || row.source || '—'}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {row.contact_email || row.contact_phone ? 'Shared' : 'Anonymous'}
                    </td>
                    <td className="px-3 py-2">
                      {row.contact_consent ? (
                        <Badge className="bg-success/15 text-[10px] text-success hover:bg-success/15">Yes</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">No</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setViewing(row)} aria-label="View response">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => { setDeleting(row); setReason(''); setError(''); }}
                          aria-label="Remove response"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          {filtered.length} of {rows.length} responses shown · exports include the filtered set
        </div>
      </div>

      <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Response {viewing?.response_code}</DialogTitle>
            <DialogDescription>
              {submittedLabel(viewing?.submitted_at)} · {SURVEY_SOURCE_LABELS[viewing?.source] || viewing?.source} ·
              Version {viewing?.survey_version}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {ALL_QUESTIONS.map(question => {
              const answer = answerText(question, viewing || {});
              const other = question.otherKey ? viewing?.[question.otherKey] : '';
              return (
                <div key={question.key}>
                  <p className="text-xs font-semibold text-muted-foreground">{question.label}</p>
                  <p className="mt-0.5 whitespace-pre-line text-sm text-foreground">
                    {answer || <span className="text-muted-foreground">Not answered</span>}
                  </p>
                  {other && <p className="mt-1 text-xs text-muted-foreground">Other: {other}</p>}
                </div>
              );
            })}

            <div className="rounded-lg border bg-muted/30 p-3">
              <p className="text-xs font-semibold text-muted-foreground">Contact information</p>
              <p className="mt-1 text-sm text-foreground">
                {viewing?.contact_email || 'No email'} · {viewing?.contact_phone || 'No phone'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Consent to be contacted: {viewing?.contact_consent ? 'Yes' : 'No'}
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setViewing(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Remove this response?</DialogTitle>
            <DialogDescription>
              Response {deleting?.response_code} will be excluded from every report, chart and export. It is kept as a
              removed record with your name and the reason, so the deletion stays auditable.
            </DialogDescription>
          </DialogHeader>

          <div>
            <label htmlFor="delete-reason" className="text-xs font-medium text-muted-foreground">Reason</label>
            <Input
              id="delete-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Test submission, duplicate, spam…"
              maxLength={200}
              className="mt-1 h-9"
            />
            {error && <p className="mt-2 text-xs font-medium text-destructive">{error}</p>}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)} disabled={busy}>Cancel</Button>
            <Button variant="destructive" onClick={remove} disabled={busy} className="gap-1.5">
              <Trash2 className="h-3.5 w-3.5" /> {busy ? 'Removing…' : 'Remove response'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}