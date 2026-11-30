// Branded HTML for the program, volunteer and EmpowerU emails, written out so
// they can leave through Brevo (or a connected mailbox) as a finished message.
// Same gold header band, cards and footer as every other Candora email.
import { shell, paragraph, card, cardRow, note, button } from './systemEmailHtml.ts';

const footer = (contact) => (contact
  ? `Please do not reply to this email. If you have a question, email ${contact}.`
  : 'Please do not reply to this email. For anything about this message, contact Candora Society.');

const details = (v) => [
  cardRow(card('Program', v.program_name), card('When', v.date_line)),
  cardRow(card('Where', v.place_line), v.cost_line ? card('Cost', String(v.cost_line).replace(/^Cost:\s*/, '')) : ''),
].join('');

// The six program emails a registration produces, in the wording the
// templates use.
export function programEmailHtml(template, v) {
  const name = v.first_name || 'there';
  const shared = {
    body: [
      details(v),
      v.waitlist_position ? cardRow(card('Your place in line', v.waitlist_position)) : '',
      v.next_step ? note('What happens next', v.next_step) : '',
      button(v.cta_label || 'View the program', v.cta_url),
      v.contact_line ? paragraph(`Questions? ${v.contact_line}`, { muted: true, size: 14 }) : '',
    ].join(''),
    footerNote: footer(v.contact_line),
  };

  switch (template) {
    case 'ProgramRegistrationConfirmed':
      return shell({
        heading: `Your seat is held, ${name}`,
        subheading: 'You are registered. Here are the details for the day.',
        ...shared,
      });
    case 'ProgramWaitlisted':
      return shell({
        heading: `You are on the waitlist, ${name}`,
        subheading: 'We will email you the moment a seat opens.',
        ...shared,
        body: [
          details(v),
          note('This program is full', 'No seat is held yet. We have placed you in line and will contact you as soon as one opens.'),
          v.waitlist_position ? cardRow(card('Your place in line', v.waitlist_position)) : '',
          v.next_step ? note('What happens next', v.next_step) : '',
          button(v.cta_label || 'View the program', v.cta_url),
        ].join(''),
      });
    case 'ProgramApproved':
      return shell({
        heading: `You are approved, ${name}`,
        subheading: 'Your place is confirmed. Here is what happens next.',
        ...shared,
      });
    case 'ProgramDeclined':
      return shell({
        heading: `About your registration, ${name}`,
        subheading: 'An update from our team about your registration.',
        body: [
          cardRow(card('Program', v.program_name)),
          paragraph('We are not able to offer you a place in this program right now.'),
          note('From our team', v.reason_line || v.next_step),
          button(v.cta_label || 'View the program', v.cta_url),
        ].join(''),
        footerNote: footer(v.contact_line),
      });
    case 'ProgramWaitlistOffer':
      return shell({
        heading: `A seat has opened, ${name}`,
        subheading: 'A seat has opened and it is yours if you still want it.',
        ...shared,
      });
    default:
      return shell({
        heading: `We have your registration, ${name}`,
        subheading: 'Your registration is with our team for review.',
        body: [
          details(v),
          note('Your place is not confirmed yet', v.next_step || 'A staff member reviews every registration before a seat is held, and we will email you with the decision.'),
          button(v.cta_label || 'View the program', v.cta_url),
          v.contact_line ? paragraph(`Questions? ${v.contact_line}`, { muted: true, size: 14 }) : '',
        ].join(''),
        footerNote: footer(v.contact_line),
      });
  }
}

// The applicant's own copy that their volunteer application arrived.
export function volunteerReceivedHtml(v) {
  return shell({
    heading: `Thank you, ${v.first_name || 'there'}`,
    subheading: 'Thank you for offering your time to Candora.',
    body: [
      cardRow(card('Role', v.role_title), v.commitment_line ? card('Commitment', v.commitment_line) : ''),
      cardRow(card('Where', v.place_line || 'Candora Society of Edmonton')),
      paragraph('Your volunteer application has arrived and a staff member will read it. Nothing is confirmed until you hear from us.'),
      v.next_step ? note('What happens next', v.next_step) : '',
      button(v.cta_label || 'Get Involved', v.cta_url),
    ].join(''),
    footerNote: footer(''),
  });
}

// The staff decision on a volunteer application.
export function volunteerDecisionHtml(v) {
  return shell({
    heading: `An update on your application, ${v.first_name || 'there'}`,
    subheading: 'Our volunteer team has an update for you.',
    body: [
      cardRow(card('Role', v.role_title)),
      note('Where it stands', v.status_line),
      note('What happens next', v.next_step),
      button(v.cta_label || 'Get Involved', v.cta_url),
      paragraph('If you have questions, reply to this email and it will reach our volunteer team.', { muted: true, size: 14 }),
    ].join(''),
    footerNote: footer(''),
  });
}

// The coordinator's alert that a new application came in.
export function volunteerAlertHtml(v) {
  return shell({
    heading: `New volunteer application: ${v.role_title}`,
    subheading: `${v.applicant_name} has applied to volunteer.`,
    body: [
      cardRow(card('Applicant', v.applicant_name), card('Email', v.applicant_email)),
      cardRow(card('Phone', v.applicant_phone), card('Availability', v.availability_line)),
      note('Skills', v.skills_line),
      note('Experience', v.experience_line),
      note('References', v.references_line),
      paragraph('Review this application in Website Studio under Volunteers, where you can approve, waitlist or decline it. The applicant is emailed every decision.'),
      button(v.cta_label || 'Review in Website Studio', v.cta_url),
    ].join(''),
    footerNote: footer(''),
  });
}

// A family's Kids Gift Shop registration, with the code they check in with.
export function giftShopConfirmationHtml(v) {
  return shell({
    heading: `You are registered, ${v.guardian_name || 'there'}`,
    subheading: 'Your family\'s place at the Kids Gift Shop is confirmed.',
    body: [
      cardRow(card('Check-in code', v.checkin_code), card('Your time', v.time_label)),
      cardRow(card('Day', v.event_date), card('Where', v.event_location)),
      note('Who you registered', v.registration_details),
      paragraph('Bring your check-in code to the registration desk. Please arrive within your time slot — if your family is not signed in during it, we may not be able to fit you in.'),
    ].join(''),
    footerNote: footer(v.contact_email),
  });
}

// The notice that a volunteer cohort's portal is ready.
export function cohortApprovedHtml(v) {
  return shell({
    heading: `Your cohort request is approved, ${v.contact_name || 'there'}`,
    subheading: 'A dedicated portal has been created for your group.',
    body: [
      cardRow(card('Organization', v.organization_name), card('Organization type', v.organization_type)),
      cardRow(card('Expected volunteers', v.volunteer_count), card('Areas of interest', v.areas_of_interest)),
      paragraph('You can now access volunteer resources, sign up for shifts, and track your group\'s hours.'),
      paragraph('If you have any questions, please do not hesitate to reach out. Thank you for your commitment to making a difference.'),
      button(v.cta_label || 'Open the volunteer portal', v.cta_url),
    ].join(''),
    footerNote: footer(''),
  });
}