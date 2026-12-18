import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { MARKETING_MODULE, isDonorAdmin, hasModuleAccess } from '../../shared/donorAccess.ts';

const LOGO_SETTING_FIELDS = ['brand_logo_selection', 'logo_url', 'logo_long_form_url', 'alternate_logo_urls'];
const LOGO_ASSET_FIELDS = ['name', 'asset_type', 'category', 'file_url', 'file_type', 'file_size', 'is_active'];

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function pageItems(res: any): any[] {
  return Array.isArray(res) ? res : (res?.items || []);
}

function pick(source: any, fields: string[]) {
  const out: any = {};
  for (const key of fields) {
    if (source && Object.prototype.hasOwnProperty.call(source, key)) out[key] = source[key];
  }
  return out;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    const svc = base44.asServiceRole;
    const canMarketing = isDonorAdmin(user) || (await hasModuleAccess(svc, user, MARKETING_MODULE));
    if (!canMarketing) {
      return Response.json({ error: 'You do not have Marketing access to manage branding.' }, { status: 403 });
    }

    if (action === 'updateLogos') {
      const payload = pick(body, LOGO_SETTING_FIELDS);
      if (!Object.keys(payload).length) return Response.json({ error: 'No logo fields provided.' }, { status: 400 });
      const settings = pageItems(await svc.entities.OrgSettings.list())[0];
      if (!settings) {
        const created = await svc.entities.OrgSettings.create({ org_name: 'Candora', ...payload });
        return Response.json({ success: true, settings: created });
      }
      const updated = await svc.entities.OrgSettings.update(settings.id, payload);
      return Response.json({ success: true, settings: updated });
    }

    if (action === 'createLogoAsset') {
      const payload = pick(body, LOGO_ASSET_FIELDS);
      if (!String(payload.name || '').trim()) return Response.json({ error: 'name is required' }, { status: 400 });
      if (!String(payload.file_url || '').trim()) return Response.json({ error: 'file_url is required' }, { status: 400 });
      const asset = await svc.entities.MarketingAsset.create(payload);
      return Response.json({ success: true, asset });
    }

    if (action === 'deleteLogoAsset') {
      if (!body?.id) return Response.json({ error: 'id is required' }, { status: 400 });
      const asset = await svc.entities.MarketingAsset.get(body.id).catch((e: any) => (e.status === 404 ? null : Promise.reject(e)));
      if (!asset) throw new HttpError(404, 'Logo asset not found');
      await svc.entities.MarketingAsset.delete(asset.id);
      return Response.json({ success: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.log('manageBranding failed:', error?.message || error);
    return Response.json({ error: error?.message || 'Could not update branding.' }, { status: 500 });
  }
}