import createGiftShopLabelCanvas, { labelImage, labelText } from '@/lib/giftShopLabelCanvas';
import { giftShopAgeBandLabel, giftShopChildFirstName, giftShopFamilyChildNames, giftShopGuardianName, giftShopSlotLabel, giftShopTagGifts } from '@/lib/giftShopFamilies';

// Compose the complete 4 × 2 inch face once. DYMO receives ONE image with an
// explicit physical bounding box, never individually auto-fitted text objects.
export default async function giftShopLabelArtwork(kind, record, { qrPng, logoPng } = {}) {
  const { canvas, context: ctx } = createGiftShopLabelCanvas();
  const text = (...args) => labelText(ctx, ...args);
  if (kind === 'child') {
    text(record.check_in_sequence ?? '', 18, 165, 235, 280, 62);
    ctx.fillRect(265, 30, 5, 540);
    text(giftShopChildFirstName(record), 294, 24, 565, 180, 34);
    text([giftShopSlotLabel(record.time_slot), giftShopAgeBandLabel(record.child_age_band)].filter(Boolean).join(' · '), 294, 215, 565, 100, 13);
    text(`Parent/Guardian: ${giftShopGuardianName(record) || 'Not recorded'}`, 294, 328, 565, 115, 12, false);
    text(giftShopTagGifts(record), 294, 457, 565, 120, 15);
    ctx.imageSmoothingEnabled = false;
    await labelImage(ctx, qrPng, 885, 35, 285, 285);
    ctx.imageSmoothingEnabled = true;
    await labelImage(ctx, logoPng, 950, 355, 155, 155);
    text('KGS', 885, 530, 285, 40, 9, true, 'center');
  } else if (kind === 'guardian') {
    text('Parent/Guardian', 30, 25, 880, 65, 14);
    text(record.guardian_name || 'Parent / Guardian', 30, 115, 895, 205, 34);
    text(giftShopSlotLabel(record.time_slot), 30, 340, 895, 75, 15);
    const children = giftShopFamilyChildNames(record);
    if (children.length) text(`Shopper's name: ${children.join(' · ')}`, 30, 435, 895, 140, 14);
    await labelImage(ctx, logoPng, 970, 160, 190, 190);
    text('KGS', 950, 385, 225, 55, 13, true, 'center');
  } else {
    ctx.imageSmoothingEnabled = false;
    await labelImage(ctx, qrPng, 25, 25, 550, 550);
    ctx.imageSmoothingEnabled = true;
    text('Scan to Check-In\nto Kids Gift Shop', 610, 30, 555, 215, 24, true, 'center');
    text('Scan with your phone camera.\nEnter your six-digit code and name.', 610, 265, 555, 140, 13, false, 'center');
    await labelImage(ctx, logoPng, 825, 425, 125, 125);
    text('KGS', 610, 558, 555, 35, 8, true, 'center');
  }
  return canvas.toDataURL('image/png').split(',')[1];
}