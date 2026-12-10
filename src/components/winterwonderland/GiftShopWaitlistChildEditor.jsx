import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2 } from 'lucide-react';
import GiftShopGiftFields from '@/components/centralreg/GiftShopGiftFields';
import { KIDS_GIFT_SHOP_AGE_BANDS } from '@/lib/centralRegConstants';

// One child on a waiting family's entry — the name and age the shopping place is
// for, and the gifts they would pick. Gifts are asked the same way the public
// registration asks them, so an edited family matches one that registered itself.
export default function GiftShopWaitlistChildEditor({ child, index, onChange, onRemove, canRemove }) {
  const set = (patch) => onChange({ ...child, ...patch });
  const giftCount = Number(child.gift_count) === 2 ? 2 : 1;

  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Child {index + 1}
        </p>
        {canRemove && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-6 w-6 text-muted-foreground hover:text-destructive"
            onClick={onRemove}
            title="Remove this child"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Name *</Label>
          <Input
            value={child.child_name || ''}
            onChange={(e) => set({ child_name: e.target.value })}
            placeholder="Child's name"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Age</Label>
          <Select value={child.age_band || ''} onValueChange={(v) => set({ age_band: v })}>
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              {KIDS_GIFT_SHOP_AGE_BANDS.map(band => (
                <SelectItem key={band.value} value={band.value}>{band.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>How many gifts?</Label>
        <Select
          value={String(giftCount)}
          onValueChange={(v) => set({ gift_count: Number(v) })}
        >
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="1">One gift</SelectItem>
            <SelectItem value="2">Two gifts</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <GiftShopGiftFields
        title="Gift 1"
        recipient={child.gift_1_recipient || ''}
        gender={child.gift_1_gender || ''}
        onRecipient={(v) => set({ gift_1_recipient: v })}
        onGender={(v) => set({ gift_1_gender: v })}
      />
      {giftCount === 2 && (
        <GiftShopGiftFields
          title="Gift 2"
          recipient={child.gift_2_recipient || ''}
          gender={child.gift_2_gender || ''}
          onRecipient={(v) => set({ gift_2_recipient: v })}
          onGender={(v) => set({ gift_2_gender: v })}
        />
      )}
    </div>
  );
}