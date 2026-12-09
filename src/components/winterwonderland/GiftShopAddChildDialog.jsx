import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertTriangle } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import GiftFields from '@/components/centralreg/GiftShopGiftFields';
import { KIDS_GIFT_SHOP_SLOT_CAPACITY, KIDS_GIFT_SHOP_AGE_BANDS, today } from '@/lib/centralRegConstants';
import { giftShopAsksGiftGender, giftShopGiftGender, giftShopSlotCounts, giftShopSlotLabel } from '@/lib/giftShopFamilies';
import { useGiftShopRegistrations } from '@/lib/useGiftShopRegistrations';

const emptyForm = () => ({
  child_name: '',
  age_band: '',
  gift_count: '1',
  gift_1: '',
  gift_1_rec: '',
  gift_2: '',
  gift_2_rec: '',
});

// Add another child to a family already registered for the Kids Gift Shop. The
// new child joins the same guardian and the same shopping time, so they sit on
// the family's existing card, and they keep the family's check-in code.
export default function GiftShopAddChildDialog({ family, open, onOpenChange, onSaved }) {
  const { toast } = useToast();
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  // Staff can deliberately take a full shopping time over its limit to keep a
  // family together — the new child is the only thing allowed past capacity.
  const [override, setOverride] = useState(false);

  const { data: registrations = [], refresh } = useGiftShopRegistrations();
  const counts = giftShopSlotCounts(registrations);
  const remaining = Math.max(0, KIDS_GIFT_SHOP_SLOT_CAPACITY - (counts[family?.time_slot] || 0));
  const slotFull = remaining < 1;
  const overBy = Math.max(0, (counts[family?.time_slot] || 0) + 1 - KIDS_GIFT_SHOP_SLOT_CAPACITY);

  useEffect(() => {
    if (open) {
      setForm(emptyForm());
      setSaving(false);
      setOverride(false);
      refresh();
    }
  }, [open, family?.key]);

  const set = (field, value) => setForm(f => ({ ...f, [field]: value }));

  const handleSave = async () => {
    if (!form.child_name.trim()) return toast({ title: "The child's name is required", variant: 'destructive' });
    if (!form.age_band) return toast({ title: 'Select the age', variant: 'destructive' });
    if (!form.gift_1_rec) return toast({ title: 'Select who the first gift is for (for example Mother or Uncle)', variant: 'destructive' });
    if (giftShopAsksGiftGender(form.gift_1_rec) && !form.gift_1) return toast({ title: 'Select the gender of the first gift', variant: 'destructive' });
    if (form.gift_count === '2' && !form.gift_2_rec) return toast({ title: 'Select who the second gift is for (for example Mother or Uncle)', variant: 'destructive' });
    if (form.gift_count === '2' && giftShopAsksGiftGender(form.gift_2_rec) && !form.gift_2) return toast({ title: 'Select the gender of the second gift', variant: 'destructive' });
    if (!family?.time_slot) return toast({ title: 'This family has no shopping time recorded', variant: 'destructive' });
    if (slotFull && !override) return toast({ title: 'That time slot is full', description: 'Tick the box to add this child over the limit, or move the family to another slot first.', variant: 'destructive' });

    const childName = form.child_name.trim();
    const childParts = childName.split(/\s+/);
    const guardianName = (family.guardian_name || '').trim();
    const guardianParts = guardianName.split(/\s+/);
    const childLast = childParts.slice(1).join(' ') || (guardianParts.length > 1 ? guardianParts[guardianParts.length - 1] : '');
    const sibling = (family.children || [])[0];

    setSaving(true);
    try {
      await base44.entities.ProgramRegistration.create({
        participant_first_name: childParts[0],
        participant_last_name: childLast,
        participant_name: childName,
        participant_phone: family.guardian_phone || '',
        participant_email: family.guardian_email || '',
        program_portal: 'other',
        program_name: 'Kids Gift Shop',
        registration_date: today(),
        status: 'approved',
        parent_guardian_name: guardianName,
        parent_guardian_phone: family.guardian_phone || '',
        parent_guardian_email: family.guardian_email || '',
        child_name: childName,
        child_age_band: form.age_band,
        gift_count: Number(form.gift_count),
        gift_1_gender: giftShopGiftGender(form.gift_1_rec, form.gift_1) || undefined,
        gift_2_gender: form.gift_count === '2' ? (giftShopGiftGender(form.gift_2_rec, form.gift_2) || undefined) : undefined,
        gift_1_recipient: form.gift_1_rec,
        gift_2_recipient: form.gift_count === '2' ? form.gift_2_rec : undefined,
        time_slot: family.time_slot,
        // One code covers the whole family, so the new child keeps the one already sent.
        checkin_code: sibling?.checkin_code || undefined,
      });
      toast({ title: 'Child added', description: `${childName} — ${giftShopSlotLabel(family.time_slot)}` });
      refresh();
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      toast({ title: 'Could not add the child', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add another child</DialogTitle>
          <DialogDescription>
            Another child joins {family?.guardian_name || 'this guardian'}'s registration and the same shopping time.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-3">
            <p className="text-sm font-semibold">Child</p>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5"><Label>Child's name *</Label><Input value={form.child_name} onChange={e => set('child_name', e.target.value)} /></div>
              <div className="space-y-1.5">
                <Label>Age *</Label>
                <Select value={form.age_band} onValueChange={v => set('age_band', v)}>
                  <SelectTrigger><SelectValue placeholder="Select age" /></SelectTrigger>
                  <SelectContent>{KIDS_GIFT_SHOP_AGE_BANDS.map(a => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>How many gifts *</Label>
                <Select value={form.gift_count} onValueChange={v => set('gift_count', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 gift</SelectItem>
                    <SelectItem value="2">2 gifts</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <GiftFields
              title="Gift 1"
              gender={form.gift_1}
              recipient={form.gift_1_rec}
              onGender={v => set('gift_1', v)}
              onRecipient={v => set('gift_1_rec', v)}
            />
            <GiftFields
              title="Gift 2"
              gender={form.gift_2}
              recipient={form.gift_2_rec}
              onGender={v => set('gift_2', v)}
              onRecipient={v => set('gift_2_rec', v)}
              disabled={form.gift_count !== '2'}
            />
          </div>

          <div className="rounded-lg border p-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Shopping time</p>
              <p className="text-xs text-muted-foreground">{remaining} place{remaining === 1 ? '' : 's'} left</p>
            </div>
            <p className="mt-1 text-sm text-accent">{giftShopSlotLabel(family?.time_slot)}</p>
            <p className="mt-1 text-xs text-muted-foreground">The family's time — change it from the child's edit screen if it needs to move.</p>
            {slotFull && (
              <div className="mt-2 rounded-md border border-warning/40 bg-warning/10 p-2.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-warning">
                  <AlertTriangle className="h-3.5 w-3.5" /> This time is full
                </p>
                <label className="mt-1.5 flex cursor-pointer items-start gap-2 text-xs text-foreground">
                  <Checkbox checked={override} onCheckedChange={v => setOverride(!!v)} className="mt-0.5" />
                  <span>
                    Add this child anyway — the family is already booked for {giftShopSlotLabel(family?.time_slot)}
                    {overBy > 0 ? ` and would go ${overBy} over the limit` : ''}.
                  </span>
                </label>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || (slotFull && !override)}>
            {saving ? 'Saving…' : slotFull ? 'Add child over limit' : 'Add child'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}