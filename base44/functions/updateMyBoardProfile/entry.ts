import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const clean = (value: any, max = 200) => String(value ?? '').trim().slice(0, max);

function first(record: any) {
  if (!record) return null;
  if (Array.isArray(record)) return record[0] || null;
  return record.items?.[0] || null;
}

// Lets a signed-in board member update only their own approved personal details
// (phone, occupation, bio). Board position, status, email identity, terms,
// onboarding and invitation records are never accepted here.
export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const userEmail = String(user.email || '').trim().toLowerCase();
    const svc = base44.asServiceRole;

    const member = first(await svc.entities.BoardMember.filter({ email: user.email }))
      || first(await svc.entities.BoardMember.filter({ email: userEmail }));
    if (!member || String(member.email || '').trim().toLowerCase() !== userEmail) {
      return Response.json({ error: 'No board member record is linked to this account.' }, { status: 403 });
    }
    if (member.status === 'inactive') {
      return Response.json({ error: 'Inactive board member records cannot be edited here.' }, { status: 403 });
    }

    const patch = {
      phone: clean(body.phone, 60),
      occupation: clean(body.occupation, 120),
      bio: clean(body.bio, 2000),
    };

    const updated = await svc.entities.BoardMember.update(member.id, patch);
    return Response.json({
      success: true,
      member: {
        id: updated.id,
        phone: updated.phone || '',
        occupation: updated.occupation || '',
        bio: updated.bio || '',
      },
    });
  } catch (error) {
    console.log('updateMyBoardProfile failed:', error?.message || error);
    return Response.json({ error: 'Your board profile could not be saved.' }, { status: 500 });
  }
}