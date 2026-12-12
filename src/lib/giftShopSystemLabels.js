import prepareGiftShopTags from '@/lib/prepareGiftShopTags';
import giftShopLabelArtwork from '@/lib/giftShopLabelArtwork';
import dymoQrImage, { dymoQrImageFromLink } from '@/lib/dymoQrImage';
import { dymoLogoImage } from '@/lib/dymoImage';

// Reuse the exact artwork used by direct printing. Nothing is uploaded.
export default async function giftShopSystemLabels({ records = [], families = [], qrLink = '', sentLabelKeys = [] }) {
  const logoPng = await dymoLogoImage();
  if (qrLink) return [{ key: 'checkin', png: await giftShopLabelArtwork('checkin', {}, {
    logoPng, qrPng: await dymoQrImageFromLink(qrLink),
  }) }];
  const sent = new Set(sentLabelKeys);
  const tags = await prepareGiftShopTags(records);
  const children = await Promise.all(tags.filter(tag => !sent.has(`child:${tag.id}`)).map(async tag => ({
    key: `child:${tag.id}`,
    png: await giftShopLabelArtwork('child', tag, { logoPng, qrPng: await dymoQrImage(tag) }),
  })));
  const guardians = await Promise.all(families.map(async (family, index) => sent.has(`guardian:${index}`) ? null : ({
    key: `guardian:${index}`, png: await giftShopLabelArtwork('guardian', family, { logoPng }),
  })));
  return [...children, ...guardians.filter(Boolean)];
}