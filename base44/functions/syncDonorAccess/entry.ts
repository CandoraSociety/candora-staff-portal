import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isDonorAdmin, syncAccessFlags } from '../../shared/donorAccess.ts';

// Re-syncs the User flags the donor and gift data-access rules check
// (donor_access, finance_access) from the portal permission architecture:
// individual AccessPermission overrides, tier portal access, the app owner and
// the admin role. Administrators only. Called automatically when permissions
// change and daily; also safe to run by hand.
export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isDonorAdmin(user)) {
      return Response.json({ error: 'Only an administrator can sync donor access.' }, { status: 403 });
    }

    const result = await syncAccessFlags(base44.asServiceRole);
    return Response.json(result);
  } catch (error) {
    console.log('syncDonorAccess failed:', error?.message || error);
    return Response.json({ error: 'Donor access could not be synced.' }, { status: 500 });
  }
}