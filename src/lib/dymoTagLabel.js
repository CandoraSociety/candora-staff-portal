import giftShopLabelArtwork from '@/lib/giftShopLabelArtwork';

// 30256 is the existing 4-inch-wide shipping stock (2-5/16 inches high).
// Keep its actual media definition; changing this to an address-label ID, or
// rotating the stock dimensions with the face, causes driver resizing.
// A fixed 4 × 2 face is placed uniformly inside its printable area. These
// bounds are TWIPS (1440/inch), independent of screen zoom and image DPI.
const wrapArtwork = (png) => `<?xml version="1.0" encoding="utf-8"?>
<DieCutLabel Version="8.0" Units="twips">
  <PaperOrientation>Landscape</PaperOrientation>
  <Id>LargeShipping</Id>
  <PaperName>30256 Shipping</PaperName>
  <DrawCommands>
    <RoundRectangle X="0" Y="0" Width="3331" Height="5715" Rx="270" Ry="270"/>
  </DrawCommands>
  <ObjectInfo>
    <ImageObject>
      <Name>FULL_LABEL_ARTWORK</Name>
      <ForeColor Alpha="255" Red="0" Green="0" Blue="0"/>
      <BackColor Alpha="255" Red="255" Green="255" Blue="255"/>
      <LinkedObjectName></LinkedObjectName>
      <Rotation>Rotation0</Rotation>
      <IsMirrored>False</IsMirrored>
      <IsVariable>False</IsVariable>
      <Image>${png}</Image>
      <ScaleMode>Uniform</ScaleMode>
      <BorderWidth>0</BorderWidth>
      <BorderColor Alpha="0" Red="0" Green="0" Blue="0"/>
      <HorizontalAlignment>Center</HorizontalAlignment>
      <VerticalAlignment>Center</VerticalAlignment>
    </ImageObject>
    <Bounds X="331" Y="280" Width="5280" Height="2640"/>
  </ObjectInfo>
</DieCutLabel>`;

export default async function buildTagLabelXml(tag, images = {}) {
  return wrapArtwork(await giftShopLabelArtwork('child', tag, images));
}

export async function buildGuardianLabelXml(family, images = {}) {
  return wrapArtwork(await giftShopLabelArtwork('guardian', family, images));
}

export async function buildCheckinQrLabelXml(images = {}) {
  return wrapArtwork(await giftShopLabelArtwork('checkin', {}, images));
}