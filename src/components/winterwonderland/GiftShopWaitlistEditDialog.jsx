import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Loader2, Plus, UserPen } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import GiftShopWaitlistChildEditor from '@/components/winterwonderland/GiftShopWaitlistChildEditor';

const emptyChild = () => ({
  child_name: '',
  age_band: '',
  gift_count: 1,
  gift_1_recipient: '',
  gift_1_gender: '',
  gift_2_recipient: '',
  gift_2_gender: '',
});

// Corrects a waiting family's details — the name and number staff reach them on,
// and the children they would bring. The family keeps its place in the line; only
// the details change.
export default function GiftShopWaitlistEditDialog({ row, open, onOpenChange, onSaved }) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [children, setChildren] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !row) return;
    setName(row.guardian_name || '');
    setPhone(row.guardian_phone || '');
    setEmail(row.guardian_email || '');
    setNotes(row.notes || '');
    setChildren((row.children || []).length ? row.children.map(child => ({ ...emptyChild(), ...child })) : [emptyChild()]);
  }, [open, row]);

  const updateChild = (index, child) => {
    setChildren(current => current.map((item, i) => (i === index ? child : item)));
  };

  const removeChild = (index) => {
    setChildren(current => current.filter((_, i) => i !== index));
  };

  const save = async (event) => {
    event.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    // A child with no name is not a child — drop the blank rows before saving.
    const cleaned = children
      .filter(child => String(child.child_name || '').trim())
      .map(child => ({
        ...child,
        child_name: child.child_name.trim(),
        gift_count: Number(child.gift_count) === 2 ? 2 : 1,
      }));
    setSaving(true);
    try {
      await base44.entities.GiftShopWaitlist.update(row.id, {
        guardian_name: name.trim(),
        guardian_phone: phone.trim(),
        guardian_email: email.trim(),
        notes: notes.trim(),
        children: cleaned,
        child_count: cleaned.length,
      });
      toast({ title: 'Family updated', description: `${name.trim()}'s details are saved.` });
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      const reason = err?.response?.data?.error || err?.data?.error || err.message;
      toast({ title: 'Could not save', description: reason, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <UserPen className="h-4 w-4" /> Edit family · {row?.guardian_name || 'Family'}
          </DialogTitle>
          <DialogDescription>
            Correcting these details does not change the family's place in the line.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={save} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="waitlist-name">Parent or guardian *</Label>
            <Input
              id="waitlist-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="waitlist-phone">Phone *</Label>
              <Input
                id="waitlist-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(780) 555-0123"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="waitlist-email">Email</Label>
              <Input
                id="waitlist-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Children</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 gap-1 px-2 text-[11px]"
                onClick={() => setChildren(current => [...current, emptyChild()])}
              >
                <Plus className="h-3 w-3" /> Add child
              </Button>
            </div>
            {children.length === 0 && (
              <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                No children listed. Add one so a place can be registered for them.
              </p>
            )}
            {children.map((child, index) => (
              <GiftShopWaitlistChildEditor
                key={index}
                child={child}
                index={index}
                onChange={(next) => updateChild(index, next)}
                onRemove={() => removeChild(index)}
                canRemove={children.length > 1}
              />
            ))}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="waitlist-notes">Notes</Label>
            <Textarea
              id="waitlist-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="text-sm"
              placeholder="Anything staff should know about this family"
            />
          </div>

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !name.trim() || !phone.trim()}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}