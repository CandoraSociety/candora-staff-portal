import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  buildPublicInvite,
  redeemGiftShopInvite,
  submitGiftShopWaitlist,
} from '../../shared/giftShopInvites.ts';
import {
  renderGiftShopForm,
  renderGiftShopFullPage,
  renderGiftShopWaitlistForm,
  renderWaitlistSuccessPage,
  renderSuccessPage,
  readInviteForm,
  giftShopHtmlResponse,
} from '../../shared/giftShopInvitePage.ts';
import { confirmFamilyRegistration } from '../../shared/giftShopCheckin.ts';
import { loadGiftShopEvent } from '../../shared/giftShopEvent.ts';

// The Kids Gift Shop pre-registration form, served as its own standalone page.
// Nothing from the portal is loaded here and no app data is reachable: the page
// is built from one invitation and posts back to this same function.
// Gift gender is asked only for Other and Caregiver — every other recipient
// carries its own gender (see giftShopInvites.ts). Once the family registers,
// their check-in code reaches them by email and by text.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const url = new URL(req.url);
    const queryToken = url.searchParams.get('token') || '';

    if (req.method === 'POST') {
      const form = await req.formData();
      const { payload, values } = readInviteForm(form);
      const token = values.token || queryToken;

      // Every place in the event is taken — the family is joining the waitlist
      // rather than booking a shopping time.
      if (String(form.get('intent') || '') === 'waitlist') {
        const current = token ? await buildPublicInvite(base44.asServiceRole, token) : null;
        if (!values.data_ack) {
          return giftShopHtmlResponse(
            renderGiftShopWaitlistForm({
              mode: 'invite',
              token,
              invite: current?.invite,
              values: { ...values, token },
              error: 'Please tick the box confirming how your information is stored, then register for the waitlist.',
            }),
            400,
          );
        }
        const waited = await submitGiftShopWaitlist(base44.asServiceRole, { source: 'invite', token, payload });
        if (waited.ok) {
          return giftShopHtmlResponse(renderWaitlistSuccessPage({ mode: 'invite', ...waited }));
        }
        return giftShopHtmlResponse(
          renderGiftShopWaitlistForm({
            mode: 'invite',
            token,
            invite: current?.invite,
            values: { ...values, token },
            error: waited.message,
          }),
          waited.status || 400,
        );
      }

      if (!values.data_ack) {
        const current = token ? await buildPublicInvite(base44.asServiceRole, token) : null;
        return giftShopHtmlResponse(
          renderGiftShopForm({
            state: current?.state || 'invalid',
            invite: current?.invite,
            slots: current?.slots || [],
            values: { ...values, token },
            error: 'Please tick the box confirming how your information is stored, then complete registration.',
          }),
          400,
        );
      }

      const result = await redeemGiftShopInvite(base44.asServiceRole, token, payload);
      if (result.ok) {
        const confirmed = await confirmFamilyRegistration(base44.asServiceRole, result.registration_ids);
        const event = await loadGiftShopEvent(base44);
        console.log('Gift shop invite registration confirmed — emailed:', confirmed.emailed, 'texted:', confirmed.texted);
        return giftShopHtmlResponse(renderSuccessPage({
          ...result,
          ...confirmed,
          event_date: event.event_date,
          event_location: event.event_location,
        }));
      }

      const current = token ? await buildPublicInvite(base44.asServiceRole, token) : null;
      return giftShopHtmlResponse(
        renderGiftShopForm({
          state: current?.state || 'invalid',
          invite: current?.invite,
          slots: current?.slots || [],
          values: { ...values, token },
          error: result.message,
        }),
        result.status || 400,
      );
    }

    const data = queryToken ? await buildPublicInvite(base44.asServiceRole, queryToken) : null;

    // Full: first the message, then the waitlist form once they ask for it.
    if (data?.state === 'full') {
      if (url.searchParams.get('waitlist') === '1') {
        return giftShopHtmlResponse(
          renderGiftShopWaitlistForm({
            mode: 'invite',
            token: queryToken,
            invite: data.invite,
            values: { token: queryToken, guardian_name: data.invite?.guardian_name || '' },
          }),
        );
      }
      return giftShopHtmlResponse(renderGiftShopFullPage({ mode: 'invite', token: queryToken }));
    }

    return giftShopHtmlResponse(
      renderGiftShopForm({
        state: data?.state || 'invalid',
        invite: data?.invite,
        slots: data?.slots || [],
        values: { token: queryToken, guardian_name: data?.invite?.guardian_name || '' },
      }),
    );
  } catch (error) {
    console.log('giftShopInviteForm failed:', error.message);
    return giftShopHtmlResponse(renderGiftShopForm({ state: 'invalid' }), 500);
  }
}