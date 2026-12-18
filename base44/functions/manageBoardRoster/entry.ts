import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isDonorAdmin, canManageBoard, isActiveBoardMember, syncUserAccessFlags } from '../../shared/donorAccess.ts';

const BOARD_FIELDS = [
  'full_name', 'email', 'role', 'is_voting', 'phone', 'occupation',
  'board_start_date', 'term_start', 'term_end', 'hire_date', 'bio', 'photo_url',
  'committee', 'status', 'appointed', 'appointed_date',
];
const BOARD_ROLES = ['Chair', 'Vice-Chair', 'Treasurer', 'Secretary', 'Director', 'ED', 'Observer'];
const MINUTES_MEMBER_FIELDS = ['full_name', 'email', 'role', 'is_voting', 'status'];

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function pick(source: any, fields: string[]) {
  const out: any = {};
  for (const key of fields) {
    if (source && Object.prototype.hasOwnProperty.call(source, key)) out[key] = source[key];
  }
  return out;
}

async function getMember(svc: any, id: string) {
  if (!id) throw new HttpError(400, 'id is required');
  const member = await svc.entities.BoardMember.get(id).catch((e: any) => (e.status === 404 ? null : Promise.reject(e)));
  if (!member) throw new HttpError(404, 'Board member not found');
  return member;
}

function validateMemberPayload(payload: any, requireNameAndEmail: boolean) {
  if (requireNameAndEmail) {
    if (!String(payload.full_name || '').trim()) throw new HttpError(400, 'full_name is required');
    if (!String(payload.email || '').trim()) throw new HttpError(400, 'email is required');
  }
  if (payload.role && !BOARD_ROLES.includes(payload.role)) throw new HttpError(400, 'Invalid board role');
  if (payload.status && !['active', 'inactive'].includes(payload.status)) throw new HttpError(400, 'Invalid member status');
  if (payload.email) payload.email = String(payload.email).trim().toLowerCase();
  if (payload.full_name) payload.full_name = String(payload.full_name).trim();
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    const svc = base44.asServiceRole;
    const canManage = await canManageBoard(svc, user);
    const activeBoardMember = await isActiveBoardMember(svc, user);

    if (action === 'create') {
      if (!canManage) return Response.json({ error: 'You do not have board administration access.' }, { status: 403 });
      const payload = pick(body, BOARD_FIELDS);
      validateMemberPayload(payload, true);
      const member = await svc.entities.BoardMember.create({ ...payload, status: payload.status || 'active' });
      await syncUserAccessFlags(svc, member.email).catch(() => {});
      return Response.json({ success: true, member });
    }

    if (action === 'update') {
      if (!canManage) return Response.json({ error: 'You do not have board administration access.' }, { status: 403 });
      const existing = await getMember(svc, body?.id);
      const payload = pick(body, BOARD_FIELDS);
      validateMemberPayload(payload, false);
      const member = await svc.entities.BoardMember.update(existing.id, payload);
      await syncUserAccessFlags(svc, [existing.email, member.email].filter(Boolean)).catch(() => {});
      return Response.json({ success: true, member });
    }

    if (action === 'delete') {
      if (!canManage) return Response.json({ error: 'You do not have board administration access.' }, { status: 403 });
      const existing = await getMember(svc, body?.id);
      await svc.entities.BoardMember.delete(existing.id);
      await syncUserAccessFlags(svc, existing.email).catch(() => {});
      return Response.json({ success: true });
    }

    if (action === 'setStatus') {
      if (!canManage) return Response.json({ error: 'You do not have board administration access.' }, { status: 403 });
      const existing = await getMember(svc, body?.id);
      const status = body?.status === 'inactive' ? 'inactive' : 'active';
      const member = await svc.entities.BoardMember.update(existing.id, { status });
      await syncUserAccessFlags(svc, member.email).catch(() => {});
      return Response.json({ success: true, member });
    }

    // Minutes/attendance needs to add a member to the permanent attendance
    // list without giving the minute-taker full roster administration.
    if (action === 'addMinutesMember') {
      if (!canManage && !activeBoardMember) {
        return Response.json({ error: 'Only board portal users can add an attendance member.' }, { status: 403 });
      }
      const payload = pick(body, MINUTES_MEMBER_FIELDS);
      if (!String(payload.full_name || '').trim()) return Response.json({ error: 'full_name is required' }, { status: 400 });
      validateMemberPayload(payload, false);
      payload.status = payload.status || 'active';
      const member = await svc.entities.BoardMember.create(payload);
      await syncUserAccessFlags(svc, member.email).catch(() => {});
      return Response.json({ success: true, member });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.log('manageBoardRoster failed:', error?.message || error);
    return Response.json({ error: error?.message || 'Could not update board roster.' }, { status: 500 });
  }
}