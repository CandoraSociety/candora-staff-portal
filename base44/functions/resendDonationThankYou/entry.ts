import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { sendDonationThankYou } from '../../shared/donorThankYou.ts';

// Staff resending the thank-you a supporter should have received — the email
// with their official tax receipt attached. It reuses the receipt number the
// gift was already issued, so the same gift never gets two receipt numbers, and
// it goes out through the organization's own sender (Brevo).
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

    const campaign = donation.campaign_id
      ? await svc.entities.DonationCampaign.get(donation.campaign_id).catch(() => null)
      : null;

    const appUrl = req.headers.get('X-Base44-App-Url') || 'https://candora360.ca';

    const result = await sendDonationThankYou(base44, {
      donation,
      donorPhone: String(body.donor_phone || '').trim(),
      appUrl,
      campaignSlug: campaign?.slug || null,
      resend: true,
    });

    if (!result.emailed) {
      return Response.json({
        ok: false,
        reason: result.reason || 'The thank-you email could not be sent.',
        sent_to: donation.donor_email || null,
        texted: result.texted === true,
      }, { status: 502 });
    }

    return Response.json({
      ok: true,
      sent_to: donation.donor_email || null,
      donor_name: donation.donor_name,
      amount: donation.amount,
      receipt_number: result.receipt_number || donation.receipt_number || null,
      texted: result.texted === true,
    });
  } catch (error) {
    console.log('resendDonationThankYou failed:', error?.message || error);
    return Response.json({ error: 'The thank-you could not be resent.' }, { status: 500 });
  }
}