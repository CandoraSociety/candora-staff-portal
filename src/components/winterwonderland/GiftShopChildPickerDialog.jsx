import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Pencil, UserPlus } from 'lucide-react';
import { giftShopChildFullName, giftShopTagGifts } from '@/lib/giftShopFamilies';

// A family card can hold siblings. Before editing, the desk picks which child's
// registration it is changing.
export default function GiftShopChildPickerDialog({ family, open, onOpenChange, onPick, onAddChild }) {
  const children = family?.children || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Which child?</DialogTitle>
          <DialogDescription>
            {family?.guardian_name || 'This guardian'} has more than one child registered. Choose the registration to edit.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {children.map(child => (
            <div key={child.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <div className="min-w-0">
                <p className="font-display font-bold text-sm truncate">{giftShopChildFullName(child)}</p>
                <p className="text-xs text-muted-foreground">Age {child.child_age_band || '—'} • {giftShopTagGifts(child)}</p>
              </div>
              <Button size="sm" variant="outline" className="flex-shrink-0" onClick={() => onPick(child)}>
                <Pencil className="h-3.5 w-3.5" /> Edit
              </Button>
            </div>
          ))}
        </div>

        {onAddChild && (
          <Button variant="outline" className="w-full" onClick={onAddChild}>
            <UserPlus className="h-3.5 w-3.5" /> Add another child to this family
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}