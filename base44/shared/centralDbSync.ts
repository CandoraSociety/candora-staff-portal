// Candora Central Database (RCClient) sync — shared helper.
//
// Each program portal (Pathways, EmpowerU, FRN, PHAC, Community, ELL, DigiLit)
// keeps a CONDENSED profile of its participants in the central RCClient
// database plus a program-participation indicator. This module owns the
// matching/dedup + upsert logic so every program sync behaves identically:
//
//   1. Find an existing central record by person identity (email, then
//      first + last name + date of birth). The same person across multiple
//      programs shares ONE central record with one participation entry per
//      program.
//   2. If found: upsert the participation entry for `program` (by program key)
//      and merge the funder category. Never overwrite the central record's
//      personal details or case-work fields.
//   3. If not found: create a condensed record with name, DOB, phone, email,
//      the participation entry, and (optionally) a funder category.
//
// Personal details are only ever written on first creation — the central
// record (or the first program that created it) owns them thereafter.

export interface PersonalInput {
  first_name: string;
  last_name: string;
  date_of_birth?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface ParticipationInput {
  program: string;            // e.g. "pathways", "empoweru"
  linkedId: string;           // source program participant record id
  indicator: string;         // computed participation-status text
  funderCategory?: string;   // optional funder tag (pathways | frn | phac_caregiver_capacity | other)
  personal: PersonalInput;
  // When a staff member has manually confirmed a match in the portal, this
  // holds the central RCClient record id to update — bypassing auto-match
  // and never creating a new record.
  linkedRcClientId?: string | null;
  // When set, an existing central record is only reported back — nothing on it
  // is changed. Used by a source that merely puts someone on a waiting list and
  // has no participation to record yet (an invitation, not a registration).
  createIfMissingOnly?: boolean;
  // Optional structured details stored alongside the indicator text (e.g.
  // Pathways start date, stream, status, outcome and end date). Rendered by
  // the RC client profile when present; the indicator stays as a fallback.
  details?: Record<string, any> | null;
  // How many dependants the household has, when the source counts them (a
  // family registering children). Stored as a count only — the children's own
  // names and ages stay in the program's own records.
  dependantsCount?: number;
}

function findByIdentity(rc: any, personal: PersonalInput): Promise<any> {
  if (personal.email) {
    return rc.filter({ email: personal.email }).then((list: any[]) =>
      list.find((c: any) => (c.email || '').toLowerCase() === (personal.email || '').toLowerCase())
    );
  }
  return Promise.resolve(null);
}

async function findLinked(rc: any, personal: PersonalInput): Promise<any> {
  let match = await findByIdentity(rc, personal);
  if (!match && personal.first_name && personal.last_name) {
    const byName = await rc.filter({ first_name: personal.first_name, last_name: personal.last_name });
    if (personal.date_of_birth) {
      match = byName.find((c: any) => c.date_of_birth === personal.date_of_birth);
    } else if (byName.length === 1) {
      match = byName[0];
    }
  }
  return match;
}

// Callers hand in either the request client or an already service-role client
// (a public form that resolved one), so resolve the privileged access in a way
// that works for both — an already service-role client has no `.asServiceRole`.
function serviceRole(base44: any) {
  return base44?.asServiceRole || base44;
}

export async function syncParticipantToCentralDb(base44: any, input: ParticipationInput) {
  const rc = serviceRole(base44).entities.RCClient;
  const { program, linkedId, indicator, funderCategory, personal } = input;
  const dependants = Number(input.dependantsCount) || 0;

  let linked: any = null;
  if (input.linkedRcClientId) {
    try { linked = await rc.get(input.linkedRcClientId); } catch { linked = null; }
  }
  if (!linked) linked = await findLinked(rc, personal);
  const updatedDate = new Date().toISOString();
  const entry = { program, linked_id: linkedId, indicator, updated_date: updatedDate, ...(input.details ? { details: input.details } : {}) };

  if (linked) {
    // Waiting lists and invitations leave an existing profile untouched.
    if (input.createIfMissingOnly) return { status: 'linked', rc_client_id: linked.id };
    const parts = Array.isArray(linked.program_participations) ? [...linked.program_participations] : [];
    const idx = parts.findIndex((p: any) => p.program === program);
    if (idx >= 0) {
      parts[idx] = { ...parts[idx], ...entry };
    } else {
      parts.push(entry);
    }
    const funders = funderCategory
      ? Array.from(new Set([...(linked.funder_categories || []), funderCategory]))
      : (linked.funder_categories || []);
    // A profile opened from a name-less invitation list stays blank until the
    // family itself supplies a name — fill those blanks in, never overwrite.
    const fillName: Record<string, string> = {};
    if (!String(linked.first_name || '').trim() && personal.first_name) fillName.first_name = personal.first_name;
    if (!String(linked.last_name || '').trim() && personal.last_name) fillName.last_name = personal.last_name;
    await rc.update(linked.id, {
      program_participations: parts,
      funder_categories: funders,
      ...fillName,
      // A count only, and never lowered by a later program that knows fewer.
      ...(dependants > 0 ? { dependants_count: Math.max(Number(linked.dependants_count) || 0, dependants) } : {}),
    });
    return { status: 'linked', rc_client_id: linked.id };
  }

  const created = await rc.create({
    first_name: personal.first_name || '',
    last_name: personal.last_name || '',
    date_of_birth: personal.date_of_birth || null,
    phone: personal.phone || null,
    email: personal.email || null,
    program_participations: [entry],
    funder_categories: funderCategory ? [funderCategory] : [],
    ...(dependants > 0 ? { dependants_count: dependants } : {}),
  });
  return { status: 'created', rc_client_id: created?.id };
}