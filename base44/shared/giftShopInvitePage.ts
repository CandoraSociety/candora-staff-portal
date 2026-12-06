// The Kids Gift Shop pre-registration form as a standalone page. It is served
// straight from a backend function, so it carries no portal code, no session
// and no client SDK — the family's browser only ever receives this one page,
// built from their own invitation. Every check still runs in
// redeemGiftShopInvite, which is the same code the rest of the app uses.

import {
  buildPublicInvite,
  buildPublicGeneral,
  redeemGiftShopInvite,
  redeemGeneralRegistration,
  slotLabel,
  GIFT_SHOP_AGE_BANDS,
  GIFT_SHOP_GENDERS,
  GIFT_SHOP_RECIPIENTS,
  GIFT_SHOP_GENERAL_MAX_CHILDREN,
  GIFT_SHOP_GENERAL_CLOSES_LABEL,
} from './giftShopInvites.ts';
import { DEFAULT_EVENT_DATE, DEFAULT_EVENT_LOCATION } from './giftShopEvent.ts';

export const GIFT_SHOP_CONTACT_EMAIL = 'info@candorasociety.com';

// Kept in step with src/lib/dataPrivacy.js — every Candora form says the same
// thing about where a family's details are stored.
const DATA_STORAGE_ACK =
  'I understand that the information I submit is stored by Base44, the third-party platform that hosts Candora 360. ' +
  'That data is kept in the United States, is encrypted in transit and at rest, and can be accessed by authorized ' +
  'Candora staff and, when needed for support or security, by Base44. It is used only to run the Kids Gift Shop, and ' +
  `I can ask to see, correct or delete it by emailing ${GIFT_SHOP_CONTACT_EMAIL}.`;
const LOGO_URL = 'https://media.base44.com/images/public/6a249282cb496579542673b7/6d7d8de5b7cf5f4838f9d1df98d171cc_kids-gift-shop-logo.png';

const AGE_LABELS = { '0-5': '0–5 years', '6-16': '6–16 years' };
const GENDER_LABELS = { female: 'Female', male: 'Male' };
const RECIPIENT_LABELS = {
  mother: 'Mother',
  father: 'Father',
  grandmother: 'Grandmother',
  grandfather: 'Grandfather',
  aunt: 'Aunt',
  uncle: 'Uncle',
  caregiver: 'Caregiver',
  other: 'Other',
};

export const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const options = (list, selected, labels, placeholder) => [
  `<option value="">${escapeHtml(placeholder)}</option>`,
  ...list.map(value => `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(labels[value] || value)}</option>`),
].join('');

