import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { sendSystemEmail } from '../../shared/systemMail.ts';
import { cohortApprovedHtml } from '../../shared/publicEmailHtml.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
    }

    const { cohortRequestId } = await req.json();

    if (!cohortRequestId) {
      return Response.json({ error: 'cohortRequestId is required' }, { status: 400 });
    }

    // Get the cohort request
    const cohortRequest = await base44.entities.VolunteerCohortRequest.get(cohortRequestId);
    
    if (!cohortRequest) {
      return Response.json({ error: 'Cohort request not found' }, { status: 404 });
    }

    // Update cohort request status to approved
    await base44.entities.VolunteerCohortRequest.update(cohortRequestId, {
      status: 'approved',
      approved_by: user.email,
      approval_date: new Date().toISOString().split('T')[0],
    });

    // Create a portal card for the cohort
    const card = await base44.entities.PortalCard.create({
      title: `${cohortRequest.organization_name} Volunteer Portal`,
      description: `Dedicated portal for ${cohortRequest.organization_name} cohort volunteers. Access resources, sign up for shifts, and track group hours.`,
      category: 'cohort',
      icon: 'Building2',
      color: 'primary',
      is_active: true,
      sort_order: 100,
      metadata: {
        cohort_request_id: cohortRequestId,
        organization_name: cohortRequest.organization_name,
        organization_type: cohortRequest.organization_type,
        contact_email: cohortRequest.contact_email,
        contact_name: cohortRequest.contact_name,
        number_of_volunteers: cohortRequest.number_of_volunteers,
        areas_of_interest: cohortRequest.areas_of_interest,
      },
    });

    // Update cohort request with card ID
    await base44.entities.VolunteerCohortRequest.update(cohortRequestId, {
      card_created: true,
      card_id: card.id,
    });

    // Send email notification to the cohort contact
    const emailVariables = {
      contact_name: cohortRequest.contact_name || '',
      organization_name: cohortRequest.organization_name || '',
      organization_type: cohortRequest.organization_type || '',
      volunteer_count: String(cohortRequest.number_of_volunteers || ''),
      areas_of_interest: (cohortRequest.areas_of_interest || []).join(', '),
      cta_url: 'https://candora360.ca/volunteer-portal',
      cta_label: 'Open the volunteer portal',
    };
    const sent = await sendSystemEmail(base44, {
      to: cohortRequest.contact_email,
      subject: `Your Cohort Volunteer Request Has Been Approved!`,
      html: cohortApprovedHtml(emailVariables),
      fromName: 'Candora Society Volunteer Team',
    });
    if (!sent.ok) console.log('cohort approval email not sent', sent.reason);

    return Response.json({ 
      success: true, 
      message: 'Cohort request approved and portal card created successfully',
      card_id: card.id,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});