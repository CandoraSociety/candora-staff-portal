export const DONOR_COMMUNICATION_TEMPLATES = [
  {
    key: 'first_time_appreciation',
    label: 'First-time donor appreciation',
    description: 'A warm thank-you for a donor’s first recorded gift.',
    purpose: 'relationship_stewardship',
    subject: 'Thank you for your first gift, {{first_name}}',
    body: `Hi {{first_name}},

Thank you for your first gift to Candora Society. Your support helps create belonging, opportunity and care for people in our community.

We are grateful to have you with us.

Warmly,
Candora Society`,
  },
  {
    key: 'donation_thank_you',
    label: 'General donation thank-you',
    description: 'A straightforward thank-you for a recent gift.',
    purpose: 'relationship_stewardship',
    subject: 'Thank you for your generosity, {{first_name}}',
    body: `Hi {{first_name}},

Thank you for your gift to Candora Society. Your generosity makes a real difference in the lives of the people we serve.

With appreciation,
Candora Society`,
  },
  {
    key: 'milestone_recognition',
    label: 'Donor milestone recognition',
    description: 'Recognize a giving anniversary or milestone.',
    purpose: 'relationship_stewardship',
    subject: 'Thank you for your continued partnership, {{first_name}}',
    body: `Hi {{first_name}},

Thank you for your ongoing generosity and partnership with Candora Society. Your giving has helped sustain our programs and strengthen our community.

We are truly grateful for you.

Warmly,
Candora Society`,
  },
  {
    key: 'recurring_appreciation',
    label: 'Recurring donor appreciation',
    description: 'A thank-you for a donor with a recurring giving arrangement.',
    purpose: 'relationship_stewardship',
    subject: 'Thank you for your ongoing support, {{first_name}}',
    body: `Hi {{first_name}},

Thank you for your ongoing support of Candora Society. Your recurring generosity helps us plan with confidence and continue showing up for our community.

With gratitude,
Candora Society`,
  },
  {
    key: 'donor_reengagement',
    label: 'Donor re-engagement',
    description: 'A respectful check-in with a donor who has not given recently.',
    purpose: 'relationship_stewardship',
    subject: 'Checking in from Candora Society',
    body: `Hi {{first_name}},

We wanted to check in and share our appreciation for your past support of Candora Society. Your generosity has helped make our work possible.

If you would like to reconnect or learn more about what is happening now, we would be glad to hear from you.

Warmly,
Candora Society`,
  },
  {
    key: 'campaign_update',
    label: 'Campaign update',
    description: 'Share an update with donors connected to a campaign.',
    purpose: 'relationship_stewardship',
    subject: 'An update from Candora Society',
    body: `Hi {{first_name}},

Thank you for standing with Candora Society. We wanted to share a short update on the work your support helps make possible.

We are grateful for your partnership.

Warmly,
Candora Society`,
  },
  {
    key: 'program_impact_update',
    label: 'Program and community impact update',
    description: 'Share how donor support is making an impact.',
    purpose: 'relationship_stewardship',
    subject: 'Your support in action at Candora Society',
    body: `Hi {{first_name}},

Thank you for your generosity. Your support helps Candora Society continue offering programs and community connections that make a difference.

We are grateful to have you as part of this community.

With appreciation,
Candora Society`,
  },
  {
    key: 'personal_stewardship',
    label: 'Personal stewardship outreach',
    description: 'A personal note for a relationship-focused conversation.',
    purpose: 'relationship_stewardship',
    subject: 'A personal note from Candora Society',
    body: `Hi {{first_name}},

I wanted to reach out personally to thank you for your support of Candora Society. Your generosity matters, and we are grateful for your partnership.

I would be happy to connect if you would like to learn more about our work.

Warmly,
Candora Society`,
  },
];

export function renderDonorTemplate(text, donor) {
  const first = donor?.first_name || donor?.organization || 'friend';
  const last = donor?.last_name || '';
  const full = [donor?.first_name, donor?.last_name].filter(Boolean).join(' ') || donor?.organization || 'Donor';
  const values = {
    first_name: first,
    last_name: last,
    full_name: full,
    donor_name: donor?.organization ? `${full}${full ? ' · ' : ''}${donor.organization}` : full,
    organization: donor?.organization || '',
    total_giving: `$${(Number(donor?.recorded_total) || 0).toFixed(2)}`,
    last_gift_date: donor?.recorded_last_date || '',
    last_gift_amount: `$${(Number(donor?.recorded_last_amount) || 0).toFixed(2)}`,
    assigned_staff: donor?.assigned_to_name || '',
  };
  return String(text || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => (
    Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
  ));
}