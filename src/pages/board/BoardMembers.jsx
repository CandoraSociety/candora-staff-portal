import { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Mail, Phone, Trash2, CheckCircle, Circle, User, Pencil, FileText, KeyRound } from "lucide-react";
import { format, parseISO } from "date-fns";
import BoardMemberTerm from "@/components/board/BoardMemberTerm";
import { formatPhone } from "@/lib/formatPhone";
import BoardMemberRosterDialog from "@/components/board/BoardMemberRosterDialog";
import BoardMemberLoginLinkDialog from "@/components/board/BoardMemberLoginLinkDialog";
import BoardSelfProfileDialog from "@/components/board/BoardSelfProfileDialog";
import { useAuth } from "@/lib/AuthContext";

const ROLES = ["Chair","Vice-Chair","Treasurer","Secretary","Director","ED","Observer"];
const EMPTY_FORM = { full_name: "", email: "", role: "Director", phone: "", occupation: "", board_start_date: "", term_start: "", term_end: "", hire_date: "", bio: "", committee: "", appointed: false, appointed_date: "" };

export default function BoardMembers() {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [rosterOpen, setRosterOpen] = useState(false);
  const [linkMember, setLinkMember] = useState(null);
  const [selfEditMember, setSelfEditMember] = useState(null);
  const formRef = useRef(null);
  const { user } = useAuth();
  const [canManageBoard, setCanManageBoard] = useState(false);
  const canManageLogins = canManageBoard;

  useEffect(() => {
    let active = true;
    base44.functions.invoke("boardPortalAccess", { action: "getCapabilities" })
      .then(res => { if (active) setCanManageBoard(!!res.data?.can_manage_roster); })
      .catch(() => { if (active) setCanManageBoard(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!showForm) return;
    formRef.current?.focus({ preventScroll: true });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [showForm, editingMember]);

  const load = async () => { const data = await base44.entities.BoardMember.list(); setMembers(data); setLoading(false); };
  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveError("");
    try {
      const payload = form.role === "ED"
        ? { ...form, term_start: "", term_end: "" }
        : { ...form, hire_date: "" };
      if (editingMember) {
        const res = await base44.functions.invoke("manageBoardRoster", { action: "update", id: editingMember.id, ...payload });
        if (res.data?.error) throw new Error(res.data.error);
        const updated = res.data.member;
        setMembers(prev => prev.map(m => m.id === editingMember.id ? { ...m, ...updated } : m));
      } else {
        const res = await base44.functions.invoke("manageBoardRoster", { action: "create", ...payload, status: "active" });
        if (res.data?.error) throw new Error(res.data.error);
        const saved = res.data.member;
        setMembers(prev => [...prev, saved]);
      }
      setEditingMember(null);
      setForm({ ...EMPTY_FORM });
      setShowForm(false);
    } catch (error) {
      setSaveError(error.message || "Could not save this member. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (member) => {
    setSaveError("");
    setEditingMember(member);
    setForm({
      full_name: member.full_name || "",
      email: member.email || "",
      role: member.role || "Director",
      phone: member.phone || "",
      occupation: member.occupation || "",
      board_start_date: member.board_start_date || "",
      term_start: member.term_start || "",
      term_end: member.term_end || "",
      hire_date: member.hire_date || (member.role === "ED" ? member.term_start : "") || "",
      bio: member.bio || "",
      committee: member.committee || "",
      appointed: !!member.appointed,
      appointed_date: member.appointed_date || "",
    });
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!confirm("Remove this board member?")) return;
    try {
      const res = await base44.functions.invoke("manageBoardRoster", { action: "delete", id });
      if (res.data?.error) throw new Error(res.data.error);
    } catch (error) {
      // Already removed (e.g. deleted in another tab) — just drop it from the list.
      if (!/not found/i.test(error?.message || "")) throw error;
    }
    setMembers(prev => prev.filter(m => m.id !== id));
  };

  const toggleStatus = async (member) => {
    const newStatus = member.status === "active" ? "inactive" : "active";
    const res = await base44.functions.invoke("manageBoardRoster", { action: "setStatus", id: member.id, status: newStatus });
    if (res.data?.error) throw new Error(res.data.error);
    setMembers(prev => prev.map(m => m.id === member.id ? { ...m, status: newStatus } : m));
  };

  // Order every list by the office held — Chair first, Observer last.
  const byRole = (a, b) => {
    const ai = ROLES.indexOf(a.role);
    const bi = ROLES.indexOf(b.role);
    const order = (ai === -1 ? ROLES.length : ai) - (bi === -1 ? ROLES.length : bi);
    return order || (a.full_name || "").localeCompare(b.full_name || "");
  };
  const active = members.filter(m => m.status === "active").sort(byRole);
  const inactive = members.filter(m => m.status !== "active").sort(byRole);
  const myMember = user?.email
    ? members.find(m => m.email?.toLowerCase() === user.email.toLowerCase())
    : null;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading text-3xl font-semibold">Board Members</h1>
          <p className="text-muted-foreground text-sm mt-1">{active.length} active members</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setRosterOpen(true)} className="flex items-center gap-2 border border-border bg-card px-4 py-2 rounded-lg text-sm font-medium hover:bg-muted transition">
            <FileText size={16} /> Preview &amp; download
          </button>
          {canManageBoard && (
            <button type="button" onClick={() => { setEditingMember(null); setSaveError(""); setForm({ ...EMPTY_FORM }); setShowForm(true); }} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition">
              <Plus size={16} /> Add Member
            </button>
          )}
        </div>
      </div>

      {!canManageLogins && <p role="status" className="mb-5 rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">Signed in as {user?.email}. Board member records and login links are managed by a board administrator or executive director.</p>}

      {showForm && (
        <form ref={formRef} tabIndex={-1} onSubmit={handleSave} aria-labelledby="board-member-form-title" className="bg-card border border-border rounded-xl p-5 mb-6 scroll-mt-12 outline-none">
          <h3 id="board-member-form-title" className="font-semibold mb-4">{editingMember ? `Edit ${editingMember.full_name}` : "New Board Member"}</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="text-sm font-medium mb-1.5 block">Full Name *</label><input required value={form.full_name} onChange={e => setForm({...form, full_name: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" /></div>
            <div><label className="text-sm font-medium mb-1.5 block">Email *</label><input required type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" /></div>
            <div><label className="text-sm font-medium mb-1.5 block">Role</label><select value={form.role} onChange={e => setForm({...form, role: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none">{ROLES.map(r => <option key={r}>{r}</option>)}</select></div>
            <div><label className="text-sm font-medium mb-1.5 block">Phone</label><input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" /></div>
            <div className="sm:col-span-2"><label className="text-sm font-medium mb-1.5 block">Occupation / Profession</label><input value={form.occupation} onChange={e => setForm({...form, occupation: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" placeholder="e.g. Retired teacher, Chartered accountant" /></div>
            <div className="sm:col-span-2"><label className="text-sm font-medium mb-1.5 block">Board Start Date</label><input type="date" value={form.board_start_date} onChange={e => setForm({...form, board_start_date: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none" /><p className="text-xs text-muted-foreground mt-1">When they first joined the board overall — separate from the current term's start date.</p></div>
            {form.role === "ED" ? (
              <div className="sm:col-span-2"><label className="text-sm font-medium mb-1.5 block">Date of Hire</label><input type="date" value={form.hire_date} onChange={e => setForm({...form, hire_date: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none" /><p className="text-xs text-muted-foreground mt-1">The Executive Director is unelected, so the role has no term.</p></div>
            ) : (
              <>
                <div><label className="text-sm font-medium mb-1.5 block">Term Start</label><input type="date" value={form.term_start} onChange={e => setForm({...form, term_start: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none" /></div>
                <div><label className="text-sm font-medium mb-1.5 block">Term End</label><input type="date" value={form.term_end} onChange={e => setForm({...form, term_end: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none" /></div>
                <p className="sm:col-span-2 text-xs text-muted-foreground">Use the start date of the current elected term to display its year on the card. Officers serve two years; directors and observers serve one year. Appointed members remain awaiting election.</p>
              </>
            )}
            <div className="sm:col-span-2 rounded-lg border border-border p-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input type="checkbox" checked={form.appointed} onChange={e => setForm({ ...form, appointed: e.target.checked, appointed_date: e.target.checked ? form.appointed_date : "" })} className="mt-0.5 h-4 w-4 accent-primary" />
                <span>
                  <span className="text-sm font-medium block">Appointed — awaiting election</span>
                  <span className="text-xs text-muted-foreground">Appointed by the board and standing for election at the next AGM.</span>
                </span>
              </label>
              {form.appointed && (
                <div className="mt-3 pl-6">
                  <label className="text-xs font-medium mb-1 block text-muted-foreground">Date appointed</label>
                  <input type="date" value={form.appointed_date} onChange={e => setForm({ ...form, appointed_date: e.target.value })} className="border border-input rounded-lg px-3 py-1.5 text-sm bg-background focus:outline-none" />
                </div>
              )}
            </div>
            <div className="sm:col-span-2"><label className="text-sm font-medium mb-1.5 block">Committee</label><input value={form.committee} onChange={e => setForm({...form, committee: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none" placeholder="e.g. Finance, Governance" /></div>
            <div className="sm:col-span-2"><label className="text-sm font-medium mb-1.5 block">Bio</label><textarea value={form.bio} onChange={e => setForm({...form, bio: e.target.value})} rows={3} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none resize-none" /></div>
          </div>
          {saveError && <p role="alert" className="mt-4 text-sm text-destructive">{saveError}</p>}
          <div className="flex gap-3 mt-4">
            <button type="button" disabled={saving} onClick={() => { setShowForm(false); setEditingMember(null); }} className="flex-1 border border-border rounded-lg py-2 text-sm hover:bg-muted transition disabled:opacity-60">Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 bg-primary text-primary-foreground rounded-lg py-2 text-sm font-medium hover:opacity-90 transition disabled:opacity-60">{saving ? "Saving..." : editingMember ? "Save Changes" : "Add Member"}</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-border border-t-primary rounded-full animate-spin" /></div>
      ) : (
        <div className="space-y-6">
          {[{ label: "Active Members", data: active }, { label: "Inactive / Past Members", data: inactive }].map(({ label, data }) => {
            if (!data.length) return null;
            return (
              <div key={label}>
                <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">{label}</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {data.map(member => {
                    return <div key={member.id} className="bg-card border border-border rounded-xl p-4 hover:shadow-sm transition">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm shrink-0">
                            {member.full_name?.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-sm">{member.full_name}</p>
                            <p className="text-xs text-muted-foreground">{member.role}</p>
                            {member.occupation && <p className="text-xs text-muted-foreground">{member.occupation}</p>}
                            <BoardMemberTerm member={member} onEdit={canManageBoard ? () => handleEdit(member) : undefined} />
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {canManageLogins && (
                            <button type="button" onClick={() => setLinkMember(member)} className="inline-flex items-center gap-1.5 border border-border px-2 py-1.5 text-xs font-medium hover:bg-muted rounded" aria-label={`Create a board portal login link for ${member.full_name}`}><KeyRound size={14} /> Login link</button>
                          )}
                          {canManageBoard && (
                            <>
                              <button type="button" onClick={() => handleEdit(member)} className="inline-flex items-center gap-1.5 border border-border px-2 py-1.5 text-xs font-medium hover:bg-muted rounded" aria-label={`Edit ${member.full_name}`}><Pencil size={14} /> Edit</button>
                              <button type="button" onClick={() => toggleStatus(member)} className="p-1.5 text-muted-foreground hover:text-foreground rounded" title={member.status === "active" ? "Mark inactive" : "Mark active"}>
                                {member.status === "active" ? <CheckCircle size={14} className="text-green-600" /> : <Circle size={14} />}
                              </button>
                              <button type="button" onClick={() => handleDelete(member.id)} className="p-1.5 text-muted-foreground hover:text-destructive rounded" title="Remove member"><Trash2 size={14} /></button>
                            </>
                          )}
                          {!canManageBoard && myMember?.id === member.id && (
                            <button type="button" onClick={() => setSelfEditMember(member)} className="inline-flex items-center gap-1.5 border border-border px-2 py-1.5 text-xs font-medium hover:bg-muted rounded" aria-label="Edit my board profile"><Pencil size={14} /> My details</button>
                          )}
                        </div>
                      </div>
                      <div className="mt-3 space-y-1">
                        {member.email && <p className="text-xs text-muted-foreground flex items-center gap-1.5"><Mail size={11} />{member.email}</p>}
                        {member.phone && <p className="text-xs text-muted-foreground flex items-center gap-1.5"><Phone size={11} />{formatPhone(member.phone)}</p>}
                        {member.committee && <p className="text-xs text-muted-foreground">Committee: {member.committee}</p>}
                        {member.board_start_date && <p className="text-xs text-muted-foreground">On board since {format(parseISO(member.board_start_date), "MMM yyyy")}</p>}
                        {member.role === "ED"
                          ? (member.hire_date || member.term_start) && <p className="text-xs text-muted-foreground">Date of hire: {format(parseISO(member.hire_date || member.term_start), "MMM d, yyyy")}</p>
                          : member.term_end && <p className="text-xs text-muted-foreground">Term ends: {format(parseISO(member.term_end), "MMM yyyy")}</p>}
                      </div>
                    </div>;
                  })}
                </div>
              </div>
            );
          })}
          {members.length === 0 && (
            <div className="text-center py-16 text-muted-foreground">
              <User size={40} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">No board members yet</p>
            </div>
          )}
        </div>
      )}

      <BoardMemberRosterDialog open={rosterOpen} onClose={() => setRosterOpen(false)} members={members} />

      {linkMember && (
        <BoardMemberLoginLinkDialog open={!!linkMember} onClose={() => setLinkMember(null)} member={linkMember} />
      )}

      {selfEditMember && (
        <BoardSelfProfileDialog
          open={!!selfEditMember}
          member={selfEditMember}
          onClose={() => setSelfEditMember(null)}
          onSaved={(updated) => {
            setMembers(prev => prev.map(m => m.id === updated.id ? { ...m, ...updated } : m));
            setSelfEditMember(null);
          }}
        />
      )}
    </div>
  );
}