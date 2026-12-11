// A Kids Gift Shop name tag as a DYMO label file, so the label printer can be
// driven directly at its own 2.3 x 4 in label size — no browser print dialog.
// Coordinates are twips (1440 per inch) on a landscape 30256 Shipping label.
import {
  giftShopAgeBandLabel,
  giftShopChildFirstName,
  giftShopFamilyChildNames,
  giftShopGuardianName,
  giftShopSlotLabel,
  giftShopTagGifts,
} from '@/lib/giftShopFamilies';

const escapeXml = (value) => String(value ?? '').replace(/[<>&"']/g, c => (
  { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]
));

const textObject = ({ name, x, y, width, height, size, bold = false, align = 'Left', text }) => `
  <ObjectInfo>
    <TextObject>
      <Name>${name}</Name>
      <ForeColor Alpha="255" Red="0" Green="0" Blue="0"/>
      <BackColor Alpha="0" Red="255" Green="255" Blue="255"/>
      <LinkedObjectName></LinkedObjectName>
      <Rotation>Rotation0</Rotation>
      <IsMirrored>False</IsMirrored>
      <IsVariable>False</IsVariable>
      <HorizontalAlignment>${align}</HorizontalAlignment>
      <VerticalAlignment>Middle</VerticalAlignment>
      <TextFitMode>ShrinkToFit</TextFitMode>
      <UseFullFontHeight>True</UseFullFontHeight>
      <Verticalized>False</Verticalized>
      <StyledText>
        <Element>
          <String>${escapeXml(text)}</String>
          <Attributes>
            <Font Family="Helvetica" Size="${size}" Bold="${bold ? 'True' : 'False'}" Italic="False" Underline="False" Strikeout="False"/>
            <ForeColor Alpha="255" Red="0" Green="0" Blue="0"/>
          </Attributes>
        </Element>
      </StyledText>
    </TextObject>
    <Bounds X="${x}" Y="${y}" Width="${width}" Height="${height}"/>
  </ObjectInfo>`;

const imageObject = ({ name, x, y, width, height, png, opaque = true }) => `
  <ObjectInfo>
    <ImageObject>
      <Name>${name}</Name>
      <ForeColor Alpha="255" Red="0" Green="0" Blue="0"/>
      <BackColor Alpha="${opaque ? 255 : 0}" Red="255" Green="255" Blue="255"/>
      <LinkedObjectName></LinkedObjectName>
      <Rotation>Rotation0</Rotation>
      <IsMirrored>False</IsMirrored>
      <IsVariable>False</IsVariable>
      <Image>${escapeXml(png)}</Image>
      <ScaleMode>Uniform</ScaleMode>
      <BorderWidth>0</BorderWidth>
      <BorderColor Alpha="255" Red="0" Green="0" Blue="0"/>
      <HorizontalAlignment>Center</HorizontalAlignment>
      <VerticalAlignment>Center</VerticalAlignment>
    </ImageObject>
    <Bounds X="${x}" Y="${y}" Width="${width}" Height="${height}"/>
  </ObjectInfo>`;

// Keep every object inside the stock's printable area. Font sizes are points,
// not twips; ShrinkToFit preserves these sizes and only reduces long text.
const qrObject = (qrPng) => imageObject({ name: 'QRCODE', x: 4240, y: 650, width: 1224, height: 1224, png: qrPng });
const brandObjects = (logoPng) => [
  logoPng ? imageObject({ name: 'LOGO', x: 4552, y: 1990, width: 600, height: 600, png: logoPng, opaque: false }) : '',
  textObject({ name: 'KGS', x: 4240, y: 2680, width: 1224, height: 180, size: 6, bold: true, align: 'Center', text: 'KGS' }),
];

const wrapLabel = (objects) => `<?xml version="1.0" encoding="utf-8"?>
<DieCutLabel Version="8.0" Units="twips">
  <PaperOrientation>Landscape</PaperOrientation>
  <Id>LargeShipping</Id>
  <PaperName>30256 Shipping</PaperName>
  <DrawCommands>
    <RoundRectangle X="0" Y="0" Width="3331" Height="5715" Rx="270" Ry="270"/>
  </DrawCommands>${objects.filter(Boolean).join('')}
</DieCutLabel>`;