const STYLES = `
  :root{--navy:#0a0f29;--gold:#fccf03;--ink:#080c21;--muted:#626784;--line:#dadce7;--bg:#f9fafb;--card:#fff}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.55}
  .band{background:var(--gold);color:var(--navy)}
  .wrap{max-width:640px;margin:0 auto;padding:0 18px}
  .band .wrap{display:flex;align-items:center;gap:12px;padding-top:16px;padding-bottom:16px}
  .band img{height:38px;width:auto}
  .band h1{margin:0;font-size:17px;letter-spacing:.02em}
  .band p{margin:0;font-size:12px;text-transform:uppercase;letter-spacing:.16em;font-weight:700;opacity:.75}
  main{padding:26px 0 48px}
  .card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:20px;margin-bottom:16px}
  h2{margin:0 0 6px;font-size:22px;line-height:1.25}
  .lede{margin:0 0 18px;color:var(--muted);font-size:15px}
  .eyebrow{margin:0 0 6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.18em;color:var(--muted)}
  .notice{background:#fffbeb;border:1px solid #f5e3a3;border-radius:10px;padding:14px 16px;font-size:14px;margin-bottom:16px}
  .notice strong{display:block;margin-bottom:4px}
  .error{background:#fef2f2;border:1px solid #fecaca;color:#991b1b;border-radius:10px;padding:12px 14px;font-size:14px;margin-bottom:16px}
  label{display:block;font-size:13px;font-weight:600;margin-bottom:14px}
  input[type=text],input[type=email],input[type=tel],select{width:100%;margin-top:6px;padding:11px 12px;font-size:16px;font-family:inherit;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:8px}
  input:focus,select:focus{outline:2px solid var(--gold);outline-offset:1px;border-color:var(--gold)}
  .row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .gifts{margin-bottom:14px}
  .gifts>span{display:block;font-size:13px;font-weight:600;margin-bottom:6px}
  .seg{display:flex;gap:8px}
  .seg label{flex:1;margin:0;position:relative;display:block;text-align:center;border:1px solid var(--line);border-radius:8px;padding:10px 8px;background:#fff;cursor:pointer;font-size:14px;font-weight:600}
  .seg input{position:absolute;opacity:0;pointer-events:none}
  .seg label:has(input:checked){border-color:var(--navy);background:#fffbe6;box-shadow:inset 0 0 0 1px var(--navy)}
  .gift-box{border:1px solid var(--line);border-radius:10px;padding:12px 14px 0;margin-bottom:14px;background:#fbfcfe}
  .gift-gender[hidden]{display:none}
  /* The gender question only appears for Other and Caregiver. */
  .gift-label{display:block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.14em;color:var(--muted);margin-bottom:10px}
  .gift-two{display:none}
  .child-fields:has(input[name$="_gifts"][value="2"]:checked) .gift-two{display:block}
  .child{border:1px solid var(--line);border-radius:10px;padding:14px;margin-bottom:12px}
  .child-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
  .child-head span{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.14em;color:var(--muted)}
  details.child{padding:0}
  details.child>summary{list-style:none;cursor:pointer;padding:13px 14px;font-size:14px;font-weight:600;color:var(--navy);display:flex;align-items:center;gap:9px}
  details.child>summary::-webkit-details-marker{display:none}
  details.child>summary::before{content:'+';font-size:17px;font-weight:700;color:var(--muted);line-height:1}
  details.child[open]>summary::before{content:'–'}
  details.child[open]>summary{border-bottom:1px solid var(--line);margin-bottom:14px}
  details.child .child-body{padding:0 14px 14px}
  details.child .child-body details.child{margin:12px 0 0}
  .slots{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:8px;margin-top:6px}
  .slot{position:relative;display:block;margin:0;border:1px solid var(--line);border-radius:8px;padding:9px 10px;background:#fff;cursor:pointer;font-weight:500}
  .slot input{position:absolute;opacity:0;pointer-events:none}
  .slot .time{display:block;font-size:13px;font-weight:700}
  .slot .left{display:block;font-size:11px;color:var(--muted)}
  .slot:has(input:checked){border-color:var(--navy);background:#fffbe6;box-shadow:inset 0 0 0 1px var(--navy)}
  .slot.is-full{background:#f1f2f6;color:#9aa0b4;cursor:not-allowed}
  .slot.is-full .time{text-decoration:line-through}
  .actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:4px}
  button{font:inherit}
  .btn{display:inline-block;border:0;border-radius:10px;padding:15px 26px;font-size:16px;font-weight:700;background:var(--navy);color:var(--gold);cursor:pointer}
  .btn:disabled{opacity:.6;cursor:not-allowed}
  .btn-ghost{background:#fff;color:var(--navy);border:1px solid var(--line);font-weight:600;padding:11px 16px;font-size:14px;border-radius:9px;cursor:pointer}
  .submit{width:100%;margin-top:8px}
  .privacy{background:#f4f6fb;border:1px solid var(--line);border-radius:10px;padding:14px 16px;margin:16px 0 4px}
  .privacy label{display:flex;gap:10px;align-items:flex-start;margin:0;font-size:13px;font-weight:400;line-height:1.55;color:var(--muted)}
  .privacy input{margin:2px 0 0;flex:0 0 auto;width:18px;height:18px;accent-color:var(--navy)}
  .done{text-align:center;padding:34px 20px}
  .done .tick{width:58px;height:58px;border-radius:50%;background:#ecfdf5;color:#047857;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;font-size:28px}
  footer{padding:0 0 40px;text-align:center;color:var(--muted);font-size:13px}
  footer a{color:var(--navy)}
  @media (max-width:420px){.row{grid-template-columns:1fr}}
`;

