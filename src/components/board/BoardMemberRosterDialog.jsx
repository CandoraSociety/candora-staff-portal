import { useState } from "react";
import { Download, Loader2, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { rosterDetails } from "@/lib/boardMemberRoster";
import { buildBoardMemberRosterPdf } from "@/lib/boardMemberRosterPdf";
import { useOrgSettings } from "@/lib/useOrgSettings";

const ROLE_ORDER = ["Chair", "Vice-Chair", "Treasurer", "Secretary", "Director", "ED", "Observer"];

export default function BoardMemberRosterDialog({ open, onClose, members }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [includeBoardSince, setIncludeBoardSince] = useState(true);
  const [includeTerm, setIncludeTerm] = useState(true);
  const { logoUrl } = useOrgSettings();

  if (!open) return null;

  const sorted = [...members].sort((a, b) => {
    const ai = ROLE_ORDER.indexOf(a.role);
    const bi = ROLE_ORDER.indexOf(b.role);
    return ((ai === -1 ? ROLE_ORDER.length : ai) - (bi === -1 ? ROLE_ORDER.length : bi)) || (a.full_name || "").localeCompare(b.full_name || "");
  });
  const groups = [
    { label: "Active Members", data: sorted.filter((m) => m.status === "active") },
    { label: "Past / Inactive Members", data: sorted.filter((m) => m.status !== "active") },
  ].filter((g) => g.data.length);

  const download = async () => {
    setDownloading(true);
    setError("");
    try {
      await buildBoardMemberRosterPdf({ members: sorted, logoUrl, includeBoardSince, includeTerm });
    } catch (err) {
      setError(err.message || "Could not build the PDF. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Board member roster preview">
      <div className="w-full max-w-3xl my-6 rounded-xl bg-card shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="font-semibold">Board member roster</h2>
            <p className="text-xs text-muted-foreground">{sorted.length} {sorted.length === 1 ? "member" : "members"} — this is what the download contains.</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={download} disabled={downloading || !sorted.length} className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-3 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition disabled:opacity-60">
              {downloading ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} {downloading ? "Building PDF..." : "Download PDF"}
            </button>
            <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-muted" aria-label="Close preview"><X size={16} /></button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border bg-muted/30 px-5 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Include</p>
          <label htmlFor="roster-board-since" className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              id="roster-board-since"
              checked={includeBoardSince}
              onCheckedChange={(value) => setIncludeBoardSince(value === true)}
            />
            On board since
          </label>
          <label htmlFor="roster-term" className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              id="roster-term"
              checked={includeTerm}
              onCheckedChange={(value) => setIncludeTerm(value === true)}
            />
            Term
          </label>
        </div>

        <div className="max-h-[70vh] overflow-y-auto bg-muted/40 p-4">
          <div className="mx-auto max-w-2xl rounded-md bg-white p-6 text-[13px] text-[#141723] shadow-sm">
            <div className="-mx-6 -mt-6 mb-5 flex items-center gap-3 rounded-t-md bg-[#1e2f4d] px-6 py-4 text-white">
              <img src={logoUrl} alt="Candora" className="h-11 w-auto shrink-0 object-contain" />
              <div>
                <p className="font-semibold">Candora Society of Edmonton</p>
                <p className="text-[11px] font-semibold tracking-wide text-[#fccf03]">BOARD MEMBER ROSTER</p>
              </div>
            </div>
            {groups.map(({ label, data }) => (
              <div key={label} className="mb-5 last:mb-0">
                <p className="mb-2 border-b-2 border-[#fccf03] pb-1 text-[10px] font-bold uppercase tracking-wider text-[#1e2f4d]">{label}</p>
                <div className="space-y-4">
                  {data.map((member) => (
                    <div key={member.id} className="border-b border-[#e2e5ec] pb-4 last:border-0 last:pb-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-semibold">{member.full_name}</p>
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#a8830a]">{member.role}</p>
                      </div>
                      <dl className="mt-2 space-y-1.5">
                        {rosterDetails(member, { includeBoardSince, includeTerm }).map(([key, value]) => (
                          <div key={key} className="flex gap-3">
                            <dt className="w-24 shrink-0 text-[9px] font-bold uppercase leading-4 tracking-wide text-[#5f6373]">{key}</dt>
                            <dd className="min-w-0 break-words leading-4">{value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {!sorted.length && <p className="py-8 text-center text-muted-foreground">No board members to list yet.</p>}
          </div>
        </div>

        {error && <p role="alert" className="border-t border-border px-5 py-3 text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}