export default function buildTagLabelXml(tag, { qrPng, logoPng } = {}) {
  const slot = [giftShopSlotLabel(tag.time_slot), giftShopAgeBandLabel(tag.child_age_band)]
    .filter(Boolean).join(' · ');
  const guardian = giftShopGuardianName(tag);

  const objects = [
    textObject({ name: 'NUMBER', x: 360, y: 1080, width: 900, height: 1100, size: 45, bold: true, text: tag.check_in_sequence ?? '' }),
    textObject({ name: 'CHILD', x: 1370, y: 700, width: 2700, height: 700, size: 24, bold: true, text: giftShopChildFirstName(tag) }),
    textObject({ name: 'SLOT', x: 1370, y: 1440, width: 2700, height: 340, size: 10.5, bold: true, text: slot }),
    guardian ? textObject({ name: 'GUARDIAN', x: 1370, y: 1820, width: 2700, height: 460, size: 9, text: `Parent/Guardian: ${guardian}` }) : '',
    textObject({ name: 'GIFTS', x: 1370, y: 2320, width: 2700, height: 500, size: 10.5, bold: true, text: giftShopTagGifts(tag) }),
    qrPng ? qrObject(qrPng) : '',
    ...brandObjects(logoPng),
  ];

  return wrapLabel(objects);
}

// The check-in desk's own QR label — the same code shown in the Check-in QR
// window, printed at the label size so a fresh sticker can go over an old one
// whenever the desk code changes.
export function buildCheckinQrLabelXml({ qrPng, logoPng } = {}) {
  const objects = [
    qrPng ? imageObject({ name: 'QRCODE', x: 400, y: 430, width: 2448, height: 2448, png: qrPng }) : '',
    textObject({ name: 'TITLE', x: 3000, y: 430, width: 2440, height: 1100, size: 17, bold: true, align: 'Center', text: 'Scan to Check-In\nto Kids Gift Shop' }),
    textObject({ name: 'INSTRUCTIONS', x: 3000, y: 1610, width: 2440, height: 640, size: 10, align: 'Center', text: 'Scan with your phone camera.\nEnter your six-digit code and name.' }),
    logoPng ? imageObject({ name: 'LOGO', x: 3950, y: 2340, width: 540, height: 540, png: logoPng, opaque: false }) : '',
    textObject({ name: 'KGS', x: 3000, y: 2930, width: 2440, height: 180, size: 6, bold: true, align: 'Center', text: 'KGS' }),
  ];

  return wrapLabel(objects);
}

// The parent or guardian's own tag: their name, the shopping slot, and every
// child they are at the shop with. No QR code — it is for the volunteer to read.
export function buildGuardianLabelXml(family, { logoPng } = {}) {
  const children = giftShopFamilyChildNames(family);

  const objects = [
    textObject({ name: 'BADGE', x: 360, y: 350, width: 3900, height: 300, size: 10, bold: true, text: 'Parent/Guardian' }),
    textObject({ name: 'GUARDIAN_NAME', x: 360, y: 740, width: 3900, height: 820, size: 24, bold: true, text: family.guardian_name || 'Parent / Guardian' }),
    textObject({ name: 'SLOT', x: 360, y: 1660, width: 3900, height: 320, size: 10.5, bold: true, text: giftShopSlotLabel(family.time_slot) }),
    children.length ? textObject({ name: 'KIDS', x: 360, y: 2100, width: 3900, height: 940, size: 10, bold: true, text: `Shopper's name: ${children.join(' · ')}` }) : '',
    logoPng ? imageObject({ name: 'LOGO', x: 4690, y: 1100, width: 600, height: 600, png: logoPng, opaque: false }) : '',
    textObject({ name: 'KGS', x: 4450, y: 1820, width: 1100, height: 220, size: 8, bold: true, align: 'Center', text: 'KGS' }),
  ];

  return wrapLabel(objects);
}