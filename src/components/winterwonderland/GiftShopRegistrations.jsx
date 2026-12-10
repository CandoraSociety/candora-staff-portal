import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, ExternalLink, Copy, Link2, MessageSquare, Clock, FlaskConical, Download } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { generalRegistrationLink } from '@/lib/giftShopInvites';
import { isPreviewMode } from '@/lib/previewMode';
import GiftShopMessageDialog from '@/components/winterwonderland/GiftShopMessageDialog';
import KidsGiftShopRegistrationDialog from '@/components/centralreg/KidsGiftShopRegistrationDialog';
import GiftShopFamilyCard from '@/components/winterwonderland/GiftShopFamilyCard';
import GiftShopCheckInDialog from '@/components/winterwonderland/GiftShopCheckInDialog';
import GiftShopRegistrationEditDialog from '@/components/winterwonderland/GiftShopRegistrationEditDialog';
import GiftShopChildPickerDialog from '@/components/winterwonderland/GiftShopChildPickerDialog';
import GiftShopAddChildDialog from '@/components/winterwonderland/GiftShopAddChildDialog';
import GiftShopDeleteRegistrationDialog from '@/components/winterwonderland/GiftShopDeleteRegistrationDialog';
import GiftShopSlotBoard from '@/components/winterwonderland/GiftShopSlotBoard';
import GiftShopRegistrationSources from '@/components/winterwonderland/GiftShopRegistrationSources';
import { KIDS_GIFT_SHOP_TIME_SLOTS, KIDS_GIFT_SHOP_SLOT_CAPACITY, KIDS_GIFT_SHOP_SLOT_RESERVES } from '@/lib/centralRegConstants';
import { groupGiftShopFamilies, giftShopSlotCounts, giftShopAgeBandCounts, giftShopGiftTally, giftShopGiftGenderByAgeBand, giftShopRecipientLabel, giftShopMessageFamilies } from '@/lib/giftShopFamilies';
import { useGiftShopRegistrations } from '@/lib/useGiftShopRegistrations';
import { useGiftShopTexts } from '@/lib/useGiftShopTexts';
import { useGiftShopEventDetails } from '@/lib/giftShopEvent';
import { downloadRegistrations } from '@/lib/giftShopExport';
import moment from 'moment';

