import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Board portal access:
//  - generateLink    (admin)     creates the copyable first-time login link
//  - checkToken      (public)    validates a link and returns the member it belongs to
//  - completeSetup   (signed in) marks the account board-only once the member signs in

const ADMIN_ROLES = ['super_admin', 'executive_director', 'admin'];
const TOKEN_DAYS = 14;
// Invitations always open the published site, never the builder preview.
const BOARD_PORTAL_ORIGIN = 'https://candora360.ca';

function makeToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function first(record) {
  if (!record) return null;
  if (Array.isArray(record)) return record[0] || null;
  return record.items?.[0] || null;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const action = body.action;

    if (action === 'generateLink') {
      const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      // Any staff account may create the link (in the published app too). A board
      // member account may not, since the link admits someone to the portal —
      // except the site owner, who always can.
      if (user.board_only || user.role === 'board') {
        const settings = first(await base44.asServiceRole.entities.OrgSettings.list());
        const ownerEmail = String(settings?.owner_email || '').trim().toLowerCase();
        const userEmail = String(user.email || '').trim().toLowerCase();
        if (!ownerEmail || userEmail !== ownerEmail) {
          return Response.json({ error: 'A board member account cannot create login links. Sign in with a staff account.' }, { status: 403 });
        }
      }
      if (!body.member_id) return Response.json({ error: 'member_id is required' }, { status: 400 });

      const member = await base44.asServiceRole.entities.BoardMember
        .get(body.member_id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!member) return Response.json({ error: 'Board member not found' }, { status: 404 });
      if (!member.email) return Response.json({ error: 'Add an email address to this board member first.' }, { status: 400 });

      const token = makeToken();
      const expires = new Date(Date.now() + TOKEN_DAYS * 86400000).toISOString();
      await base44.asServiceRole.entities.BoardMember.update(member.id, {
        portal_token: token,
        portal_token_expires: expires,
        portal_invited_at: new Date().toISOString(),
      });

      return Response.json({
        success: true,
        url: `${BOARD_PORTAL_ORIGIN}/board-login?token=${token}`,
        expires_at: expires,
        member_name: member.full_name,
        member_email: member.email,
        activated: !!member.portal_activated_at,
      });
    }

    if (action === 'checkToken') {
      const token = String(body.token || '').trim();
      if (!token) return Response.json({ valid: false, reason: 'missing' });

      const member = first(await base44.asServiceRole.entities.BoardMember.filter({ portal_token: token }));
      if (!member) return Response.json({ valid: false, reason: 'missing' });
      if (member.portal_token_expires && new Date(member.portal_token_expires).getTime() < Date.now()) {
        return Response.json({ valid: false, reason: 'expired' });
      }

      // This lookup is available only to the holder of the member's valid,
      // unexpired invitation. An existing verified account needs sign-in, not OTP.
      const account = first(await base44.asServiceRole.entities.User.filter({
        email: String(member.email).trim().toLowerCase(),
      }));
      return Response.json({
        valid: true,
        email: member.email,
        full_name: member.full_name,
        activated: !!member.portal_activated_at,
        account_exists: !!account,
        email_verified: !!account?.is_verified,
      });
    }

    if (action === 'completeSetup') {
      const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

      const userEmail = String(user.email || '').trim().toLowerCase();
      const token = String(body.token || '').trim();

      let member = token ? first(await base44.asServiceRole.entities.BoardMember.filter({ portal_token: token })) : null;
      if (!member) {
        const byEmail = await base44.asServiceRole.entities.BoardMember.filter({ email: user.email });
        member = first(byEmail) || first(await base44.asServiceRole.entities.BoardMember.filter({ email: userEmail }));
      }
      if (!member || String(member.email || '').trim().toLowerCase() !== userEmail) {
        return Response.json({ error: 'This email is not on the board member list.' }, { status: 403 });
      }

      // A staff administrator who also sits on the board keeps their staff access.
      if (!ADMIN_ROLES.includes(user.role)) {
        await base44.asServiceRole.entities.User.update(user.id, { board_only: true, staff_access: true });
      }
      await base44.asServiceRole.entities.BoardMember.update(member.id, {
        portal_activated_at: member.portal_activated_at || new Date().toISOString(),
        portal_token: '',
        portal_token_expires: '',
      });

      return Response.json({ success: true, member_name: member.full_name });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.log('boardPortalAccess failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}