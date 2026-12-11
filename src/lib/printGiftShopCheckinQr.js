import waitForLabelImages from '@/lib/waitForLabelImages';

// Prints the check-in desk's QR code on the 2.3 x 4 in label through the
// browser's own print window. This is the path used when DYMO Connect cannot be
// reached from the browser: the print dialog lists the LabelWriter directly, so
// the sticker still comes out of the same printer.
const labelStyles = `
  @page { size: 2.3in 4in; margin: 0; }
  * { box-sizing: border-box; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; width: 2.3in; background: white; color: black; }
  .label-page { position: relative; display: block; width: 2.3in; height: 4in; overflow: hidden; }
  .label-face { position: absolute; left: 2.29in; top: 0.01in; transform: rotate(90deg); transform-origin: top left; width: 3.98in; height: 2.28in; display: flex; align-items: center; justify-content: center; gap: 10pt; padding: 7pt 9pt; overflow: hidden; font: 10pt/1.2 Arial, Helvetica, sans-serif; text-align: center; }
  .qr { flex: none; width: 1.7in; height: 1.7in; }
  .side { flex: 1; min-width: 0; }
  .title { font-size: 15pt; font-weight: 800; line-height: 1.1; }
  .caption { font-size: 11pt; font-weight: 700; margin-top: 7pt; }
  .sub { font-size: 8.5pt; margin-top: 4pt; }
  .logo { display: block; margin: 8pt auto 0; height: 26pt; width: auto; object-fit: contain; }
  p { margin: 0; }
  img { display: block; }
  .print-controls { padding: 12px; font: 14px/1.4 Arial, sans-serif; }
  @media print { .print-controls { display: none !important; } }
`;

export default async function printGiftShopCheckinQr({ link, qrSrc, logoUrl }) {
  // Opened before any await so the browser still treats it as the click's own window.
  const printWindow = window.open('', '_blank', 'popup,width=600,height=750');
  if (!printWindow) throw new Error('Allow pop-ups for this site, then press Print again.');
  printWindow.opener = null;

  const face = `
    <img class="qr" src="${qrSrc}" alt="Check-in QR code" />
    <div class="side">
      <p class="title">Scan to Check-In to Kids Gift Shop</p>
      <p class="caption">Scan with your phone camera</p>
      <p class="sub">Type your six-digit code and your name.</p>
      ${logoUrl ? `<img class="logo" src="${logoUrl}" alt="Candora" />` : ''}
    </div>`;

  const doc = printWindow.document;
  doc.open();
  doc.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Kids Gift Shop check-in QR code</title><style>${labelStyles}</style></head><body><div class="print-controls"><button id="print-label" type="button" disabled>Preparing the QR code…</button><p id="print-status" role="status">Choose the DYMO LabelWriter and the 2.3 × 4 in label.</p></div><article class="label-page"><div class="label-face">${face}</div></article></body></html>`);
  doc.close();

  const button = doc.getElementById('print-label');
  const status = doc.getElementById('print-status');
  button.addEventListener('click', () => printWindow.print());
  await waitForLabelImages(doc.images);
  if (printWindow.closed) return;
  button.disabled = false;
  button.textContent = 'Print QR code';
  status.textContent = 'Choose the DYMO LabelWriter and the 2.3 × 4 in label.';
  printWindow.focus();
  printWindow.print();
}