// QR artwork for the public survey links. The image is generated at high
// resolution so it stays crisp on a printed poster or a table card.

export const surveyQrUrl = (link, size = 600) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=0&data=${encodeURIComponent(link)}`;

export async function downloadSurveyQr(link, filename) {
  const url = surveyQrUrl(link, 1000);
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('QR download failed');
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(objectUrl);
  } catch {
    // If the browser blocks the download, the full-size image still opens.
    window.open(url, '_blank', 'noopener');
  }
}