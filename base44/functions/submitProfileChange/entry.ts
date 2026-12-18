import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

async function sha256Hex(value) {
  const encoder = new TextEncoder();
  const data = encoder.encode(String(value || ''));
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { volunteer_id, changes, volunteer_email, volunteer_password } = body || {};

    if (!volunteer_id || !changes || !volunteer_email || !volunteer_password) {
      return Response.json({ error: 'Missing required fields' }, { status: 400 });
    }
    const ALLOWED_FIELDS = new Set([
      'phone', 'address', 'city', 'emergency_contact_name', 'emergency_contact_phone',
      'availability', 'skills', 'allergies', 'food_restriction',
    ]);
    if (Object.keys(changes).some((key) => !ALLOWED_FIELDS.has(key))) {
      return Response.json({ error: 'One or more requested fields cannot be changed here.' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const volunteer = await svc.entities.Volunteer
      .get(volunteer_id)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!volunteer) {
      return Response.json({ error: 'Volunteer not found' }, { status: 404 });
    }

    // Verify ownership of the volunteer portal account, not just a matching
    // email address. The password is checked against the same stored hash the
    // portal sign-in uses; it is never stored on the change request.
    if (String(volunteer.email || '').trim().toLowerCase() !== String(volunteer_email || '').trim().toLowerCase()) {
      return Response.json({ error: 'The volunteer email does not match this profile.' }, { status: 403 });
    }
    if (!volunteer.password_hash) {
      return Response.json({ error: 'This volunteer account has no password set. Contact the coordinator.' }, { status: 403 });
    }
    const enteredHash = await sha256Hex(volunteer_password);
    if (enteredHash !== volunteer.password_hash) {
      return Response.json({ error: 'Your portal password did not match. Please sign in again and retry.' }, { status: 403 });
    }

    // Build change summary
    const changedFields = Object.keys(changes);
    const changeSummary = changedFields.map(field => {
      const oldValue = volunteer[field];
      const newValue = changes[field];
      return `${field}: ${oldValue} → ${newValue}`;
    }).join(', ');

    // Create profile change request — staff review is still required before
    // anything is applied to the volunteer record.
    const changeRequest = await svc.entities.VolunteerProfileChange.create({
      volunteer_id: volunteer.id,
      volunteer_name: `${volunteer.first_name} ${volunteer.last_name}`,
      volunteer_email: volunteer.email,
      changes_requested: changes,
      change_summary: changeSummary,
      status: 'pending',
      submitted_date: new Date().toISOString(),
    });

    // Notify coordinator
    await svc.integrations.Core.SendEmail({
      to: 'volunteer.coordinator@candorasociety.com',
      subject: `Profile Change Request - ${volunteer.first_name} ${volunteer.last_name}`,
      body: `
        <h2>Profile Change Request</h2>
        <p><strong>Volunteer:</strong> ${volunteer.first_name} ${volunteer.last_name}</p>
        <p><strong>Email:</strong> ${volunteer.email}</p>
        <p><strong>Changes Requested:</strong></p>
        <ul>
          ${changedFields.map(field => `
            <li>
              <strong>${field}:</strong><br>
              From: ${volunteer[field] || 'N/A'}<br>
              To: ${changes[field]}
            </li>
          `).join('')}
        </ul>
        <p>Please review and approve/reject this change in the Volunteer Manager portal.</p>
      `,
    });

    return Response.json({
      success: true,
      message: 'Profile changes submitted for approval',
      request_id: changeRequest.id
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});