import { REG_STATUS_OPTIONS } from '@/lib/receptionConstants';

// Program areas managed by the Central Registration portal. Each area maps to
// the SAME entities its own portal uses — no duplicate registration data.
export const REG_AREA_OPTIONS = [
  { key: 'community', label: 'Community Programs', color: '#f97316', path: '/community/programs' },
  { key: 'empoweru', label: 'EmpowerU', color: '#8b5cf6', path: '/empoweru/cohorts' },
  { key: 'phac', label: 'PHAC Programs (0-6)', color: '#0ea5e9', path: '/phac/programs' },
  { key: 'ell', label: 'ELL (English Language Learning)', color: '#22c55e', path: '/ell/learners' },
  { key: 'digilit', label: 'Digital Literacy', color: '#6366f1', path: '/digilit/participants' },
  { key: 'frn', label: 'FRN Targeted Programs', color: '#14b8a6', path: '/frn/participants' },
  { key: 'volunteer', label: 'Volunteer Program', color: '#ec4899', path: '/volunteermgr/volunteers' },
  { key: 'kids_gift_shop', label: 'Kids Gift Shop', color: '#e11d48', path: '/central-registration/registrations' },
  { key: 'reception', label: 'Other / Cross-Portal', color: '#64748b', path: '/reception/registration' },
];
export const REG_AREA_LABELS = Object.fromEntries(REG_AREA_OPTIONS.map(a => [a.key, a.label]));
export const REG_AREA_COLORS = Object.fromEntries(REG_AREA_OPTIONS.map(a => [a.key, a.color]));
export const REG_AREA_PATHS = Object.fromEntries(REG_AREA_OPTIONS.map(a => [a.key, a.path]));

// Rooms used for scheduling sessions/classes on the Central Registration calendar.
export const ROOM_OPTIONS = [
  { value: 'small_classroom', label: 'Small Classroom', abbr: 'SC', color: '#0d9488' },
  { value: 'employment_classroom', label: 'Employment Classroom', abbr: 'EC', color: '#d97706' },
  { value: 'large_classroom', label: 'Large Classroom', abbr: 'LC', color: '#2563eb' },
  { value: 'echo_valley', label: 'Echo Valley', abbr: 'EV', color: '#65a30d' },
  { value: 'arc', label: 'ARC', abbr: 'ARC', color: '#9333ea' },
  { value: 'virtual', label: 'Virtual', abbr: 'V', color: '#0891b2' },
  { value: 'other', label: 'Other', abbr: 'O', color: '#64748b' },
];
export const ROOM_ABBRS = Object.fromEntries(ROOM_OPTIONS.map(r => [r.value, r.abbr]));
export const ROOM_LABELS = Object.fromEntries(ROOM_OPTIONS.map(r => [r.value, r.label]));

// Month-grid quadrants: the three classrooms each get their own fixed quadrant.
// ARC and Other sessions share the "Other / ARC" quadrant; Virtual sessions render
// as a thin bar at the bottom of the date cell instead of taking a room quadrant.
export const ROOM_QUADRANTS = [
  { value: 'small_classroom', label: 'Small Classroom', abbr: 'SC', color: '#0d9488', matches: ['small_classroom'] },
  { value: 'employment_classroom', label: 'Employment Classroom', abbr: 'EC', color: '#d97706', matches: ['employment_classroom'] },
  { value: 'large_classroom', label: 'Large Classroom', abbr: 'LC', color: '#2563eb', matches: ['large_classroom'] },
  { value: 'other', label: 'Other / ARC', abbr: 'O', color: '#64748b', matches: ['other', 'arc'] },
];

// Vertical room stack — one entry per room (incl. Echo Valley and Virtual),
// used by the month-grid cells and the detailed day-view columns.
export const ROOM_STACK = ROOM_OPTIONS.map(r => ({ ...r, matches: [r.value] }));