function childFields(index, value) {
  const gifts = String(value?.gift_count || '1') === '2' ? '2' : '1';
  // Only child one's fields are always on screen, so only those can be marked
  // required for the browser. Everything else is checked on the server, because
  // a hidden field (a closed child, or gift two with one gift) would block the
  // form from ever submitting.
  const req = index === 1 ? ' required' : '';
  return `
      <label>Child’s name
        <input type="text" name="child_${index}_name" value="${escapeHtml(value?.child_name || '')}" autocomplete="off"${req} />
      </label>
      <div class="row">
        <label>Age
          <select name="child_${index}_age"${req}>${options(GIFT_SHOP_AGE_BANDS, value?.age_band || '', AGE_LABELS, 'Select age')}</select>
        </label>
        <div class="gifts">
          <span>How many gifts</span>
          <div class="seg">
            <label><input type="radio" name="child_${index}_gifts" value="1"${gifts === '1' ? ' checked' : ''} /><span>1 gift</span></label>
            <label><input type="radio" name="child_${index}_gifts" value="2"${gifts === '2' ? ' checked' : ''} /><span>2 gifts</span></label>
          </div>
        </div>
      </div>
      <div class="gift-box">
        <span class="gift-label">Gift 1</span>
        <label>Who is the gift for?
          <select name="child_${index}_gift1_rec"${req}>${options(GIFT_SHOP_RECIPIENTS, value?.gift_1_rec || '', RECIPIENT_LABELS, 'Select who the gift is for')}</select>
        </label>
        <label class="gift-gender" data-gender-for="child_${index}_gift1"${['other', 'caregiver'].includes(value?.gift_1_rec || '') ? '' : ' hidden'}>The gift is for a…
          <select name="child_${index}_gift1">${options(GIFT_SHOP_GENDERS, value?.gift_1 || '', GENDER_LABELS, 'Select')}</select>
        </label>
      </div>
      <div class="gift-box gift-two">
        <span class="gift-label">Gift 2</span>
        <label>Who is the gift for?
          <select name="child_${index}_gift2_rec">${options(GIFT_SHOP_RECIPIENTS, value?.gift_2_rec || '', RECIPIENT_LABELS, 'Select who the gift is for')}</select>
        </label>
        <label class="gift-gender" data-gender-for="child_${index}_gift2"${['other', 'caregiver'].includes(value?.gift_2_rec || '') ? '' : ' hidden'}>The gift is for a…
          <select name="child_${index}_gift2">${options(GIFT_SHOP_GENDERS, value?.gift_2 || '', GENDER_LABELS, 'Select')}</select>
        </label>
      </div>
  `;
}

// Child one is always on the page. A single "Add a child" toggle sits under it,
// and each one you open carries the next one inside it — so the button can be
// pressed once per extra child, with no cap on the family's size. It is all
// plain <details>, so it works with no JavaScript at all.
function childToggle(index, maxChildren, values) {
  const value = values?.[index - 1];
  return `
    <details class="child"${value ? ' open' : ''}>
      <summary>Add a child</summary>
      <div class="child-body">
        <p class="eyebrow" style="margin:0 0 10px">Child ${index}</p>
        <div class="child-fields">${childFields(index, value)}</div>
        ${index < maxChildren ? childToggle(index + 1, maxChildren, values) : ''}
      </div>
    </details>
  `;
}

function childBlocks(maxChildren, values) {
  return `
    <div class="child"><div class="child-head"><span>Child 1</span></div><div class="child-fields">${childFields(1, values?.[0])}</div></div>
    ${maxChildren > 1 ? childToggle(2, maxChildren, values) : ''}
  `;
}

