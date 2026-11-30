import {
  programDateLine,
  programPlaceLine,
  programLink,
} from './websitePrograms.ts';
import { sendSystemEmail } from './systemMail.ts';
import { programEmailHtml } from './publicEmailHtml.ts';

// The subject each program email carries, matching its template's title.
function programSubject(template, variables) {
  const name = variables.program_name;
  switch (template) {
    case 'ProgramRegistrationConfirmed': return `Your seat is held for ${name}`;
    case 'ProgramWaitlisted': return `You are on the waitlist for ${name}`;
    case 'ProgramApproved': return `You are approved for ${name}`;
    case 'ProgramDeclined': return `About your registration for ${name}`;
    case 'ProgramWaitlistOffer': return `A seat has opened in ${name}`;
    default: return `We have your registration for ${name}`;
  }
}

// Sends one program email, filling in the lines every one of them needs so the
// program, its time and its place always read the same as they do on the page.
// A refused email never fails the registration it belongs to — the record is what
// matters, and the failure is left in the logs.
export async function sendProgramEmail(base44, { template, to, program, session, registration, extra = {}, nextStep = '', ctaLabel = '' }) {
  const address = String(to || '').trim();
  if (!address) return;

  const variables = {
    first_name: String(registration?.full_name || '').trim().split(/\s+/)[0] || 'there',
    full_name: registration?.full_name || '',
    program_name: program?.name || 'Candora program',
    date_line: programDateLine(program, session),
    place_line: programPlaceLine(program),
    cost_line: program?.cost ? `Cost: ${program.cost}` : '',
    contact_line: [program?.contact_email, program?.contact_phone].filter(Boolean).join(' · '),
    next_step: nextStep,
    cta_url: programLink(program),
    cta_label: ctaLabel || 'View the program',
    ...extra,
  };

  try {
    // Leaves through the organization's own sender (Brevo) — the app's built-in
    // sender is only the fallback, so a paused platform sender never stops these.
    const result = await sendSystemEmail(base44, {
      to: address,
      subject: programSubject(template, variables),
      html: programEmailHtml(template, variables),
      fromName: 'Candora Society',
    });
    if (!result.ok) {
      console.log('program email not sent', template, result.reason);
    }
  } catch (error) {
    console.log('program email failed', template, error?.message || error);
  }
}