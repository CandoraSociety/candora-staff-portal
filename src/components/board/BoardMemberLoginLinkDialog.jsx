import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Copy, Check, KeyRound, Loader2, X } from "lucide-react";

// Creates the copyable first-time login link for one board member. Staff paste it
// into their own email or message — nothing is sent from the app.
export default function BoardMemberLoginLinkDialog({ open, onClose, member }) {
  const [link, setLink] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const generate = async () => {
    setLoading(true);
    setError("");
    setCopied(false);
    try {
      const res = await base44.functions.invoke("boardPortalAccess", {
        action: "generateLink",
        member_id: member.id,
      });
      const data = res.data || {};
      if (data.error) throw new Error(data.error);
      if (!data.url) throw new Error("The login link was not returned. Please try again.");
      setLink(data.url);
      setExpiresAt(data.expires_at);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Could not create the link. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Copying was blocked — select the link and copy it by hand.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Board portal login link">
      <div className="w-full max-w-lg my-6 rounded-xl bg-card shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="font-semibold">Board portal login link</h2>
            <p className="text-xs text-muted-foreground">{member.full_name} · {member.email}</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-muted" aria-label="Close"><X size={16} /></button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <p className="text-sm text-muted-foreground">
            Create the link, copy it, and send it to {member.full_name?.split(" ")[0] || "this member"} yourself.
            New accounts create a password and verify their email. Existing accounts sign in with their current password.
          </p>

          {member.portal_activated_at && (
            <p className="text-xs rounded-lg bg-muted px-3 py-2 text-muted-foreground">
              This member has already signed in. This link opens board sign-in; password changes use “Reset your password” on that screen.
            </p>
          )}

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          {link ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-border bg-muted/50 px-3 py-2">
                <p className="text-xs text-muted-foreground mb-1">Login link</p>
                <p className="text-xs break-all font-mono leading-relaxed">{link}</p>
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  {expiresAt ? `Works until ${new Date(expiresAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}` : ""}
                </p>
                <button type="button" onClick={copy} className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-3 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition">
                  {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Copied" : "Copy link"}
                </button>
              </div>
              <button type="button" onClick={generate} disabled={loading} className="text-xs text-primary hover:underline disabled:opacity-60">
                {loading ? "Creating a new link…" : "Create a new link instead"}
              </button>
            </div>
          ) : (
            <button type="button" onClick={generate} disabled={loading} className="w-full inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-lg text-sm font-medium hover:opacity-90 transition disabled:opacity-60">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
              {loading ? "Creating link..." : "Create login link"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}