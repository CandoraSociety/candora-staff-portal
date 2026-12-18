import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { verifyDonorSummaries } from '../../shared/donorSummary.ts';
import { isDonorAdmin, logSyncIssue, resolveSyncIssues } from '../../shared/donorAccess.ts';

// Periodic integrity check for stored donor summaries against the authoritative
// gift records. Administrators only (the scheduled workflow calls it as the app
// admin). Repairs mismatches, records an administrator-visible issue for any
// donor that could not be repaired, and resolves issues for donors that now
// verify correctly.
export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isDonorAdmin(user)) {
      return Response.json({ error: 'Only an administrator can verify donor summaries.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const fix = body?.fix !== false;
    const svc = base44.asServiceRole;

    const result = await verifyDonorSummaries(svc.entities, { fix });

    for (const f of result.failed) {
      await logSyncIssue(svc, {
        donor_id: f.donor_id,
        issue_type: 'summary_mismatch',
        details: `Automatic repair failed: ${f.error}`,
      });
    }

    let resolved = 0;
    if (result.verified.length) {
      resolved = await resolveSyncIssues(svc, result.verified, 'Automatic verification');
    }

    return Response.json({
      checked: result.checked,
      mismatched: result.mismatched,
      repaired: result.repaired,
      failed: result.failed.length,
      issues_resolved: resolved,
    });
  } catch (error) {
    console.log('verifyDonorSummaries failed:', error?.message || error);
    return Response.json({ error: 'Donor summaries could not be verified.' }, { status: 500 });
  }
}