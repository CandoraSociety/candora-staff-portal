import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Mail, Phone, Trash2, CheckCircle, Circle, User, Pencil } from "lucide-react";
import { format } from "date-fns";

const ROLES = ["Chair","Vice-Chair","Treasurer","Secretary","Director","ED","Observer"];

// Officers serve two-year terms; directors and observers serve one-year terms.
// The Executive Director is unelected, and an appointed member has no term yet.
const OFFICER_ROLES = ["Chair", "Vice-Chair", "Treasurer", "Secretary"];

function termInfo(member) {
  if (member.appointed || member.role === "ED" || !member.term_start) return null;
  const years = OFFICER_ROLES.includes(member.role) ? 2 : 1;
  const start = new Date(member.term_start);
  const now = new Date();
  const months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  const current = Math.min(years, Math.max(1, Math.floor(months / 12) + 1));
  return { current, years };
}

export default function BoardMembers() {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [form, setForm] = useState({ full_name: "", email: "", role: "Director", phone: "", term_start: "", term_end: "", hire_date: "", bio: "", committee: "", appointed: false, appointed_date: "" });
  const [saving, setSaving] = useState(false);

  const load = async () => { const data = await base44.entities.BoardMember.list(); setMembers(data); setLoading(false); };
  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    // The ED is unelected — a hire date stands in place of a term.
    const payload = form.role === "ED"
      ? { ...form, term_start: "", term_end: "" }
      : { ...form, hire_date: "" };
    if (editingMember) {
      const updated = await base44.entities.BoardMember.update(editingMember.id, payload);
      setMembers(prev => prev.map(m => m.id === editingMember.id ? updated : m));
      setEditingMember(null);
    } else {
      const saved = await base44.entities.BoardMember.create({ ...payload, status: "active" });
      setMembers(prev => [...prev, saved]);
    }
    setForm({ full_name: "", email: "", role: "Director", phone: "", term_start: "", term_end: "", hire_date: "", bio: "", committee: "", appointed: false, appointed_date: "" });
    setShowForm(false);
    setSaving(false);
  };

  const handleEdit = (member) => {
    setEditingMember(member);
    setForm({
      full_name: member.full_name || "",
      email: member.email || "",
      role: member.role || "Director",
      phone: member.phone || "",
      term_start: member.term_start || "",
      term_end: member.term_end || "",
      hire_date: member.hire_date || "",
      bio: member.bio || "",
      committee: member.committee || "",
      appointed: !!member.appointed,
      appointed_date: member.appointed_date || "",
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id) => {
    if (!confirm("Remove this board member?")) return;
    await base44.entities.BoardMember.delete(id);
    setMembers(prev => prev.filter(m => m.id !== id));
  };

  const toggleStatus = async (member) => {
    const newStatus = member.status === "active" ? "inactive" : "active";
    await base44.entities.BoardMember.update(member.id, { status: newStatus });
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

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading text-3xl font-semibold">Board Members</h1>
          <p className="text-muted-foreground text-sm mt-1">{active.length} active members</p>
        </div>
        <button onClick={() => { setEditingMember(null); setForm({ full_name: "", email: "", role: "Director", phone: "", term_start: "", term_end: "", hire_date: "", bio: "", committee: "", appointed: false, appointed_date: "" }); setShowForm(!showForm); }} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition">
          <Plus size={16} /> Add Member
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="bg-card border border-border rounded-xl p-5 mb-6">
          <h3 className="font-semibold mb-4">{editingMember ? `Edit ${editingMember.full_name}` : "New Board Member"}</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="text-sm font-medium mb-1.5 block">Full Name *</label><input required value={form.full_name} onChange={e => setForm({...form, full_name: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" /></div>
            <div><label className="text-sm font-medium mb-1.5 block">Email *</label><input required type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" /></div>
            <div><label className="text-sm font-medium mb-1.5 block">Role</label><select value={form.role} onChange={e => setForm({...form, role: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none">{ROLES.map(r => <option key={r}>{r}</option>)}</select></div>
            <div><label className="text-sm font-medium mb-1.5 block">Phone</label><input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring" /></div>
            {form.role === "ED" ? (
              <div className="sm:col-span-2"><label className="text-sm font-medium mb-1.5 block">Date of Hire</label><input type="date" value={form.hire_date} onChange={e => setForm({...form, hire_date: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none" /><p className="text-xs text-muted-foreground mt-1">The Executive Director is unelected, so the role has no term.</p></div>
            ) : (
              <>
                <div><label className="text-sm font-medium mb-1.5 block">Term Start</label><input type="date" value={form.term_start} onChange={e => setForm({...form, term_start: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none" /></div>
                <div><label className="text-sm font-medium mb-1.5 block">Term End</label><input type="date" value={form.term_end} onChange={e => setForm({...form, term_end: e.target.value})} className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none" /></div>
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
          <div className="flex gap-3 mt-4">
            <button type="button" onClick={() => { setShowForm(false); setEditingMember(null); }} className="flex-1 border border-border rounded-lg py-2 text-sm hover:bg-muted transition">Cancel</button>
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
                    const term = termInfo(member);
                    return (
                    <div key={member.id} className="bg-card border border-border rounded-xl p-4 hover:shadow-sm transition group">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm shrink-0">
                            {member.full_name?.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-sm">{member.full_name}</p>
                            <p className="text-xs text-muted-foreground">{member.role}</p>
                            {member.appointed && (
                              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold text-warning">
                                Appointed — awaiting election
                              </span>
                            )}
                            {term && (
                              <span className="mt-1 inline-flex items-center rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-semibold text-accent">
                                Year {term.current} of {term.years}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition">
                          <button onClick={() => handleEdit(member)} className="p-1.5 text-muted-foreground hover:text-foreground rounded" title="Edit member"><Pencil size={14} /></button>
                          <button onClick={() => toggleStatus(member)} className="p-1.5 text-muted-foreground hover:text-foreground rounded">
                            {member.status === "active" ? <CheckCircle size={14} className="text-green-600" /> : <Circle size={14} />}
                          </button>
                          <button onClick={() => handleDelete(member.id)} className="p-1.5 text-muted-foreground hover:text-destructive rounded"><Trash2 size={14} /></button>
                        </div>
                      </div>
                      <div className="mt-3 space-y-1">
                        {member.email && <p className="text-xs text-muted-foreground flex items-center gap-1.5"><Mail size={11} />{member.email}</p>}
                        {member.phone && <p className="text-xs text-muted-foreground flex items-center gap-1.5"><Phone size={11} />{member.phone}</p>}
                        {member.committee && <p className="text-xs text-muted-foreground">Committee: {member.committee}</p>}
                        {member.role === "ED"
                          ? member.hire_date && <p className="text-xs text-muted-foreground">Date of hire: {format(new Date(member.hire_date), "MMM d, yyyy")}</p>
                          : member.term_end && <p className="text-xs text-muted-foreground">Term ends: {format(new Date(member.term_end), "MMM yyyy")}</p>}
                      </div>
                    </div>
                    );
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
    </div>
  );
}