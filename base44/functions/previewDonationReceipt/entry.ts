import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { buildDonationReceiptPreview } from '../../shared/donorThankYou.ts';

// The tax receipt a gift produces, returned as a PDF for staff to read on screen
// before anything is emailed. It uses the number already issued to the gift, so
// previewing never consumes a receipt number and never changes the record.
export default async function (req) {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const donationId = String(body.donation_id || '').trim();
    if (!donationId) return Response.json({ error: 'donation_id is required' }, { status: 400 });

    const svc = base44.asServiceRole;
    const donation = await svc.entities.Donation
      .get(donationId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!donation) return Response.json({ error: 'Donation not found' }, { status: 404 });

    const preview = await buildDonationReceiptPreview(base44, donation);
    if (!preview.ok) {
      return Response.json({ error: 'The receipt could not be prepared.' }, { status: 400 });
    }

    return Response.json(preview);
  } catch (error) {
    console.log('previewDonationReceipt failed:', error?.message || error);
    return Response.json({ error: 'The receipt could not be prepared.' }, { status: 500 });
  }
}