import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Public booking lookup by confirmation code and PIN. Keeps booking records
// closed to direct reads while preserving the public "My Booking" page.
const clean = (value, max = 500) => String(value || '').trim().slice(0, max);

const PUBLIC_FIELDS = [
  'confirmation_code', 'status', 'booking_type', 'contact_name', 'contact_email',
  'contact_phone', 'organization', 'event_description', 'event_location', 'space',
  'event_date', 'start_time', 'end_time', 'guest_count', 'catering_required',
  'catering_style', 'catering_service_level', 'estimated_total',
  'more_info_request_details', 'more_info_response',
];

function publicBooking(booking) {
  const out = {};
  for (const key of PUBLIC_FIELDS) out[key] = booking[key] ?? '';
  return out;
}

export default async function (req) {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const body = await req.json().catch(() => ({}));
    const code = clean(body.code, 40).toUpperCase();
    const pin = clean(body.pin, 20);
    if (!code || !pin) return Response.json({ error: 'Please enter both confirmation code and PIN.' }, { status: 400 });

    const rows = await svc.entities.BookingRequest.filter({ confirmation_code: code }, { limit: 5 });
    const booking = (rows.items || rows || []).find((row) => String(row.pin || '') === pin);
    if (!booking) return Response.json({ error: 'No booking found with that code and PIN.' }, { status: 404 });

    const action = clean(body.action || 'lookup', 20);
    if (action === 'respond') {
      const response = clean(body.response, 4000);
      if (!response) return Response.json({ error: 'Please enter a response.' }, { status: 400 });
      const updated = await svc.entities.BookingRequest.update(booking.id, { more_info_response: response });
      return Response.json({ booking: publicBooking(updated) });
    }

    return Response.json({ booking: publicBooking(booking) });
  } catch (error) {
    console.log('cateringBookingLookup failed:', error?.message || error);
    return Response.json({ error: 'The booking could not be loaded just now.' }, { status: 500 });
  }
}