// The page a waiting family opens from the offer text: the shopping times that
// still have room, and a way to say they are no longer interested. It is served
// straight from a backend function like the registration forms, so the family
// never needs an account or the portal.

import { escapeHtml, shell } from './giftShopInvitePage.ts';

const AGE_LABELS = { '0-5': 'Ages 0–5', '6-16': 'Ages 6–16' };

// Shown in the event's own time zone, whichever time zone the family opens the
// link in.
export const offerDeadlineLabel = (value) => {
  if (!value) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Edmonton',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
};

const childList = (children = []) => children.map(child => `
        <li style="margin-bottom:6px">
          <strong>${escapeHtml(child.name || 'Child')}</strong>
          <span style="color:var(--muted)"> — ${escapeHtml(AGE_LABELS[child.age_band] || 'age not recorded')}</span>
        </li>`).join('');

export function renderWaitlistOfferPage({ offer, token, error = '' }) {
  const slots = (offer.slots || []).map(slot => `
          <label class="slot${Number(slot.remaining) > 0 ? '' : ' is-full'}" data-remaining="${Number(slot.remaining) || 0}">
            <input type="radio" name="time_slot" value="${escapeHtml(slot.value)}"${Number(slot.remaining) > 0 ? '' : ' disabled'} required />
            <span class="time">${escapeHtml(slot.label)}</span>
            <span class="left">${slot.remaining}</span>
          </label>`).join('');

  const names = (offer.children || []).map(child => child.name).filter(Boolean);
  const who = names.length > 1
    ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
    : names[0] || 'your children';
  const first = String(offer.guardian_name || '').trim().split(/\s+/)[0];

  return shell({
    mode: 'general',
    title: 'A place is available · Kids Gift Shop',
    body: `
      <h2>Spaces are available</h2>
      <p class="lede">${first ? `Hi ${escapeHtml(first)}, a` : 'A'} place has opened up in the Kids Gift Shop for ${escapeHtml(who)}.</p>

      <div class="notice">
        <strong>Register by ${escapeHtml(offerDeadlineLabel(offer.expires_at))}</strong>
        Due to the waitlist volume, this link stops working at that time. If you are no longer interested, choose “Remove me from waitlist” below and we will give the place to the next family.
      </div>

      ${error ? `<div class="error">${escapeHtml(error)}</div>` : ''}

      <div class="card">
        <p class="eyebrow">Children already on the waitlist</p>
        <ul style="margin:0;padding-left:18px">${childList(offer.children)}</ul>
      </div>

      <form method="post">
        <input type="hidden" name="token" value="${escapeHtml(token)}" />
        <div class="card">
          <p class="eyebrow">Choose a shopping time · places left</p>
          <div class="slots">${slots}</div>
        </div>
        <button type="submit" class="btn submit">Complete registration</button>
      </form>

      <form method="post" style="margin-top:12px">
        <input type="hidden" name="token" value="${escapeHtml(token)}" />
        <input type="hidden" name="action" value="remove" />
        <button type="submit" class="btn-ghost">Remove me from waitlist</button>
      </form>
    `,
  });
}

const CLOSED_COPY = {
  expired: {
    heading: 'This offer has expired',
    text: 'The time we set aside for your family to register has passed, so the place has gone to the next family on the waitlist. Email us and we will let you know what is still available.',
  },
  removed: {
    heading: 'You have been taken off the waitlist',
    text: 'Thank you for letting us know. Your family is no longer on the Kids Gift Shop waitlist. If this was a mistake, email us and we will put you back in line.',
  },
  registered: {
    heading: 'Your family is already registered',
    text: 'This offer has already been used. Email us if you need to change a shopping time or anything about your registration.',
  },
  full: {
    heading: 'Every shopping time is full',
    text: 'The places that opened up have been taken. Email us and we will let you know if another one comes free.',
  },
  missing: {
    heading: 'This link is not recognised',
    text: 'The link may have been copied incompletely. Please use the link in your text message, or email us and we will help.',
  },
};

export function renderOfferClosedPage({ state = 'missing' } = {}) {
  const copy = CLOSED_COPY[state] || CLOSED_COPY.missing;
  return shell({
    mode: 'general',
    title: `${copy.heading} · Kids Gift Shop`,
    body: `
      <div class="card">
        <h2>${escapeHtml(copy.heading)}</h2>
        <p class="lede">${escapeHtml(copy.text)}</p>
        <a class="btn" href="mailto:info@candorasociety.com">Email the office</a>
      </div>
    `,
  });
}

// The same confirmation a family gets through the public registration form:
// their shopping time, and the check-in code that was emailed and texted.
export function renderOfferSuccessPage({
  children = [],
  time_label: timeLabel,
  checkin_code: checkinCode,
  emailed = false,
  texted = false,
  event_date: eventDate = '',
  event_location: eventLocation = '',
}) {
  const sentNote = emailed && texted
    ? 'We have emailed and texted this code to you as well.'
    : texted
      ? 'We have texted this code to you as well.'
      : emailed
        ? 'We have emailed this code to you as well.'
        : 'Take a photo of this code, or ask a volunteer to write it down for you.';
  const names = children.length > 1
    ? `${children.slice(0, -1).join(', ')} and ${children[children.length - 1]}`
    : children[0] || 'Your child';

  return shell({
    mode: 'general',
    title: 'You’re registered · Kids Gift Shop',
    body: `
      <div class="card done">
        <div class="tick">✓</div>
        <h2>You’re registered</h2>
        <p class="lede">
          ${escapeHtml(names)} ${children.length > 1 ? 'are' : 'is'} booked for ${escapeHtml(timeLabel || '')} on
          ${escapeHtml(eventDate || '')} at ${escapeHtml(eventLocation || '')}.
        </p>
        ${checkinCode ? `
        <div class="notice" style="text-align:left;margin:18px 0 0;background:var(--navy);border-color:var(--navy);color:var(--gold)">
          <strong style="color:var(--gold)">Your check-in code</strong>
          <div style="font-size:34px;font-weight:900;letter-spacing:8px;line-height:1.2;margin:6px 0 4px">${escapeHtml(checkinCode)}</div>
          <span style="color:#dadce7;font-size:13px">${sentNote} Scan the QR code at the check-in desk, type the code and your own name.</span>
        </div>` : ''}
        <div class="notice" style="text-align:left;margin:18px 0 0">
          <strong>On the day</strong>
          Come to the Kids Gift Shop registration desk and sign in every child who is participating.
        </div>
      </div>
    `,
  });
}