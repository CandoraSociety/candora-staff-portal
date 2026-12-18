import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Download, Loader2 } from 'lucide-react';
import {
  DONOR_EXPORT_FIELDS,
  DEFAULT_DONOR_EXPORT_FIELDS,
  DONOR_EXPORT_PRESETS,
  downloadDonorRowsXlsx,
} from '@/lib/donorExport';
import { donorName } from '@/lib/donorConstants';

export default function DonorExportDialog({ open, onOpenChange, donors = [], selection = null }) {
  const [fields, setFields] = useState(DEFAULT_DONOR_EXPORT_FIELDS);
  const [selectedIds, setSelectedIds] = useState([]);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFields(DEFAULT_DONOR_EXPORT_FIELDS);
    setError('');
    if (selection) {
      setSelectedIds([]);
      setPreview(null);
      setPreviewLoading(true);
      base44.functions.invoke('donorExport', { action: 'preview', selection })
        .then((res) => setPreview(res?.data || { total: 0, sample: [] }))
        .catch((err) => setError(err?.response?.data?.error || err?.message || 'Could not count the donors in this selection.'))
        .finally(() => setPreviewLoading(false));
    } else {
      setPreview(null);
      setPreviewLoading(false);
      setSelectedIds((donors || []).map((d) => d.id));
    }
  }, [open, selection, donors]);

  const allSelected = !selection && donors.length > 0 && selectedIds.length === donors.length;

  const toggleField = (key) => setFields((prev) => (
    prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
  ));

  const toggleDonor = (id) => setSelectedIds((prev) => (
    prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
  ));

  const toggleAll = () => setSelectedIds(allSelected ? [] : (donors || []).map((d) => d.id));

  const applyPreset = (preset) => setFields(preset.fields.filter((key) => DONOR_EXPORT_FIELDS.some((f) => f.key === key)));

  const handleDownload = async () => {
    setBusy(true);
    setError('');
    try {
      if (selection) {
        const res = await base44.functions.invoke('donorExport', {
          action: 'export',
          selection,
          field_keys: fields,
        });
        const data = res?.data || {};
        if (data.error) throw new Error(data.error);
        if (!data.items?.length) throw new Error('No donors matched this export selection.');
        await downloadDonorRowsXlsx({ items: data.items, fieldKeys: fields });
      } else {
        const chosen = (donors || []).filter((d) => selectedIds.includes(d.id));
        if (!chosen.length) throw new Error('Choose at least one donor to export.');
        await downloadDonorRowsXlsx({ items: chosen, fieldKeys: fields });
      }
      onOpenChange(false);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'The export could not be prepared.');
    } finally {
      setBusy(false);
    }
  };

  const selectedCount = selection ? (preview?.total || 0) : selectedIds.length;
  const canDownload = fields.length > 0 && selectedCount > 0 && !busy && !previewLoading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Download donor list</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          <div>
            <div className="text-sm font-semibold mb-2">Export format</div>
            <div className="flex flex-wrap gap-2">
              {DONOR_EXPORT_PRESETS.map((preset) => (
                <Button key={preset.key} type="button" variant="outline" size="sm" onClick={() => applyPreset(preset)}>
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold">Who to include</h3>
                {!selection && (
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
                    Select all ({donors.length})
                  </label>
                )}
              </div>

              {selection ? (
                <div className="rounded-md border p-3 space-y-2 text-sm">
                  {previewLoading ? (
                    <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Counting donors…</div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Selection</span>
                        <Badge className="bg-blue-100 text-blue-700">{preview?.total || 0} donors</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{selection.description || 'The complete current selection, resolved on the server.'}</p>
                      {(preview?.sample || []).map((d) => (
                        <div key={d.id} className="text-xs text-muted-foreground truncate">{d.name}{d.archived ? ' · archived' : ''}</div>
                      ))}
                      <p className="text-xs text-muted-foreground">This export uses the complete intended selection, not only the donors currently loaded on screen.</p>
                    </>
                  )}
                </div>
              ) : (
                <>
                  <div className="border rounded-md max-h-72 overflow-y-auto divide-y">
                    {(donors || []).map((d) => (
                      <label key={d.id} className="flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-muted/50">
                        <Checkbox checked={selectedIds.includes(d.id)} onCheckedChange={() => toggleDonor(d.id)} />
                        <span className="truncate">{donorName(d) || 'Unnamed donor'}</span>
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{selectedIds.length} donor(s) selected</p>
                </>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold mb-2">What to include</h3>
              <div className="border rounded-md max-h-72 overflow-y-auto divide-y">
                {DONOR_EXPORT_FIELDS.map((f) => (
                  <label key={f.key} className="flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-muted/50">
                    <Checkbox checked={fields.includes(f.key)} onCheckedChange={() => toggleField(f.key)} />
                    <span>{f.label}</span>
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {fields.length} column(s) selected. Confidential relationship notes and full message content are not included in ordinary exports.
              </p>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleDownload} disabled={!canDownload}>
            {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
            Download Excel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}