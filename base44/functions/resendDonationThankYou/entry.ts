import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { sendDonationThankYou } from '../../shared/donorThankYou.ts';

// Staff resending the thank-you a supporter should have received — the email
// with their official tax receipt attached. It reuses the receipt number the
// gift was already issued, so the same gift never gets two receipt numbers, and
// it goes out through the organization's own sender (Brevo).
// Accepts one donation_id, or a group of donation_ids so a whole selection of
// gifts can be resent in one go. Each gift is sent separately, so one failure
// never stops the rest of the group.
export default async function (req) {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const group = Array.isArray(body.donation_ids)
      ? [...new Set(body.donation_ids.map((id) => String(id || '').trim()).filter(Boolean))]
      : [];
    const singleId = String(body.donation_id || '').trim();
    const donationIds = group.length ? group : (singleId ? [singleId] : []);
    if (!donationIds.length) return Response.json({ error: 'donation_id is required' }, { status: 400 });
    if (donationIds.length > 100) {
      return Response.json({ error: 'Select up to 100 donations at a time.' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const appUrl = req.headers.get('X-Base44-App-Url') || 'https://candora360.ca';
    const donorPhone = String(body.donor_phone || '').trim();

    const results = [];
    for (const donationId of donationIds) {
      try {
        const donation = await svc.entities.Donation
          .get(donationId)
          .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
        if (!donation) {
          results.push({ donation_id: donationId, ok: false, reason: 'Donation not found' });
          continue;
        }

        const campaign = donation.campaign_id
          ? await svc.entities.DonationCampaign.get(donation.campaign_id).catch(() => null)
          : null;

        const result = await sendDonationThankYou(base44, {
          donation,
          donorPhone,
          appUrl,
          campaignSlug: campaign?.slug || null,
          resend: true,
        });

        if (!result.emailed) {
          results.push({
            donation_id: donationId,
            ok: false,
            reason: result.reason || 'The thank-you email could not be sent.',
            sent_to: donation.donor_email || null,
            donor_name: donation.donor_name,
            texted: result.texted === true,
          });
          continue;
        }

        results.push({
          donation_id: donationId,
          ok: true,
          sent_to: donation.donor_email || null,
          donor_name: donation.donor_name,
          amount: donation.amount,
          receipt_number: result.receipt_number || donation.receipt_number || null,
          texted: result.texted === true,
        });
      } catch (error) {
        console.log(`resendDonationThankYou failed for ${donationId}:`, error?.message || error);
        results.push({ donation_id: donationId, ok: false, reason: 'The thank-you could not be resent.' });
      }
    }

    // A single gift keeps the response shape the one-at-a-time button expects.
    if (donationIds.length === 1) {
      const only = results[0];
      if (!only.ok) {
        return Response.json({
          ok: false,
          reason: only.reason,
          sent_to: only.sent_to || null,
          texted: only.texted === true,
        }, { status: 502 });
      }
      return Response.json({
        ok: true,
        sent_to: only.sent_to,
        donor_name: only.donor_name,
        amount: only.amount,
        receipt_number: only.receipt_number,
        texted: only.texted === true,
      });
    }

    const sent = results.filter((r) => r.ok).length;
    return Response.json({
      ok: sent === results.length,
      sent,
      failed: results.length - sent,
      results,
    });
  } catch (error) {
    console.log('resendDonationThankYou failed:', error?.message || error);
    return Response.json({ error: 'The thank-you could not be resent.' }, { status: 500 });
  }
}