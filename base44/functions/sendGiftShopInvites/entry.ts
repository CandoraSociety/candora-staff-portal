import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { syncParticipantToCentralDb } from '../../shared/centralDbSync.ts';
import { sendGiftShopText } from '../../shared/giftShopSms.ts';
import { loadGiftShopEvent } from '../../shared/giftShopEvent.ts';
import { inviteEmailHtml, sendFamilyEmail } from '../../shared/giftShopMail.ts';

// Creates one private pre-registration invitation per family in an uploaded
// list, then sends each family their own single-use link by email and by text.
// A family with no email address is reached by text alone. Staff must be signed
// in; the public can never trigger a send.
const FALLBACK_APP_URL = 'https://candora-360.base44.app';
const CONTACT_EMAIL = 'info@candorasociety.com';

// The invitation copy carries whatever date and venue the event setup holds, so
// next year's dates reach every family without the wording being rewritten.
const defaultMessage = (event) =>
  `Our Kids Gift Shop is back for Winter Wonderland, and as one of the families we work with, yours is invited to choose a shopping time before registration opens to everyone else. The shop runs on ${event.event_date} at ${event.event_location}. Pick a time that works for you and tell us who each child is shopping for — on the day, please come to the Kids Gift Shop registration desk and sign in every child who is participating.`;

const newToken = () => crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '');

// The text carries the same link as the email, kept short so it reads on a
// phone. Plain characters only, so it goes out as one ordinary text message.
const inviteText = (name, link, event) => {
  const first = String(name || '').trim().split(/\s+/)[0];
  return `Hi ${first || 'there'}, Candora's Kids Gift Shop invites your family to pick a shopping time before everyone else. ${event.event_date_short} at ${event.event_location}. Your link works once: ${link}`;
};

// The list carries one guardian name per family — split it for the Central
// Database, which keeps a first and last name separately.
function splitName(full: string) {
  const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { first_name: parts[0] || '', last_name: '' };
  return { first_name: parts[0], last_name: parts.slice(1).join(' ') };
}