export function shell({ title, body, maxChildren = 1, mode = 'invite' }) {
  const general = mode === 'general';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>${escapeHtml(title)}</title>
<style>${STYLES}</style>
</head>
<body data-max-children="${maxChildren}">
  <header class="band">
    <div class="wrap">
      <img src="${LOGO_URL}" alt="Candora" />
      <div>
        <h1>Kids Gift Shop</h1>
        <p>Winter Wonderland · ${general ? 'Registration' : 'Pre-registration'}</p>
      </div>
    </div>
  </header>
  <main class="wrap">
    ${body}
  </main>
  <footer>
    ${general ? 'Questions? Email' : 'Questions, or trouble with your link? Email'}
    <a href="mailto:${GIFT_SHOP_CONTACT_EMAIL}">${GIFT_SHOP_CONTACT_EMAIL}</a>
  </footer>
  <script>
    (function () {
      var asks = { other: 1, caregiver: 1 };
      var sync = function (select) {
        var label = document.querySelector('[data-gender-for="' + select.name.replace(/_rec$/, '') + '"]');
        if (!label) return;
        var gender = label.querySelector('select');
        var show = !!asks[select.value];
        label.hidden = !show;
        gender.disabled = !show;
        if (!show) gender.value = '';
      };
      Array.prototype.forEach.call(document.querySelectorAll('select[name$="_rec"]'), function (select) {
        select.addEventListener('change', function () { sync(select); });
        sync(select);
      });
    })();
  </script>
</body>
</html>`;
}

function closedPage(state, mode = 'invite') {
  if (mode === 'general') {
    const generalCopy = {
      expired: {
        heading: 'Registration has closed',
        text: `Registration for the Kids Gift Shop closed on ${GIFT_SHOP_GENERAL_CLOSES_LABEL}. Email us and we will let you know what is still available.`,
      },
      full: {
        heading: 'Every shopping time is full',
        text: 'All of the Kids Gift Shop shopping times are now taken. Email us and we will let you know if a place opens up.',
      },
    }[state] || {
      heading: 'Registration is not open right now',
      text: 'Email us and we will let you know when registration is available.',
    };

    return shell({
      mode,
      title: `${generalCopy.heading} · Kids Gift Shop`,
      body: `
      <div class="card">
        <h2>${escapeHtml(generalCopy.heading)}</h2>
        <p class="lede">${escapeHtml(generalCopy.text)}</p>
        <a class="btn" href="mailto:${GIFT_SHOP_CONTACT_EMAIL}">Email the office</a>
      </div>
    `,
    });
  }

  const copy = {
    registered: {
      heading: 'This invitation has already been used',
      text: 'Your family is already registered for the Kids Gift Shop. If you need to change a time or add a child, email us and we will help.',
    },
    expired: {
      heading: 'This invitation has closed',
      text: 'The pre-registration window for this link has ended. Email us and we will let you know what is still available.',
    },
    revoked: {
      heading: 'This invitation was cancelled',
      text: 'This link is no longer active. Email us and we will sort out your family’s registration.',
    },
    invalid: {
      heading: 'This link was not recognised',
      text: 'The link may be incomplete. Copy the whole link from your invitation email and try again, or email us and we will send a fresh one.',
    },
  }[state] || {
    heading: 'This link was not recognised',
    text: 'Copy the whole link from your invitation email and try again, or email us and we will send a fresh one.',
  };

  return shell({
    title: `${copy.heading} · Kids Gift Shop`,
    body: `
      <div class="card">
        <h2>${escapeHtml(copy.heading)}</h2>
        <p class="lede">${escapeHtml(copy.text)}</p>
        <a class="btn" href="mailto:${GIFT_SHOP_CONTACT_EMAIL}">Email the office</a>
      </div>
    `,
  });
}

function successPage({
  children = [],
  time_label: timeLabel,
  checkin_code: checkinCode,
  emailed = false,
  texted = false,
  event_date: eventDate = '',
  event_location: eventLocation = '',
}) {
  // Say what actually reached the family — a family with no email address is
  // reached by text alone.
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
    title: 'You’re registered · Kids Gift Shop',
    body: `
      <div class="card done">
        <div class="tick">✓</div>
        <h2>You’re registered</h2>
        <p class="lede">
          ${escapeHtml(names)} ${children.length > 1 ? 'are' : 'is'} booked for ${escapeHtml(timeLabel || '')} on
          ${escapeHtml(eventDate || DEFAULT_EVENT_DATE)} at ${escapeHtml(eventLocation || DEFAULT_EVENT_LOCATION)}.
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
        <div class="notice" style="text-align:left;margin:12px 0 0">
          <strong>Please arrive on time</strong>
          If your family does not arrive within your scheduled time slot, we may not be able to accommodate you.
        </div>
      </div>
    `,
  });
}

// The general form has no invitation to confirm, so it asks for an email
// address instead of the contact the link was sent to.
function guardianCard({ general, invite, values }) {
  if (general) {
    return `        <div class="card">
          <label>Parent or guardian’s name
            <input type="text" name="guardian_name" value="${escapeHtml(values.guardian_name || '')}" autocomplete="name" required />
          </label>
          <label>Parent or guardian’s phone number
            <input type="tel" name="guardian_phone" value="${escapeHtml(values.guardian_phone || '')}" autocomplete="tel" placeholder="780-555-1234" required />
          </label>
          <label>Email address <span style="font-weight:400;color:var(--muted)">(optional)</span>
            <input type="email" name="guardian_email" value="${escapeHtml(values.guardian_email || '')}" autocomplete="email" placeholder="you@example.com" />
          </label>
        </div>`;
  }
  return `        <div class="card">
          <label>Parent or guardian’s name
            <input type="text" name="guardian_name" value="${escapeHtml(values.guardian_name || invite?.guardian_name || '')}" autocomplete="name" required />
          </label>
          <label>Parent or guardian’s phone number
            <input type="tel" name="guardian_phone" value="${escapeHtml(values.guardian_phone || '')}" autocomplete="tel" placeholder="780-555-1234" required />
          </label>
          <label>Email or phone this invitation was sent to
            <input type="text" name="contact" value="${escapeHtml(values.contact || '')}" autocomplete="email" placeholder="you@example.com or 780-555-1234" required />
          </label>
          <p class="eyebrow" style="margin:0">Either one works, whichever your invitation came to.</p>
        </div>`;
}

export function renderGiftShopForm({ mode = 'invite', state, invite, slots = [], values = {}, error = '' }) {
  // Full: the family is offered the waitlist instead of a shopping time.
  if (state === 'full') return renderGiftShopFullPage({ mode, token: values.token || '' });
  if (state !== 'open') return closedPage(state, mode);

  const general = mode === 'general';
  // An invitation never caps the size of the family: the page lays out a generous
  // run of child blocks and the server accepts every block that is filled in.
  const maxChildren = general
    ? Math.min(Math.max(Number(invite?.max_children) || GIFT_SHOP_GENERAL_MAX_CHILDREN, 1), 6)
    : 12;
  const blocks = childBlocks(maxChildren, values.children);

  const slotCards = (slots.length ? slots : []).map(slot => `
    <label class="slot${Number(slot.remaining) > 0 ? '' : ' is-full'}" data-remaining="${Number(slot.remaining) || 0}">
      <input type="radio" name="time_slot" value="${escapeHtml(slot.value)}"${values.time_slot === slot.value ? ' checked' : ''}${Number(slot.remaining) > 0 ? '' : ' disabled'} required />
      <span class="time">${escapeHtml(slot.label)}</span>
      <span class="left">${slot.remaining}</span>
    </label>
  `).join('');

  const guardianCardHtml = guardianCard({ general, invite, values });

  return shell({
    mode,
    title: general ? 'Register · Kids Gift Shop' : 'Book a shopping time · Kids Gift Shop',
    maxChildren,
    body: `
      <h2>${general ? 'Register for the Kids Gift Shop' : 'Book a shopping time'}</h2>
      <p class="lede">${general
        ? 'Each child picks out a gift for someone special. Choose a shopping time that works for your family and we will have everything ready.'
        : 'Each child picks out a gift for someone special. Choose a time and we will have everything ready.'}</p>

      ${general ? '' : `<div class="notice">
        <strong>This link works once</strong>
        It is for ${escapeHtml(invite?.guardian_name || 'your family')}. To use it, confirm the email address or phone number the invitation was sent to. Please register only the children in your family who will be shopping with us.
      </div>`}

      ${error ? `<div class="error">${escapeHtml(error)}</div>` : ''}

      ${general ? '' : '<p class="eyebrow" style="margin-bottom:10px">All fields are required.</p>'}

      <form method="post">
        ${general ? '' : `<input type="hidden" name="token" value="${escapeHtml(values.token || '')}" />`}

${guardianCardHtml}

        <div class="card">
          <p class="eyebrow">Children</p>
          <p class="lede" style="margin-bottom:14px">Add each child coming to shop.</p>
          ${blocks}
        </div>

        <div class="card">
          <p class="eyebrow">Shopping time · places left</p>
          <div class="slots">${slotCards}</div>
        </div>

        <div class="privacy">
          <label>
            <input type="checkbox" name="data_ack" value="yes"${values.data_ack ? ' checked' : ''} required />
            <span>${DATA_STORAGE_ACK}</span>
          </label>
        </div>

        <button type="submit" class="btn submit">Complete registration</button>
      </form>
    `,
  });
}

const WAITLIST_ORDER_NOTE =
  'If a space becomes available, waitlisted families are contacted in the order in which they registered for the waitlist.';

// Shown once every place the family's link can offer is gone. The family is
// asked whether they want to be waitlisted, and told how the waitlist works,
// before they are asked to fill anything in.
export function renderGiftShopFullPage({ mode = 'invite', token = '', preview = false }) {
  const previewQuery = preview ? '&preview_waitlist=1' : '';
  const href = mode === 'general'
    ? `?waitlist=1${previewQuery}`
    : `?token=${encodeURIComponent(token)}&waitlist=1${previewQuery}`;
  return shell({
    mode,
    title: 'Registration is full · Kids Gift Shop',
    body: `
      <div class="card">
        <h2>Registration for the Kids Gift Shop is full</h2>
        <p class="lede">Every shopping time is taken right now. Would you like us to put your family on the waitlist in case a space becomes available?</p>
        <p style="font-size:13px;color:var(--muted);margin:0 0 18px">${escapeHtml(WAITLIST_ORDER_NOTE)}</p>
        <a class="btn" href="${escapeHtml(href)}">Register for Waitlist</a>
      </div>
    `,
  });
}

// The same information as registration, without a shopping time to choose.
export function renderGiftShopWaitlistForm({ mode = 'invite', token = '', invite, values = {}, error = '', preview = false }) {
  const general = mode === 'general';
  const maxChildren = general
    ? Math.min(Math.max(Number(invite?.max_children) || GIFT_SHOP_GENERAL_MAX_CHILDREN, 1), 6)
    : 12;
  return shell({
    mode,
    title: 'Register for the waitlist · Kids Gift Shop',
    maxChildren,
    body: `
      <h2>Register for the waitlist</h2>
      <p class="lede">Tell us about the children who would like to shop and we will contact you if a space opens up.</p>

      <div class="notice">
        <strong>No shopping time yet</strong>
        ${escapeHtml(WAITLIST_ORDER_NOTE)}
      </div>

      ${error ? `<div class="error">${escapeHtml(error)}</div>` : ''}

      <form method="post">
        <input type="hidden" name="intent" value="waitlist" />
        ${preview ? '<input type="hidden" name="preview_waitlist" value="1" />' : ''}
        ${general ? '' : `<input type="hidden" name="token" value="${escapeHtml(token || values.token || '')}" />`}

${guardianCard({ general, invite, values })}

        <div class="card">
          <p class="eyebrow">Children</p>
          <p class="lede" style="margin-bottom:14px">Add each child who would like to shop.</p>
          ${childBlocks(maxChildren, values.children)}
        </div>

        <div class="privacy">
          <label>
            <input type="checkbox" name="data_ack" value="yes"${values.data_ack ? ' checked' : ''} required />
            <span>${DATA_STORAGE_ACK}</span>
          </label>
        </div>

        <button type="submit" class="btn submit">Register for Waitlist</button>
      </form>
    `,
  });
}

export function renderWaitlistSuccessPage({ mode = 'invite', children = [], already = false }) {
  const names = children.length > 1
    ? `${children.slice(0, -1).join(', ')} and ${children[children.length - 1]}`
    : children[0] || 'Your family';
  return shell({
    mode,
    title: 'You’re on the waitlist · Kids Gift Shop',
    body: `
      <div class="card done">
        <div class="tick">✓</div>
        <h2>${already ? 'You’re already on the waitlist' : 'You’re on the waitlist'}</h2>
        <p class="lede">${escapeHtml(names)} ${children.length > 1 ? 'are' : 'is'} on the Kids Gift Shop waitlist. We will contact you if a space becomes available.</p>
        <div class="notice" style="text-align:left">${escapeHtml(WAITLIST_ORDER_NOTE)}</div>
      </div>
    `,
  });
}

export function renderSuccessPage(result) {
  return successPage(result);
}

// Turns a submitted form into the payload redeemGiftShopInvite expects, and
// keeps the typed answers so an error can show them again.
export function readInviteForm(form) {
  const children = [];
  const values = [];
  // Read every child block the page posted, so a large family is never cut off.
  const indexes = [];
  for (const key of form.keys()) {
    const match = /^child_(\d+)_name$/.exec(String(key));
    if (match) indexes.push(Number(match[1]));
  }
  const lastIndex = indexes.length ? Math.max(...indexes) : 1;
  for (let index = 1; index <= lastIndex; index += 1) {
    const name = String(form.get(`child_${index}_name`) || '').trim();
    const age = String(form.get(`child_${index}_age`) || '');
    const giftCount = Number(form.get(`child_${index}_gifts`) || 1);
    const gift1 = String(form.get(`child_${index}_gift1`) || '');
    const gift2 = giftCount === 2 ? String(form.get(`child_${index}_gift2`) || '') : '';
    const gift1Rec = String(form.get(`child_${index}_gift1_rec`) || '');
    const gift2Rec = giftCount === 2 ? String(form.get(`child_${index}_gift2_rec`) || '') : '';
    values.push({
      child_name: name,
      age_band: age,
      gift_count: String(giftCount),
      gift_1: gift1,
      gift_2: gift2,
      gift_1_rec: gift1Rec,
      gift_2_rec: gift2Rec,
    });
    // A block nobody touched is just an unused child slot. A block that has
    // anything filled in is sent on, even without a name, so the server can
    // report what is missing instead of quietly dropping the child.
    const touched = Boolean(name || age || gift1 || gift1Rec || gift2 || gift2Rec || giftCount === 2);
    if (!touched) continue;
    children.push({
      child_number: index,
      child_name: name,
      age_band: age,
      gift_count: giftCount,
      gift_1_gender: gift1,
      gift_2_gender: giftCount === 2 ? gift2 : null,
      gift_1_recipient: gift1Rec,
      gift_2_recipient: giftCount === 2 ? gift2Rec : null,
    });
  }

  return {
    payload: {
      guardian_name: String(form.get('guardian_name') || ''),
      guardian_phone: String(form.get('guardian_phone') || ''),
      guardian_email: String(form.get('guardian_email') || ''),
      contact: String(form.get('contact') || ''),
      time_slot: String(form.get('time_slot') || ''),
      children,
    },
    values: {
      token: String(form.get('token') || ''),
      guardian_name: String(form.get('guardian_name') || ''),
      guardian_phone: String(form.get('guardian_phone') || ''),
      guardian_email: String(form.get('guardian_email') || ''),
      contact: String(form.get('contact') || ''),
      time_slot: String(form.get('time_slot') || ''),
      data_ack: form.get('data_ack') === 'yes',
      children: values,
    },
  };
}

export const giftShopHtmlResponse = (html, status = 200) => new Response(html, {
  status,
  headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
  },
});

export { buildPublicInvite, redeemGiftShopInvite, slotLabel };
export { buildPublicGeneral, redeemGeneralRegistration };