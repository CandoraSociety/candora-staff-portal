import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { hasStaffResponsibilities, canManageBoard, isActiveBoardMember, syncUserAccessFlags } from '../../shared/donorAccess.ts';

// Board portal access:
//  - generateLink    (admin/ED)  creates the copyable first-time login link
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

function isAdmin(user) {
  return ADMIN_ROLES.includes(user?.role);
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const action = body.action;

    if (action === 'getCapabilities') {
      const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      const svc = base44.asServiceRole;
      const canManage = await canManageBoard(svc, user);
      return Response.json({
        can_manage_roster: canManage,
        can_manage_logins: canManage,
        is_admin: isAdmin(user),
      });
    }

    if (action === 'generateLink') {
      const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      const svc = base44.asServiceRole;
      if (!(await canManageBoard(svc, user))) {
        return Response.json({ error: 'You do not have board administration access to create login links.' }, { status: 403 });
      }
      if (!body.member_id) return Response.json({ error: 'member_id is required' }, { status: 400 });

      const member = await svc.entities.BoardMember
        .get(body.member_id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!member) return Response.json({ error: 'Board member not found' }, { status: 404 });
      if (!member.email) return Response.json({ error: 'Add an email address to this board member first.' }, { status: 400 });

      const token = makeToken();
      const expires = new Date(Date.now() + TOKEN_DAYS * 86400000).toISOString();
      const invitedAt = new Date().toISOString();

      const existing = await svc.entities.BoardPortalInvite.filter({ member_id: member.id });
      const invite = first(existing);
      if (invite) {
        await svc.entities.BoardPortalInvite.update(invite.id, {
          token,
          expires_at: expires,
          invited_at: invitedAt,
          used_at: '',
        });
      } else {
        await svc.entities.BoardPortalInvite.create({
          member_id: member.id,
          token,
          expires_at: expires,
          invited_at: invitedAt,
        });
      }

      return Response.json({
        success: true,
        url: `${BOARD_PORTAL_ORIGIN}/board-login?token=${token}`,
        expires_at: expires,
        member_name: member.full_name,
        member_email: member.email,
        activated: !!member.portal_activated_at,
      });
    }

    if (action === 'generateFillableLink') {
      const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

      const svc = base44.asServiceRole;
      if (!(await canManageBoard(svc, user)) && !(await isActiveBoardMember(svc, user))) {
        return Response.json({ error: 'Only board portal users can create a fillable minutes link.' }, { status: 403 });
      }
      if (!body.meeting_id) return Response.json({ error: 'meeting_id is required' }, { status: 400 });

      const meeting = await svc.entities.Meeting
        .get(body.meeting_id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!meeting) return Response.json({ error: 'Meeting not found' }, { status: 404 });

      const existing = first(await svc.entities.FillableMinutesShare.filter({ meeting_id: meeting.id }));
      const token = existing?.token || makeToken();
      const expiresAt = new Date(Date.now() + 90 * 86400000).toISOString();
      if (existing) {
        await svc.entities.FillableMinutesShare.update(existing.id, {
          token,
          expires_at: expiresAt,
          revoked_at: '',
        });
      } else {
        await svc.entities.FillableMinutesShare.create({
          meeting_id: meeting.id,
          token,
          expires_at: expiresAt,
          revoked_at: '',
        });
      }
      return Response.json({ success: true, token, expires_at: expiresAt });
    }

    if (action === 'revokeFillableLink') {
      const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      const svc = base44.asServiceRole;
      if (!(await canManageBoard(svc, user)) && !(await isActiveBoardMember(svc, user))) {
        return Response.json({ error: 'Only board portal users can revoke a fillable minutes link.' }, { status: 403 });
      }
      if (!body.meeting_id) return Response.json({ error: 'meeting_id is required' }, { status: 400 });
      const existing = first(await svc.entities.FillableMinutesShare.filter({ meeting_id: body.meeting_id }));
      if (existing) {
        await svc.entities.FillableMinutesShare.update(existing.id, {
          revoked_at: new Date().toISOString(),
          token: '',
        });
      }
      return Response.json({ success: true });
    }

    if (action === 'checkToken') {
      const token = String(body.token || '').trim();
      if (!token) return Response.json({ valid: false, reason: 'missing' });

      const svc = base44.asServiceRole;
      const invite = first(await svc.entities.BoardPortalInvite.filter({ token }));
      if (!invite || !invite.token) return Response.json({ valid: false, reason: 'missing' });
      if (invite.expires_at && new Date(invite.expires_at).getTime() < Date.now()) {
        return Response.json({ valid: false, reason: 'expired' });
      }

      const member = await svc.entities.BoardMember
        .get(invite.member_id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!member) return Response.json({ valid: false, reason: 'missing' });

      // This lookup is available only to the holder of the member's valid,
      // unexpired invitation. An existing verified account needs sign-in, not OTP.
      const account = first(await svc.entities.User.filter({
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

      const svc = base44.asServiceRole;
      const userEmail = String(user.email || '').trim().toLowerCase();
      const token = String(body.token || '').trim();

      let member = null;
      let invite = null;
      if (token) {
        invite = first(await svc.entities.BoardPortalInvite.filter({ token }));
        if (!invite || !invite.token) {
          return Response.json({ error: 'This invitation link is no longer valid. Ask your board contact for a new one.' }, { status: 403 });
        }
        if (invite.expires_at && new Date(invite.expires_at).getTime() < Date.now()) {
          return Response.json({ error: 'This invitation link has expired. Ask your board contact for a new one.' }, { status: 403 });
        }
        member = await svc.entities.BoardMember
          .get(invite.member_id)
          .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      } else {
        member = first(await svc.entities.BoardMember.filter({ email: user.email }))
          || first(await svc.entities.BoardMember.filter({ email: userEmail }));
      }

      if (!member || String(member.email || '').trim().toLowerCase() !== userEmail) {
        return Response.json({ error: 'This email is not on the board member list.' }, { status: 403 });
      }

      // Only an exclusive board account becomes board_only. A staff member who
      // also serves on the board keeps their staff access and staff routing.
      if (!isAdmin(user)) {
        const hasStaff = await hasStaffResponsibilities(svc, user);
        await svc.entities.User.update(user.id, hasStaff
          ? { board_only: false, staff_access: true }
          : { board_only: true, staff_access: false });
      }
      await svc.entities.BoardMember.update(member.id, {
        portal_activated_at: member.portal_activated_at || new Date().toISOString(),
      });
      await syncUserAccessFlags(svc, user.email).catch(() => {});
      if (invite?.id) {
        await svc.entities.BoardPortalInvite.update(invite.id, {
          token: '',
          used_at: new Date().toISOString(),
        });
      }

      return Response.json({ success: true, member_name: member.full_name });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.log('boardPortalAccess failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}