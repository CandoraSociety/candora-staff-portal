import React from 'react';
import useGiftShopTagPrinting from '@/lib/useGiftShopTagPrinting';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FileText, Printer, X } from 'lucide-react';
import { giftShopAgeBandLabel, giftShopChildFullName, giftShopGiftRows, giftShopGuardianName, giftShopSlotLabel } from '@/lib/giftShopFamilies';
import GiftShopNameTag from '@/components/winterwonderland/GiftShopNameTag';
import GiftShopGuardianTag from '@/components/winterwonderland/GiftShopGuardianTag';

import GiftShopPrinterSetup from '@/components/winterwonderland/GiftShopPrinterSetup';
import GiftShopSystemPrintButton from '@/components/winterwonderland/GiftShopSystemPrintButton';
import { CANDORA_BRAND } from '@/lib/candoraBrand';
import { elfFormLink, qrImageUrl } from '@/lib/giftShopElf';

// Printable name tag stickers, one per signed-in child: the order number handed
// out at sign-in, the child's first name, the parent or guardian with them, their
// slot, how many gifts (M/F), and a QR code an elf scans to open that child's
// form on their phone.
// Shown as a dialog on top of sign-in, so staff can print a family's tags
// without leaving the family they are signing in.
export default function GiftShopNameTagSheet({ tags, family, onClose }) {
  const open = !!tags?.length;
  const { ready, families, dymo, setDymo, printing, printError, print, preparing, printed } = useGiftShopTagPrinting(tags, family);

  // Printing waits for the QR codes to finish loading, or they come out blank.
  const printWith = async ({ bodyClass, page, selector }) => {
    await Promise.all(
      Array.from(document.querySelectorAll(selector))
        .map(img => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())),
    );

    const pageStyle = document.createElement('style');
    pageStyle.textContent = page;
    document.head.appendChild(pageStyle);

    const cleanup = () => {
      document.body.classList.remove(bodyClass);
      pageStyle.remove();
      window.removeEventListener('afterprint', cleanup);
    };

    document.body.classList.add(bodyClass);
    window.addEventListener('afterprint', cleanup);
    window.print();
  };

  // Direct DYMO printing remains automatic. The system-dialog option uses the
  // same label artwork without requiring DYMO's separate browser service.

  // For anyone who would rather work from paper than scan the tag: the same
  // codes, one row per child, on a normal letter page.
  const printSheet = () => printWith({
    bodyClass: 'giftshop-elf-printing',
    page: '@page { size: letter; margin: 0.5in; }',
    selector: '.giftshop-elf-sheet img',
  });

  const close = () => {
    document.body.classList.remove('giftshop-tag-printing', 'giftshop-elf-printing');
    onClose();
  };

  if (!open) return null;

  const total = ready.length + families.length;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent data-giftshop-tag-dialog className="z-[10050] max-w-3xl">
        <DialogTitle className="no-print font-display text-lg">
          {total === 1 ? 'Name tag ready' : `${total} name tags ready`}
        </DialogTitle>

        <div className="no-print flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={print} disabled={printing || preparing || !ready.length} aria-busy={printing || preparing}>
            <Printer className="h-3.5 w-3.5" />
            {preparing ? 'Preparing name tags…' : printing ? 'Sending to DYMO…' : `${printed ? 'Reprint' : 'Print'} ${total === 1 ? 'name tag' : `${total} name tags`}`}
          </Button>
          <GiftShopSystemPrintButton records={ready} families={families} disabled={printing || preparing || !ready.length} />
          <Button size="sm" variant="outline" onClick={printSheet}>
            <FileText className="h-3.5 w-3.5" /> Print paper forms
          </Button>
          <Button size="sm" variant="secondary" onClick={close}>
            <X className="h-3.5 w-3.5" /> Done
          </Button>
        </div>

        {printError && <p role="alert" className="no-print text-sm text-destructive">{printError}</p>}
        {printed && !printing && <p role="status" className="no-print text-sm text-success">Name tags sent to DYMO.</p>}
        {!dymo && !preparing && !printError && <p role="status" className="no-print text-sm text-muted-foreground">Sign-in saved. Name tags will be sent automatically when the printer connects.</p>}

        <div className="giftshop-tag-sheet bg-white rounded-xl p-4">
          <p className="no-print text-xs text-muted-foreground mb-3">
            Kids Gift Shop — name tag stickers. Elves scan the QR code, enter their name and the desk PIN to see who the child is buying for.
          </p>
          {dymo ? (
            <p className="no-print text-xs text-muted-foreground mb-3">
              Printing straight to {dymo.printer} at the label's own 2.3 × 4 in size — no print dialog.
            </p>
          ) : (
            <div className="no-print mb-3">
              <GiftShopPrinterSetup target={dymo} onReady={setDymo} />
            </div>
          )}
          <div className="giftshop-tag-grid flex flex-wrap gap-3">
            {ready.map(tag => <GiftShopNameTag key={tag.id} tag={tag} />)}
            {families.map(family => <GiftShopGuardianTag key={family.key} family={family} />)}
          </div>
        </div>

        {/* Paper version of the volunteer's form — hidden on screen, printed as
            one letter-page form per child for elves who would rather work by hand. */}
        <div className="giftshop-elf-sheet">
          <div className="giftshop-elf-head">
            <img src={CANDORA_BRAND.logoUrl} alt="Candora" />
            <div>
              <p className="giftshop-elf-title">Kids Gift Shop — Elf paper forms</p>
              <p className="giftshop-elf-sub">
                {ready.length} {ready.length === 1 ? 'child' : 'children'} · One form per child · Candora Winter Wonderland
              </p>
            </div>
          </div>

          <div className="giftshop-elf-instructions">
            <p className="giftshop-elf-instructions-title">How to fill in this form</p>
            <ol>
              <li>Write what the child picked on the line under each gift.</li>
              <li>Tick the box when the child is returned to their parent or guardian.</li>
              <li>Write your name, then hand the form to the registration desk.</li>
            </ol>
            <p className="giftshop-elf-note">
              The QR code opens the same form on a phone, for anyone who would rather tap than write.
            </p>
          </div>

          <div className="giftshop-elf-forms">
            {ready.map(tag => (
              <div key={tag.id} className="giftshop-elf-form">
                <div className="giftshop-elf-form-top">
                  <div className="giftshop-elf-order-box">{tag.check_in_sequence || '–'}</div>
                  <div className="giftshop-elf-ident">
                    <p className="giftshop-elf-name">{giftShopChildFullName(tag)}</p>
                    <p className="giftshop-elf-meta">
                      {[
                        tag.child_age_band ? giftShopAgeBandLabel(tag.child_age_band) : '',
                        giftShopSlotLabel(tag.time_slot),
                      ].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  {tag.elf_token && (
                    <img
                      className="giftshop-elf-qr"
                      src={qrImageUrl(elfFormLink(tag.elf_token), 400)}
                      alt={`QR code for ${giftShopChildFullName(tag)}`}
                    />
                  )}
                </div>

                <div className="giftshop-elf-guardian">
                  <span className="giftshop-elf-label">Parent / guardian</span>
                  <p className="giftshop-elf-guardian-name">{giftShopGuardianName(tag) || 'Not recorded'}</p>
                  {(tag.parent_guardian_phone || tag.parent_guardian_email) && (
                    <p className="giftshop-elf-meta">
                      {[tag.parent_guardian_phone, tag.parent_guardian_email].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>

                <div className="giftshop-elf-gifts">
                  <span className="giftshop-elf-label">What did they pick?</span>
                  {giftShopGiftRows(tag).map(gift => (
                    <div key={gift.index} className="giftshop-elf-gift">
                      <p className="giftshop-elf-gift-who">
                        Gift {gift.index} — For {gift.who}{gift.gender ? ` (${gift.gender})` : ''}
                      </p>
                      <div className="giftshop-elf-write-line" />
                    </div>
                  ))}
                </div>

                <div className="giftshop-elf-signoff">
                  <p className="giftshop-elf-return">
                    <span className="giftshop-elf-box" />Returned to parent / guardian
                  </p>
                  <p className="giftshop-elf-elfname">
                    Elf name <span className="giftshop-elf-sign-line" />
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}