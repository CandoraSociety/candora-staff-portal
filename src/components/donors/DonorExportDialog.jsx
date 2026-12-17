import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Download } from 'lucide-react';
import { DONOR_EXPORT_FIELDS, DEFAULT_DONOR_EXPORT_FIELDS, downloadDonorsXlsx } from '@/lib/donorExport';
import { donorName } from '@/lib/donorConstants';

export default function DonorExportDialog({ open, onOpenChange, donors, stats }) {
  const [fields, setFields] = useState(DEFAULT_DONOR_EXPORT_FIELDS);
  const [selectedIds, setSelectedIds] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setFields(DEFAULT_DONOR_EXPORT_FIELDS);
      setSelectedIds(donors.map((d) => d.id));
    }
  }, [open, donors]);

  const allSelected = donors.length > 0 && selectedIds.length === donors.length;

  const toggleField = (key) => setFields((prev) => (
    prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
  ));

  const toggleDonor = (id) => setSelectedIds((prev) => (
    prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
  ));

  const toggleAll = () => setSelectedIds(allSelected ? [] : donors.map((d) => d.id));

  const handleDownload = async () => {
    setBusy(true);
    try {
      const chosen = donors.filter((d) => selectedIds.includes(d.id));
      await downloadDonorsXlsx({ donors: chosen, stats, fieldKeys: fields });
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  const canDownload = fields.length > 0 && selectedIds.length > 0 && !busy;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Download donor list</DialogTitle>
        </DialogHeader>

        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold">Who to include</h3>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
                Select all ({donors.length})
              </label>
            </div>
            <div className="border rounded-md max-h-72 overflow-y-auto divide-y">
              {donors.map((d) => (
                <label key={d.id} className="flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-muted/50">
                  <Checkbox checked={selectedIds.includes(d.id)} onCheckedChange={() => toggleDonor(d.id)} />
                  <span className="truncate">{donorName(d) || 'Unnamed donor'}</span>
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-1">{selectedIds.length} donor(s) selected</p>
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
            <p className="text-xs text-muted-foreground mt-1">{fields.length} column(s) selected</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleDownload} disabled={!canDownload}>
            <Download className="w-4 h-4 mr-2" /> Download Excel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}