// Kids Gift Shop registration tab — the children signed up for a shopping slot,
// with each slot's remaining places.
export default function GiftShopRegistrations() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState(null);
  const [slot, setSlot] = useState('');
  const [order, setOrder] = useState('slot');
  const [messageOpen, setMessageOpen] = useState(false);
  const [editingChild, setEditingChild] = useState(null);
  const [pickingFamily, setPickingFamily] = useState(null);
  const [addingFamily, setAddingFamily] = useState(null);
  const [deletingFamily, setDeletingFamily] = useState(null);
  const { toast } = useToast();
  // Always the published app's address — never the builder preview's, which
  // would hand families a link that only works for the builder.
  const generalLink = generalRegistrationLink();
  // The closing day comes from this year's event setup, so next year's dates
  // are reflected here without editing the copy.
  const { setup: eventSetup } = useGiftShopEventDetails();
  const registrationClosesLabel = eventSetup?.registration_closes
    ? moment(eventSetup.registration_closes).format('MMMM D')
    : 'December 9th';

  const copyGeneralLink = async () => {
    await navigator.clipboard.writeText(generalLink);
    toast({ title: 'Link copied', description: 'Paste it wherever you want to share it.' });
  };

  const { data: registrations = [], isLoading, refresh } = useGiftShopRegistrations();
  const { texts, refresh: refreshTexts } = useGiftShopTexts();

  const active = registrations.filter(r => !['declined', 'withdrawn'].includes(r.status));
  const giftsRequested = active.reduce((sum, r) => sum + (r.gift_count || 1), 0);
  const giftTally = giftShopGiftTally(active);
  const giftByAgeBand = giftShopGiftGenderByAgeBand(active);
  const byRecipient = Object.entries(giftTally.recipients)
    .map(([value, count]) => ({ value, count, label: giftShopRecipientLabel(value) }))
    .sort((a, b) => b.count - a.count);
  const counts = giftShopSlotCounts(active);
  const ageBands = giftShopAgeBandCounts(active);
  const openSlots = KIDS_GIFT_SHOP_TIME_SLOTS.filter(s => (counts[s.value] || 0) < KIDS_GIFT_SHOP_SLOT_CAPACITY).length;
  const spacesLeft = KIDS_GIFT_SHOP_TIME_SLOTS.reduce(
    (sum, s) => sum + Math.max(0, KIDS_GIFT_SHOP_SLOT_CAPACITY - (counts[s.value] || 0)),
    0
  );
  // Of the places still free, how many are held back for invitations and the
  // the registrar, and how many the public link can actually take.
  const spacesHeld = KIDS_GIFT_SHOP_TIME_SLOTS.reduce(
    (sum, s) => sum + Math.min(
      KIDS_GIFT_SHOP_SLOT_RESERVES[s.value] || 0,
      Math.max(0, KIDS_GIFT_SHOP_SLOT_CAPACITY - (counts[s.value] || 0))
    ),
    0
  );
  const spacesPublic = spacesLeft - spacesHeld;
  // The moment a family registered — the earliest of its children's rows.
  const registeredAt = (family) => family.children
    .map(c => c.created_date)
    .filter(Boolean)
    .sort()[0] || '';
  // Siblings registered by the same guardian into the same slot share one card.
  const families = groupGiftShopFamilies(active).sort((a, b) => (
    order === 'slot'
      ? (a.time_slot || '').localeCompare(b.time_slot || '')
      : order === 'newest'
        ? registeredAt(b).localeCompare(registeredAt(a))
        : registeredAt(a).localeCompare(registeredAt(b))
  ));
  const familySizes = families.map(f => (f.children || []).length);
  const sizeCounts = familySizes.reduce((acc, n) => ({ ...acc, [n]: (acc[n] || 0) + 1 }), {});
  const modeFamilySize = familySizes.length
    ? Number(Object.keys(sizeCounts).reduce((best, n) =>
        sizeCounts[n] > sizeCounts[best] || (sizeCounts[n] === sizeCounts[best] && Number(n) > Number(best))
          ? n : best))
    : 0;
  const modeFamilyCount = sizeCounts[modeFamilySize] || 0;
  const modeFamilyPercent = familySizes.length
    ? Math.round((modeFamilyCount / familySizes.length) * 100)
    : 0;
  const largestFamily = familySizes.length ? Math.max(...familySizes) : 0;
  // Every registered family, with the stage it is in, so a message can go to
  // everyone, one status, or chosen families.
  const messageFamilies = giftShopMessageFamilies(active);

  // A card can hold siblings — ask which child before opening the editor.
  const handleEditFamily = (family) => {
    if ((family.children || []).length > 1) setPickingFamily(family);
    else setEditingChild(family.children[0]);
  };

  // A new child joins the family it was added from, so the card stays together.
  const handleAddChild = (family) => {
    setPickingFamily(null);
    setEditingChild(null);
    if (family) setAddingFamily(family);
  };
  const familyOfChild = (child) => families.find(f => (f.children || []).some(c => c.id === child?.id));

  return (
    <div className="space-y-4">
      <Card className="border-primary/40 bg-gradient-to-br from-primary/10 via-card to-card">
        <CardContent className="pt-5 space-y-2">
          <div className="flex items-start gap-2">
            <span className="h-6 w-6 rounded-md bg-gradient-to-br from-accent to-highlight flex items-center justify-center flex-shrink-0 shadow-sm">
              <Link2 className="h-3.5 w-3.5 text-white" />
            </span>
            <div>
              <p className="text-sm font-semibold">General registration link</p>
              <p className="text-sm text-muted-foreground">
                Open to everyone — share it however you like. It closes on {registrationClosesLabel}, or as soon as every shopping time is full. Places held for invited families and registrar registrations are not offered on this link.
              </p>
            </div>
          </div>
          <p className="text-xs bg-card border border-primary/30 rounded px-2 py-1 break-all text-accent">{generalLink}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={copyGeneralLink}><Copy className="h-3.5 w-3.5" /> Copy link</Button>
            <Button size="sm" variant="outline" onClick={() => window.open(generalLink, '_blank', 'noopener')}>
              <ExternalLink className="h-3.5 w-3.5" /> Open form
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-primary/40 bg-gradient-to-br from-primary/10 via-card to-card">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-accent">Registrations</p>
            <p className="text-2xl font-bold text-accent">{active.length}</p>
            <div className="mt-2 flex items-center gap-4 border-t border-primary/30 pt-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Ages 0–5</span>
                <span className="border-l border-primary/40 pl-2 text-base font-bold leading-none text-accent">{ageBands['0-5']}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Ages 6–16</span>
                <span className="border-l border-primary/40 pl-2 text-base font-bold leading-none text-highlight">{ageBands['6-16']}</span>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-4 border-t border-primary/30 pt-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Families registered</span>
                <span className="border-l border-primary/40 pl-2 text-base font-bold leading-none text-accent">{families.length}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Mode family size</span>
                <span className="border-l border-primary/40 pl-2 text-base font-bold leading-none text-highlight">
                  {modeFamilySize}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">({modeFamilyPercent}%)</span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Largest family</span>
                <span className="border-l border-primary/40 pl-2 text-base font-bold leading-none text-accent">{largestFamily}</span>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-highlight/30 bg-gradient-to-br from-highlight/10 via-card to-card">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-highlight">Gifts requested</p>
            <p className="text-2xl font-bold text-highlight">{giftsRequested}</p>
            <div className="mt-2 flex items-center gap-4 border-t border-highlight/30 pt-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Female gifts</span>
                <span className="border-l border-highlight/30 pl-2 text-base font-bold leading-none text-highlight">{giftTally.female}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Male gifts</span>
                <span className="border-l border-highlight/30 pl-2 text-base font-bold leading-none text-accent">{giftTally.male}</span>
              </div>
            </div>
            <div className="mt-2 space-y-1 border-t border-highlight/30 pt-2">
              {[
                { key: '0-5', label: 'Ages 0–5' },
                { key: '6-16', label: 'Ages 6–16' },
              ].map(({ key, label }) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">{label}</span>
                  <span className="text-xs leading-none text-muted-foreground">
                    Female <span className="text-sm font-bold text-highlight">{giftByAgeBand[key].female}</span>
                    <span className="mx-1">·</span>
                    Male <span className="text-sm font-bold text-accent">{giftByAgeBand[key].male}</span>
                  </span>
                </div>
              ))}
            </div>
            {byRecipient.length > 0 && (
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                {byRecipient.map(r => `${r.label} ${r.count}`).join(' · ')}
              </p>
            )}
          </CardContent>
        </Card>
        <Card className="border-accent/25 bg-gradient-to-br from-accent/10 via-card to-card">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-accent">Slots still open</p>
            <p className="text-2xl font-bold text-accent">{openSlots} <span className="text-sm font-semibold text-accent/70">of {KIDS_GIFT_SHOP_TIME_SLOTS.length}</span></p>
            <div className="mt-2 flex items-center gap-2 border-t border-accent/25 pt-2">
              <span className="text-xs text-muted-foreground">Spaces left in total</span>
              <span className="border-l border-accent/30 pl-2 text-base font-bold leading-none text-accent">{spacesLeft}</span>
            </div>
            <div className="mt-2 space-y-1 border-t border-accent/25 pt-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Available on the public link</span>
                <span className="text-sm font-bold leading-none text-accent">{spacesPublic}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Held for invited families &amp; registrar</span>
                <span className="text-sm font-bold leading-none text-highlight">{spacesHeld}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <GiftShopRegistrationSources registrations={active} />

      <div>
        <h2 className="text-lg font-display font-semibold mb-2">Time slots</h2>
        <p className="text-xs text-muted-foreground mb-2">Tap a time to see only the children booked into it.</p>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {KIDS_GIFT_SHOP_TIME_SLOTS.map(s => {
            const remaining = Math.max(0, KIDS_GIFT_SHOP_SLOT_CAPACITY - (counts[s.value] || 0));
            const held = KIDS_GIFT_SHOP_SLOT_RESERVES[s.value] || 0;
            const full = remaining === 0;
            const active = slot === s.value;
            return (
              <button
                key={s.value}
                type="button"
                onClick={() => setSlot(active ? '' : s.value)}
                className={`rounded-md border px-2 py-1.5 text-left transition-colors ${
                  full
                    ? 'border-destructive/30 bg-destructive/5'
                    : 'border-primary/40 bg-primary/5 hover:border-primary'
                } ${active ? 'border-primary bg-primary/15 ring-2 ring-primary/40' : ''}`}
              >
                <p className="text-xs font-medium">{s.label}</p>
                <p className={`text-[10px] font-semibold ${full ? 'text-destructive' : 'text-accent'}`}>
                  {remaining}
                  {held > 0 && <span className="font-normal text-muted-foreground"> · {held} held</span>}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-display font-semibold">Registered children</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md border p-0.5">
            {[
              { value: 'slot', label: 'Shopping time' },
              { value: 'newest', label: 'Newest first' },
              { value: 'oldest', label: 'Oldest first' },
            ].map(o => (
              <Button
                key={o.value}
                size="sm"
                variant={order === o.value ? 'default' : 'ghost'}
                className="h-7 gap-1 px-2 text-[11px]"
                onClick={() => setOrder(o.value)}
              >
                {o.value !== 'slot' && <Clock className="h-3 w-3" />}
                {o.label}
              </Button>
            ))}
          </div>
          <Button size="sm" variant="outline" onClick={() => window.open('/winter-wonderland/kids-gift-shop/children', '_blank', 'noopener')}>
            <ExternalLink className="h-3.5 w-3.5" /> Open in new window
          </Button>
          <Button size="sm" variant="outline" onClick={() => setMessageOpen(true)} disabled={!messageFamilies.length}>
            <MessageSquare className="h-4 w-4" /> Send message
          </Button>
          <Button size="sm" variant="outline" onClick={() => downloadRegistrations(active)} disabled={!active.length}>
            <Download className="h-4 w-4" /> Download list
          </Button>
          {isPreviewMode() && (
            <Button
              size="sm"
              variant="outline"
              className="border-dashed"
              onClick={() => window.open(`${generalLink}?preview_waitlist=1`, '_blank', 'noopener')}
              title="Walk the full-and-waitlist flow without touching real places"
            >
              <FlaskConical className="h-4 w-4" /> Test waitlist
            </Button>
          )}
          <Button size="sm" onClick={() => setDialogOpen(true)}><Plus className="h-4 w-4" /> Register a child</Button>
        </div>
      </div>

      {isLoading ? (
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Loading registrations…</p></CardContent></Card>
      ) : families.length === 0 ? (
        <Card><CardContent className="pt-6 text-center space-y-3"><p className="text-sm text-muted-foreground">No children registered for the Kids Gift Shop yet.</p><Button size="sm" onClick={() => setDialogOpen(true)}><Plus className="h-4 w-4" /> Register a child</Button></CardContent></Card>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Tap a registration to sign the children in and print their name tags.</p>
          <GiftShopSlotBoard
            families={families}
            slot={slot}
            onSelectSlot={setSlot}
            hideSlots
            groupByStage={order === 'slot'}
            emptyText="No children registered for this time slot."
            renderFamily={(family) => (
              <GiftShopFamilyCard
                key={family.key}
                family={family}
                texts={texts}
                onTextsChanged={refreshTexts}
                onClick={() => setSelectedKey(family.key)}
                onEdit={handleEditFamily}
                onDelete={setDeletingFamily}
                showRegisteredAt
              />
            )}
          />
        </div>
      )}

      <KidsGiftShopRegistrationDialog open={dialogOpen} onOpenChange={setDialogOpen} onSaved={refresh} />

      <GiftShopMessageDialog open={messageOpen} onOpenChange={setMessageOpen} families={messageFamilies} />

      <GiftShopCheckInDialog
        family={selectedKey ? families.find(f => f.key === selectedKey) : null}
        open={!!selectedKey}
        onOpenChange={(o) => { if (!o) setSelectedKey(null); }}
        onChanged={refresh}
      />

      <GiftShopChildPickerDialog
        family={pickingFamily}
        open={!!pickingFamily}
        onOpenChange={(o) => { if (!o) setPickingFamily(null); }}
        onPick={(child) => { setPickingFamily(null); setEditingChild(child); }}
        onAddChild={() => handleAddChild(pickingFamily)}
      />

      <GiftShopRegistrationEditDialog
        registration={editingChild}
        open={!!editingChild}
        onOpenChange={(o) => { if (!o) setEditingChild(null); }}
        onSaved={refresh}
        onAddChild={() => handleAddChild(familyOfChild(editingChild))}
      />

      <GiftShopAddChildDialog
        family={addingFamily}
        open={!!addingFamily}
        onOpenChange={(o) => { if (!o) setAddingFamily(null); }}
        onSaved={refresh}
      />

      <GiftShopDeleteRegistrationDialog
        family={deletingFamily}
        open={!!deletingFamily}
        onOpenChange={(o) => { if (!o) setDeletingFamily(null); }}
        onDeleted={refresh}
      />
    </div>
  );
}