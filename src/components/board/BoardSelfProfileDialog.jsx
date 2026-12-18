import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, X } from "lucide-react";

// Board members may update only their own approved personal details.
// Everything else on the BoardMember record is administrator-controlled.
export default function BoardSelfProfileDialog({ open, member, onClose, onSaved }) {
  const [phone, setPhone] = useState(member?.phone || "");
  const [occupation, setOccupation] = useState(member?.occupation || "");
  const [bio, setBio] = useState(member?.bio || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await base44.functions.invoke("updateMyBoardProfile", { phone, occupation, bio });
      const data = res.data || {};
      if (data.error) throw new Error(data.error);
      onSaved?.(data.member || { ...member, phone, occupation, bio });
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Could not save your details.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Edit my board profile">
      <form onSubmit={save} className="w-full max-w-lg my-6 rounded-xl bg-card shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="font-semibold">My board details</h2>
            <p className="text-xs text-muted-foreground">{member?.full_name}</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-muted" aria-label="Close"><X size={16} /></button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div>
            <label className="text-sm font-medium mb-1.5 block" htmlFor="board-self-phone">Phone</label>
            <input id="board-self-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block" htmlFor="board-self-occupation">Occupation / Profession</label>
            <input id="board-self-occupation" value={occupation} onChange={(e) => setOccupation(e.target.value)} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" placeholder="e.g. Retired teacher, Chartered accountant" />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block" htmlFor="board-self-bio">Bio</label>
            <textarea id="board-self-bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={4} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
          </div>
          <p className="text-xs text-muted-foreground">Board position, status, email and term dates are managed by an administrator.</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={onClose} disabled={saving} className="flex-1 border border-border rounded-lg py-2 text-sm hover:bg-muted transition disabled:opacity-60">Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 bg-primary text-primary-foreground rounded-lg py-2 text-sm font-medium hover:opacity-90 transition disabled:opacity-60">
              {saving ? <><Loader2 size={15} className="inline mr-1.5 animate-spin" />Saving...</> : "Save details"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}