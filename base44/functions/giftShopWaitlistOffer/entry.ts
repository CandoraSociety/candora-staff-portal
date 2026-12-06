import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  buildWaitlistOffer,
  redeemWaitlistOffer,
  removeWaitlistOffer,
} from '../../shared/giftShopInvites.ts';
import {
  renderOfferClosedPage,
  renderOfferSuccessPage,
  renderWaitlistOfferPage,
} from '../../shared/giftShopOfferPage.ts';
import { giftShopHtmlResponse } from '../../shared/giftShopInvitePage.ts';
import { confirmFamilyRegistration } from '../../shared/giftShopCheckin.ts';
import { loadGiftShopEvent } from '../../shared/giftShopEvent.ts';

// The page a waiting family opens from the offer text. Choosing a shopping time
// registers the children already on the waitlist, sends the same confirmation
// email and text as the public registration form, and marks the family placed.
// Choosing "remove me from waitlist" takes them out of the line instead.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const url = new URL(req.url);
    const tokenFromUrl = url.searchParams.get('token') || '';

    if (req.method === 'POST') {
      const form = await req.formData().catch(() => null);
      if (!form) return giftShopHtmlResponse(renderOfferClosedPage({ state: 'missing' }), 400);
      const token = String(form.get('token') || tokenFromUrl);

      if (String(form.get('action') || '') === 'remove') {
        const removed = await removeWaitlistOffer(base44.asServiceRole, token);
        if (removed.ok) return giftShopHtmlResponse(renderOfferClosedPage({ state: 'removed' }));
        return giftShopHtmlResponse(renderOfferClosedPage({ state: 'missing' }), removed.status || 400);
      }

      const result = await redeemWaitlistOffer(base44.asServiceRole, token, {
        time_slot: String(form.get('time_slot') || ''),
      });

      if (result.ok) {
        const confirmed = await confirmFamilyRegistration(base44.asServiceRole, result.registration_ids);
        const event = await loadGiftShopEvent(base44);
        console.log('Waitlist offer registered — emailed:', confirmed.emailed, 'texted:', confirmed.texted);
        return giftShopHtmlResponse(renderOfferSuccessPage({
          ...result,
          ...confirmed,
          event_date: event.event_date,
          event_location: event.event_location,
        }));
      }

      // The offer is no longer usable, or the chosen time filled up between the
      // page loading and the family submitting.
      const current = await buildWaitlistOffer(base44.asServiceRole, token);
      if (current.state !== 'open') {
        return giftShopHtmlResponse(renderOfferClosedPage({ state: current.state }), result.status || 400);
      }
      return giftShopHtmlResponse(
        renderWaitlistOfferPage({ offer: current, token, error: result.message }),
        result.status || 400,
      );
    }

    const offer = await buildWaitlistOffer(base44.asServiceRole, tokenFromUrl);
    if (offer.state === 'open') {
      return giftShopHtmlResponse(renderWaitlistOfferPage({ offer, token: tokenFromUrl }));
    }
    return giftShopHtmlResponse(renderOfferClosedPage({ state: offer.state }));
  } catch (error) {
    console.log('giftShopWaitlistOffer failed:', error.message);
    return giftShopHtmlResponse(renderOfferClosedPage({ state: 'missing' }), 500);
  }
}