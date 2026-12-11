// Artwork coordinates are printer dots: 300 dots = one physical inch.
export const LABEL_DPI = 300;
export const LABEL_WIDTH = 4;
export const LABEL_HEIGHT = 2;

export default function createGiftShopLabelCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = LABEL_WIDTH * LABEL_DPI;
  canvas.height = LABEL_HEIGHT * LABEL_DPI;
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000000';
  return { canvas, context };
}

const linesFor = (context, text, width) => {
  const lines = [];
  for (const paragraph of String(text ?? '').split('\n')) {
    let line = '';
    for (const character of paragraph) {
      const next = line + character;
      if (context.measureText(next).width > width && line) {
        const space = line.lastIndexOf(' ');
        lines.push(space > 0 ? line.slice(0, space) : line);
        line = space > 0 ? line.slice(space + 1) + character : character;
      } else line = next;
    }
    lines.push(line.trim());
  }
  return lines;
};

export function labelText(context, text, x, y, width, height, points, bold = true, align = 'left') {
  let size = points * LABEL_DPI / 72;
  let lines;
  do {
    context.font = `${bold ? '700' : '400'} ${size}px Arial, sans-serif`;
    lines = linesFor(context, text, width);
    if (lines.length * size * 1.12 <= height) break;
    size -= 0.5;
  } while (size > 1);
  context.textBaseline = 'top';
  context.textAlign = align;
  const left = align === 'center' ? x + width / 2 : x;
  lines.forEach((line, index) => context.fillText(line, left, y + index * size * 1.12));
}

export async function labelImage(context, png, x, y, width, height) {
  if (!png) return;
  const image = new Image();
  image.src = `data:image/png;base64,${png}`;
  await image.decode();
  const scale = Math.min(width / image.width, height / image.height);
  context.drawImage(image, x + (width - image.width * scale) / 2, y + (height - image.height * scale) / 2, image.width * scale, image.height * scale);
}