// A separate, clean print document uses the operating-system driver, not DYMO's
// browser service. Only an explicit staff confirmation completes a saved job.
export default function giftShopSystemPrintWindow() {
  const popup = window.open('', '_blank', 'popup,width=850,height=700');
  if (!popup) throw new Error('Allow pop-ups to open the printer chooser, then try again.');
  popup.opener = null;
  const doc = popup.document;
  doc.title = 'Kids Gift Shop labels';
  const add = (tag, text, parent = doc.body) => {
    const node = doc.createElement(tag); node.textContent = text; parent.appendChild(node); return node;
  };
  const theme = getComputedStyle(document.documentElement);
  ['background', 'foreground', 'card', 'border', 'primary', 'primary-foreground'].forEach(token => {
    doc.documentElement.style.setProperty(`--${token}`, theme.getPropertyValue(`--${token}`));
  });
  add('style', `
    *{box-sizing:border-box}body{margin:0;background:hsl(var(--background));color:hsl(var(--foreground));font-family:system-ui,sans-serif}
    header{padding:20px;position:sticky;top:0;background:hsl(var(--card));border-bottom:1px solid hsl(var(--border))}
    h1{font-size:22px;margin:0 0 8px}p{font-size:14px;line-height:1.5}button{font:inherit;padding:10px 14px;margin:4px 8px 0 0;border:1px solid hsl(var(--border));border-radius:8px;background:hsl(var(--primary));color:hsl(var(--primary-foreground));cursor:pointer}button:disabled{opacity:.5;cursor:wait}
    section{width:4in;height:2.3125in;display:flex;align-items:center;justify-content:center;background:hsl(var(--card));margin:16px auto;border:1px solid hsl(var(--border));break-inside:avoid}
    img{width:3.6667in;height:1.8333in;object-fit:contain}
    @page{size:4in 2.3125in;margin:0}
    @media print{html,body{width:4in;margin:0!important;padding:0!important}header{display:none!important}section{margin:0;border:0;break-after:page;page-break-after:always}section:last-child{break-after:auto;page-break-after:auto}img{max-width:none!important}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
  `, doc.head);
  const header = add('header', '');
  add('h1', 'Kids Gift Shop labels', header);
  const message = add('p', 'Preparing labels…', header);
  const close = add('button', 'Close', header); close.onclick = () => popup.close();
  return {
    close: () => popup.close(),
    show: async (labels, onConfirm) => {
      if (popup.closed) throw new Error('The print window was closed. No labels were confirmed.');
      if (!labels.length) throw new Error('There are no unprinted labels in this request.');
      const images = labels.map(label => {
        const section = add('section', ''); const image = add('img', '', section);
        image.alt = 'Kids Gift Shop label'; image.src = `data:image/png;base64,${label.png}`; return image;
      });
      await Promise.all(images.map(image => image.decode()));
      message.textContent = 'Choose your DYMO printer, 30256 Shipping paper (4 × 2.3 in), 100% scale, no margins, and turn off headers and footers. Closing or cancelling does not confirm a saved print job.';
      const print = add('button', 'Print labels', header);
      print.onclick = () => { popup.focus(); popup.print(); };
      if (onConfirm) {
        const confirm = add('button', 'Confirm all these labels printed', header);
        confirm.onclick = async () => {
          if (!popup.confirm('Have ALL labels in this window physically printed? Only confirm after checking the printer.')) return;
          confirm.disabled = true;
          try { await onConfirm(); message.textContent = 'Printed labels confirmed and removed from the waiting queue.'; print.disabled = true; }
          catch (error) { message.textContent = error.message; confirm.disabled = false; }
        };
      }
      print.onclick();
    },
  };
}