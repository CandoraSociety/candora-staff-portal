import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { submitGiftShopWaitlist } from '../../shared/giftShopInvites.ts';
import {
  buildPublicGeneral,
  redeemGeneralRegistration,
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

// The Kids Gift Shop general registration form, open to the public. It is the
// same form families see through a pre-registration link, but with no
// invitation: anyone can open it, as often as their family needs, until
// December 9th or until every shopping time is full.
// Gift gender is asked only for Other and Caregiver — every other recipient
// carries its own gender (see giftShopInvites.ts). Once the family registers,
// their check-in code reaches them by email and by text.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const url = new URL(req.url);

    if (req.method === 'POST') {
      const form = await req.formData();
      const { payload, values } = readInviteForm(form);
      const submission = {
        guardian_name: payload.guardian_name,
        guardian_phone: payload.guardian_phone,
        guardian_email: payload.guardian_email,
        time_slot: payload.time_slot,
        children: payload.children,
      };

      // Every place the public link can offer is taken — the family is joining
      // the waitlist rather than booking a shopping time.
      if (String(form.get('intent') || '') === 'waitlist') {
        const preview = String(form.get('preview_waitlist') || '') === '1';
        const current = await buildPublicGeneral(base44.asServiceRole);
        if (!values.data_ack) {
          return giftShopHtmlResponse(
            renderGiftShopWaitlistForm({
              mode: 'general',
              invite: current,
              values,
              preview,
              error: 'Please tick the box confirming how your information is stored, then register for the waitlist.',
            }),
            400,
          );
        }
        const waited = await submitGiftShopWaitlist(base44.asServiceRole, { source: 'general', payload, preview });
        if (waited.ok) {
          return giftShopHtmlResponse(renderWaitlistSuccessPage({ mode: 'general', ...waited }));
        }
        return giftShopHtmlResponse(
          renderGiftShopWaitlistForm({
            mode: 'general',
            invite: current,
            values,
            preview,
            error: waited.message,
          }),
          waited.status || 400,
        );
      }

      if (!values.data_ack) {
        const current = await buildPublicGeneral(base44.asServiceRole);
        return giftShopHtmlResponse(
          renderGiftShopForm({
            mode: 'general',
            state: current.state,
            invite: current,
            slots: current.slots,
            values,
            error: 'Please tick the box confirming how your information is stored, then complete registration.',
          }),
          400,
        );
      }

      const result = await redeemGeneralRegistration(base44.asServiceRole, submission);
      if (result.ok) {
        const confirmed = await confirmFamilyRegistration(base44.asServiceRole, result.registration_ids);
        const event = await loadGiftShopEvent(base44);
        console.log('Gift shop general registration confirmed — emailed:', confirmed.emailed, 'texted:', confirmed.texted);
        return giftShopHtmlResponse(renderSuccessPage({
          ...result,
          ...confirmed,
          event_date: event.event_date,
          event_location: event.event_location,
        }));
      }

      const current = await buildPublicGeneral(base44.asServiceRole);
      return giftShopHtmlResponse(
        renderGiftShopForm({
          mode: 'general',
          state: current.state,
          invite: current,
          slots: current.slots,
          values,
          error: result.message,
        }),
        result.status || 400,
      );
    }

    const data = await buildPublicGeneral(base44.asServiceRole);

    // The staff "Test waitlist" button in the portal preview walks the whole
    // full-and-waitlist flow even while shopping times are still open. The
    // preview flag rides on the link and on the posted form.
    if (url.searchParams.get('preview_waitlist') === '1') {
      if (url.searchParams.get('waitlist') === '1') {
        return giftShopHtmlResponse(
          renderGiftShopWaitlistForm({ mode: 'general', invite: data, values: {}, preview: true }),
        );
      }
      return giftShopHtmlResponse(renderGiftShopFullPage({ mode: 'general', preview: true }));
    }

    // Full: first the message, then the waitlist form once they ask for it.
    if (data.state === 'full') {
      if (url.searchParams.get('waitlist') === '1') {
        return giftShopHtmlResponse(
          renderGiftShopWaitlistForm({ mode: 'general', invite: data, values: {} }),
        );
      }
      return giftShopHtmlResponse(renderGiftShopFullPage({ mode: 'general' }));
    }

    return giftShopHtmlResponse(
      renderGiftShopForm({
        mode: 'general',
        state: data.state,
        invite: data,
        slots: data.slots,
        values: {},
      }),
    );
  } catch (error) {
    console.log('giftShopRegistration failed:', error.message);
    return giftShopHtmlResponse(renderGiftShopForm({ mode: 'general', state: 'invalid' }), 500);
  }
}