// Sources shown on the Central Registration calendar.
export const CALENDAR_SOURCES = [
  { key: 'pathways', label: 'Pathways Workshops', color: '#dc2626' },
  { key: 'community', label: 'Community Programs', color: '#16a34a' },
  { key: 'frn', label: 'FRN Programs', color: '#14b8a6' },
  { key: 'phac', label: 'PHAC Programs', color: '#0ea5e9' },
  { key: 'digilit', label: 'Digital Literacy', color: '#ca8a04' },
  { key: 'ell', label: 'ELL Classes', color: '#7c3aed' },
  { key: 'childminding', label: 'Childminding', color: '#ec4899' },
  { key: 'volunteer', label: 'Volunteer Events', color: '#65a30d' },
  { key: 'empoweru', label: 'EmpowerU', color: '#d97706' },
];

// Staff override code — lets a confirmed registration be created even when the program/area is full.
export const REGISTRATION_OVERRIDE_CODE = '5011';

// Native status options per area — mirror each entity's schema.
export const COMMUNITY_REG_STATUS_OPTIONS = [
  { value: 'registered', label: 'Registered', color: '#3b82f6' },
  { value: 'active', label: 'Active', color: '#22c55e' },
  { value: 'completed', label: 'Completed', color: '#8b5cf6' },
  { value: 'waitlisted', label: 'Waitlisted', color: '#a855f7' },
  { value: 'withdrawn', label: 'Withdrawn', color: '#64748b' },
];
export const EMPOWERU_REG_STATUS_OPTIONS = [
  { value: 'registered', label: 'Registered', color: '#3b82f6' },
  { value: 'waitlisted', label: 'Waitlisted', color: '#a855f7' },
  { value: 'enrolled', label: 'Enrolled', color: '#22c55e' },
  { value: 'completed', label: 'Completed', color: '#8b5cf6' },
  { value: 'withdrawn', label: 'Withdrawn', color: '#64748b' },
  { value: 'declined', label: 'Declined', color: '#ef4444' },
];
export const DIGILIT_STATUS_OPTIONS = [
  { value: 'registered', label: 'Registered', color: '#3b82f6' },
  { value: 'started', label: 'Started', color: '#22c55e' },
  { value: 'completed', label: 'Completed', color: '#8b5cf6' },
  { value: 'waitlisted', label: 'Waitlisted', color: '#a855f7' },
  { value: 'withdrawn', label: 'Withdrawn', color: '#64748b' },
];
export const ELL_ENROLLMENT_OPTIONS = [
  { value: 'prospective', label: 'Prospective', color: '#f59e0b' },
  { value: 'waitlisted', label: 'Waitlisted', color: '#a855f7' },
  { value: 'enrolled', label: 'Enrolled', color: '#3b82f6' },
  { value: 'active', label: 'Active', color: '#22c55e' },
  { value: 'completed', label: 'Completed', color: '#8b5cf6' },
  { value: 'withdrawn', label: 'Withdrawn', color: '#64748b' },
];
export const VOLUNTEER_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending', color: '#f59e0b' },
  { value: 'active', label: 'Active', color: '#22c55e' },
  { value: 'occasional', label: 'Occasional', color: '#3b82f6' },
  { value: 'waitlist', label: 'Waitlisted', color: '#a855f7' },
  { value: 'inactive', label: 'Inactive', color: '#64748b' },
  { value: 'suspended', label: 'Suspended', color: '#ef4444' },
];
export const VOLUNTEER_TYPE_OPTIONS = [
  { value: 'community', label: 'Community Volunteer' },
  { value: 'skilled', label: 'Skilled Volunteer' },
  { value: 'practicum', label: 'Practicum Student' },
  { value: 'corporate', label: 'Corporate Group' },
  { value: 'internal_placement', label: 'Internal Placement' },
];

export const PHAC_STATUS_OPTIONS = [
  { value: 'registered', label: 'Registered', color: '#3b82f6' },
  { value: 'waitlisted', label: 'Waitlisted', color: '#a855f7' },
  { value: 'withdrawn', label: 'Withdrawn', color: '#64748b' },
];
export const AREA_STATUS_OPTIONS = {
  community: COMMUNITY_REG_STATUS_OPTIONS,
  phac: PHAC_STATUS_OPTIONS,
  empoweru: EMPOWERU_REG_STATUS_OPTIONS,
  digilit: DIGILIT_STATUS_OPTIONS,
  ell: ELL_ENROLLMENT_OPTIONS,
  kids_gift_shop: REG_STATUS_OPTIONS,
  frn: REG_STATUS_OPTIONS,
  reception: REG_STATUS_OPTIONS,
};
export const AREA_STATUS_LABELS = Object.fromEntries(
  Object.entries(AREA_STATUS_OPTIONS).map(([area, opts]) => [area, Object.fromEntries(opts.map(o => [o.value, o.label]))])
);

