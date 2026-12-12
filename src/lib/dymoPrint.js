// Send fixed-size Kids Gift Shop artwork through DYMO Connect. The complete
// label face has one physical bounding box; printer-side text fitting cannot
// shrink its individual fields. Browser print settings are not involved.
import buildTagLabelXml, { buildGuardianLabelXml, buildCheckinQrLabelXml } from '@/lib/dymoTagLabel';
import dymoQrImage, { dymoQrImageFromLink } from '@/lib/dymoQrImage';
import { dymoLogoImage } from '@/lib/dymoImage';
import prepareGiftShopTags from '@/lib/prepareGiftShopTags';

import { initializeDymoFramework } from '@/lib/dymoFramework';
export { findDymoPrinter, dymoServiceStatus, dymoBlockedReason } from '@/lib/dymoService';

const send = async (target, labelXml, who) => {
  // Use the same SDK instance that completed the page's connection handshake.
  // Keep the existing fixed-size artwork and graphics-quality label settings.
  const sdk = await initializeDymoFramework();
  const answer = await sdk.printLabelAsync(
    target.printer,
    '<LabelWriterPrintParams><Copies>1</Copies><PrintQuality>BarcodeAndGraphics</PrintQuality></LabelWriterPrintParams>',
    labelXml,
    '',
  );
  // PrintLabel is a void operation: an empty/null response is normal success.
  if (answer === false || /^false$/i.test(String(answer ?? '').trim())) {
    throw new Error(`DYMO did not accept the name tag for ${who}.`);
  }
};

// The parent or guardian's own tag, printed by the computer the family checked
// in at — so it always reaches the DYMO attached to that machine.
export async function printDymoGuardianTag(family, target) {
  const logoPng = await dymoLogoImage();
  await send(target, await buildGuardianLabelXml(family, { logoPng }), family.guardian_name || 'the parent or guardian');
}

// The check-in desk's own QR code, printed on a label so a fresh sticker can be
// put over the old one whenever the desk code changes.
export async function printDymoCheckinQr(link, target) {
  const qrPng = await dymoQrImageFromLink(link);
  const logoPng = await dymoLogoImage();
  await send(target, await buildCheckinQrLabelXml({ qrPng, logoPng }), 'the check-in desk');
}

// Prepare every QR before sending anything, then submit each tag exactly once.
// Never retry a successful job or silently remove the volunteer's QR code.
// Each family also gets one tag for the parent or guardian, listing their children.
export default async function printDymoTags(records, target, families = [], progress = {}) {
  const tags = await prepareGiftShopTags(records);
  const sent = progress.sentLabelKeys || new Set();
  const waiting = tags.filter(tag => !sent.has(`child:${tag.id}`));
  const qrImages = await Promise.all(waiting.map(dymoQrImage));
  const logoPng = await dymoLogoImage();
  const submit = async (key, xml, who) => {
    if (sent.has(key)) return;
    await progress.beforeLabel?.(key);
    await send(target, xml, who);
    await progress.afterLabel?.(key);
  };
  for (let index = 0; index < waiting.length; index++) {
    const tag = waiting[index];
    await submit(`child:${tag.id}`, await buildTagLabelXml(tag, { qrPng: qrImages[index], logoPng }), tag.child_name || 'this child');
  }
  for (let index = 0; index < families.length; index++) {
    const family = families[index];
    await submit(`guardian:${index}`, await buildGuardianLabelXml(family, { logoPng }), family.guardian_name || 'the parent or guardian');
  }
}