function formatDate(value) {
  if (!value) return 'the date shown in this email';
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const families = Array.isArray(body.families) ? body.families : [];
    const inviteIds = Array.isArray(body.invite_ids) ? body.invite_ids.filter(Boolean) : [];
    if (!families.length && !inviteIds.length) {
      return Response.json({ error: 'No families or invitations were supplied.' }, { status: 400 });
    }

    const appUrl = (req.headers.get('X-Base44-App-Url') || FALLBACK_APP_URL).replace(/\/+$/, '');
    const expiresOn = body.expires_on ? String(body.expires_on) : null;
    const expiresAt = expiresOn ? new Date(`${expiresOn}T23:59:59`).toISOString() : null;
    const event = await loadGiftShopEvent(base44);
    const message = String(body.message || '').trim() || defaultMessage(event);
    // A list can be added without sending anything: the invitations are created
    // with their links so staff can review the list first, then send them from
    // the Pre-registration tab with the Send invitations button.
    const createOnly = body.create_only === true;

    const results = [];
    const seen = new Set();
    const seenPhones = new Set();

    // Every family already in the pre-registration list, so uploading the same
    // list again never opens a second card for anyone.
    let existingInvites: any[] = [];
    try {
      const page: any = await base44.asServiceRole.entities.GiftShopInvite.list('-created_date', 500);
      existingInvites = Array.isArray(page) ? page : (page?.items || []);
    } catch (error) {
      console.log('Could not read the existing pre-registration list:', error.message);
    }
    const listEmails = new Set();
    const listPhones = new Set();
    for (const row of existingInvites) {
      const mail = String(row.guardian_email || '').trim().toLowerCase();
      if (mail) listEmails.add(mail);
      const digits = String(row.guardian_phone || '').replace(/\D/g, '').slice(-10);
      if (digits.length === 10) listPhones.add(digits);
    }
    console.log(`Pre-registration list: ${existingInvites.length} families already in it (${listEmails.size} emails, ${listPhones.size} phones).`);

    // Two ways in: a fresh list, where each family gets a new link, or
    // invitations already in the list, where the existing link is reused and
    // only the message goes out.
    const queue: any[] = [];
    if (inviteIds.length) {
      const found = await Promise.all(
        inviteIds.map((id: string) => base44.asServiceRole.entities.GiftShopInvite.get(id).catch(() => null)),
      );
      for (const invite of found) {
        if (!invite) continue;
        const closed = invite.status !== 'invited'
          || (invite.expires_at && new Date(invite.expires_at).getTime() < Date.now());
        if (closed) {
          results.push({
            guardian_name: invite.guardian_name,
            guardian_email: invite.guardian_email || '',
            status: 'skipped',
            message: 'This invitation is no longer open.',
          });
          continue;
        }
        const allowed = Number(invite.children_allowed);
        queue.push({
          existing: invite,
          name: String(invite.guardian_name || '').trim(),
          email: String(invite.guardian_email || '').trim(),
          phone: String(invite.guardian_phone || '').trim(),
          childrenAllowed: allowed > 0 ? Math.min(6, allowed) : 3,
          token: invite.token,
          existingFamily: null,
        });
      }
    } else {
      for (const family of families) {
        const requested = Number(family?.children_allowed);
        queue.push({
          existing: null,
          name: String(family?.guardian_name || '').trim(),
          email: String(family?.guardian_email || '').trim(),
          phone: String(family?.guardian_phone || '').trim(),
          childrenAllowed: requested > 0 ? Math.min(6, requested) : 3,
          token: null,
          // Set when staff confirmed this family is the same household as a card
          // already in the Kids Gift Shop, so the invitation links to it rather
          // than opening a second family card.
          existingFamily: family?.existing_family && typeof family.existing_family === 'object'
            ? family.existing_family
            : null,
        });
      }
    }

    for (const entry of queue) {
      const { existing, name, email, phone, childrenAllowed, existingFamily } = entry;

      if (!email && !phone) {
        results.push({
          guardian_name: name,
          guardian_email: email,
          status: 'skipped',
          message: 'Needs an email address or phone number.',
        });
        continue;
      }

      if (!name) {
        results.push({
          guardian_name: name,
          guardian_email: email,
          guardian_phone: phone,
          status: 'skipped',
          message: 'Needs a guardian name — the Central Database had no name for this family.',
        });
        continue;
      }

      const emailKey = email.toLowerCase();
      if (emailKey && seen.has(emailKey)) {
        results.push({ guardian_name: name, guardian_email: email, status: 'skipped', message: 'The same email address appears twice in this list.' });
        continue;
      }
      if (emailKey) seen.add(emailKey);

      // The same family must not be texted twice either.
      const phoneKey = phone.replace(/\D/g, '').slice(-10);
      if (phoneKey && phoneKey.length === 10 && seenPhones.has(phoneKey)) {
        results.push({ guardian_name: name, guardian_email: email, guardian_phone: phone, status: 'skipped', message: 'The same phone number appears twice in this list.' });
        continue;
      }
      if (phoneKey && phoneKey.length === 10) seenPhones.add(phoneKey);

      // A family already in the list keeps its card — no second invitation.
      if (!existing) {
        if (emailKey && listEmails.has(emailKey)) {
          results.push({ guardian_name: name, guardian_email: email, status: 'skipped', message: 'This family is already in the pre-registration list.' });
          continue;
        }
        if (phoneKey && phoneKey.length === 10 && listPhones.has(phoneKey)) {
          results.push({ guardian_name: name, guardian_email: email, guardian_phone: phone, status: 'skipped', message: 'This family is already in the pre-registration list.' });
          continue;
        }
      }

      const token = existing?.token || newToken();
      const link = `${appUrl}/functions/giftShopInviteForm?token=${token}`;

      let invite: any = existing || null;
      if (!existing) {
        try {
          invite = await base44.asServiceRole.entities.GiftShopInvite.create({
            token,
            guardian_name: name,
            guardian_email: email || null,
            guardian_phone: phone || null,
            children_allowed: childrenAllowed,
            status: 'invited',
            expires_at: expiresAt,
            sent_via: email ? 'email' : 'text',
            created_by_name: user.full_name || user.email || '',
            ...(existingFamily ? {
              notes: `Matched an existing Kids Gift Shop family — ${existingFamily.label || 'already on file'}`,
              ...(existingFamily.rc_client_id
                ? { rc_client_id: existingFamily.rc_client_id, central_db_status: 'linked' }
                : {}),
            } : {}),
          });
        } catch (error) {
          console.log(`Invitation record failed for ${name}:`, error.message);
          results.push({ guardian_name: name, guardian_email: email, status: 'failed', message: `Could not save the invitation: ${error.message}` });
          continue;
        }
      }

      // A family from a fresh list is linked to their Central Database profile,
      // or has one opened for them. Invitations already in the list were linked
      // when they were created, so they are left as they are.
      // Being invited is not registering: an existing profile is never changed
      // here — only a real Kids Gift Shop registration updates it.
      let central: any = null;
      if (!existing && !existingFamily?.rc_client_id) {
        const person = splitName(name);
        try {
          central = await syncParticipantToCentralDb(base44, {
            program: 'kids_gift_shop',
            linkedId: invite.id,
            indicator: 'Invited to the Kids Gift Shop pre-registration (Winter Wonderland).',
            createIfMissingOnly: true,
            personal: {
              first_name: person.first_name,
              last_name: person.last_name,
              email: email || null,
              phone: phone || null,
            },
          });
          if (central?.rc_client_id) {
            await base44.asServiceRole.entities.GiftShopInvite.update(invite.id, {
              rc_client_id: central.rc_client_id,
              central_db_status: central.status,
            });
          }
        } catch (error) {
          console.log(`Central Database link failed for ${name}:`, error.message);
        }
      }

      // Links only: the invitation is in the list, nothing has gone out yet.
      if (createOnly) {
        results.push({
          guardian_name: name,
          guardian_email: email,
          guardian_phone: phone,
          status: 'created',
          link,
          central_db_status: central?.status || null,
        });
        continue;
      }

      // Both channels carry the same link: the email for whoever reads email,
      // the text for whoever does not.
      let emailed = false;
      let texted = false;
      let failure = null;

      if (email) {
        const expiresLabel = formatDate(existing?.expires_at ? existing.expires_at.slice(0, 10) : expiresOn);
        const sent = await sendFamilyEmail(base44, {
          to: email,
          subject: 'Your Kids Gift Shop pre-registration link',
          html: inviteEmailHtml({
            guardianName: name,
            customMessage: message,
            eventDate: event.event_date,
            eventLocation: event.event_location,
            inviteLink: link,
            childrenAllowed: String(childrenAllowed),
            expiresOn: expiresLabel,
            contactEmail: CONTACT_EMAIL,
          }),
          templateName: 'GiftShopPreRegistrationInvite',
          variables: {
            guardian_name: name,
            children_allowed: String(childrenAllowed),
            expires_on: expiresLabel,
            custom_message: message,
            invite_link: link,
            contact_email: CONTACT_EMAIL,
            event_date: event.event_date,
            event_location: event.event_location,
          },
          fromName: 'CANDORA - Kids Gift Shop',
        });

        if (sent.ok) {
          emailed = true;
        } else {
          console.log(`Invitation email failed for ${email}:`, sent.reason);
          failure = sent.reason;
        }
      }

      if (phone) {
        const text = await sendGiftShopText(phone, inviteText(name, link, event));
        if (text.ok) texted = true;
        else if (!emailed) failure = text.reason || 'The text could not be sent.';
      }

      if (emailed || texted) {
        await base44.asServiceRole.entities.GiftShopInvite.update(invite.id, {
          sent_via: emailed ? 'email' : 'text',
          ...(emailed ? { emailed_at: new Date().toISOString() } : {}),
          ...(texted ? { texted_at: new Date().toISOString() } : {}),
        });
        results.push({
          guardian_name: name,
          guardian_email: email,
          guardian_phone: phone,
          status: 'sent',
          emailed,
          texted,
          link,
          central_db_status: central?.status || null,
        });
      } else {
        results.push({
          guardian_name: name,
          guardian_email: email,
          guardian_phone: phone,
          status: 'failed',
          emailed,
          texted,
          link,
          central_db_status: central?.status || null,
          message: `${failure || 'Neither the email nor the text could be sent.'} Copy the link and send it yourself.`,
        });
      }
    }

    const counts = results.reduce((acc, row) => {
      acc[row.status] = (acc[row.status] || 0) + 1;
      return acc;
    }, {});
    const textOnly = results.filter(row => row.status === 'sent' && row.texted && !row.emailed).length;

    console.log(`Gift shop invitations: ${counts.sent || 0} sent (${textOnly} by text only), ${counts.failed || 0} failed`);

    return Response.json({
      results,
      created_count: counts.created || 0,
      sent_count: counts.sent || 0,
      failed_count: counts.failed || 0,
      text_only_count: textOnly,
      skipped_count: counts.skipped || 0,
    });
  } catch (error) {
    console.log('sendGiftShopInvites failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});