// Entity that owns each area's registration record (for status updates).
export const AREA_ENTITIES = {
  community: 'CommunityRegistration',
  empoweru: 'EmpowerURegistration',
  digilit: 'DigiLitParticipant',
  ell: 'ELLLearner',
  phac: 'PHACParticipant',
  kids_gift_shop: 'ProgramRegistration',
  frn: 'ProgramRegistration',
  reception: 'ProgramRegistration',
};

// How waitlist rows are promoted / removed per area (status on the owning entity).
export const WAITLIST_ACTIONS = {
  community: { entity: 'CommunityRegistration', promote: 'registered', remove: 'withdrawn' },
  empoweru: { entity: 'EmpowerURegistration', promote: 'registered', remove: 'withdrawn', hasPosition: true },
  digilit: { entity: 'DigiLitParticipant', promote: 'registered', remove: 'withdrawn' },
  ell: { entity: 'ELLLearner', promote: 'prospective', remove: 'withdrawn' },
  phac: { entity: 'PHACParticipant', promote: 'registered', remove: 'withdrawn' },
  reception: { entity: 'ProgramRegistration', promote: 'approved', remove: 'declined', hasPosition: true },
  volunteer: { entity: 'Volunteer', promote: 'pending', remove: 'inactive' },
  kids_gift_shop: { entity: 'ProgramRegistration', promote: 'approved', remove: 'withdrawn' },
  frn: { entity: 'ProgramRegistration', promote: 'approved', remove: 'declined', hasPosition: true },
};

// Kids Gift Shop time slots — values mirror the ProgramRegistration.time_slot enum.
// Kids Gift Shop shopping slots — every 15 minutes from 10:30 AM to 2:45 PM.
// Each slot takes 25 registrations and closes once it is full.
const KIDS_GIFT_SHOP_SLOT_TIMES = [
  '10:30', '10:45', '11:00', '11:15', '11:30', '11:45',
  '12:00', '12:15', '12:30', '12:45',
  '13:00', '13:15', '13:30', '13:45',
  '14:00', '14:15', '14:30', '14:45',
];

const slotLabel = (value) => {
  const [hour, minute] = value.split(':').map(Number);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${String(minute).padStart(2, '0')} ${suffix}`;
};

export const KIDS_GIFT_SHOP_TIME_SLOTS = KIDS_GIFT_SHOP_SLOT_TIMES.map(value => ({ value, label: slotLabel(value) }));

// A family who turns up without booking a shopping time. Stored in the same
// time_slot field so it reads as one list, and it holds no places.
export const KIDS_GIFT_SHOP_WALK_IN = 'walk_in';

export const KIDS_GIFT_SHOP_SLOT_CAPACITY = 25;

// Places held in a slot for invited families and staff registrations. The
// public link offers the slot's places minus this reserve; invitations and
// staff registration use the whole slot. Mirrors GIFT_SHOP_SLOT_RESERVES in
// base44/shared/giftShopInvites.ts.
export const KIDS_GIFT_SHOP_SLOT_RESERVES = {
  '13:00': 5,
  '13:15': 10,
  '13:30': 10,
  '13:45': 10,
  '14:00': 5,
  '14:15': 10,
  '14:30': 10,
};

export const KIDS_GIFT_SHOP_AGE_BANDS = [
  { value: '0-5', label: '0–5' },
  { value: '6-16', label: '6–16' },
];

export const KIDS_GIFT_SHOP_GENDERS = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
];

// Who each gift is for — the same list the pre-registration link offers.
export const KIDS_GIFT_SHOP_RECIPIENTS = [
  { value: 'mother', label: 'Mother' },
  { value: 'father', label: 'Father' },
  { value: 'grandmother', label: 'Grandmother' },
  { value: 'grandfather', label: 'Grandfather' },
  { value: 'aunt', label: 'Aunt' },
  { value: 'uncle', label: 'Uncle' },
  { value: 'caregiver', label: 'Caregiver' },
  { value: 'other', label: 'Other' },
];

export const today = () => new Date().toISOString().split('T')[0];