import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Public branding only — safe for visitors who are not signed in. Never returns
// owner_email, tier_configs or tier_portal_access.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const list = await base44.asServiceRole.entities.OrgSettings.list();
    const s = (Array.isArray(list) ? list : list?.items)?.[0] || {};
    return Response.json({
      branding: {
        org_name: s.org_name || 'Candora',
        logo_url: s.logo_url || '',
        logo_long_form_url: s.logo_long_form_url || '',
        alternate_logo_urls: s.alternate_logo_urls || [],
        brand_logo_selection: s.brand_logo_selection || {},
        logos: s.logos || [],
        primary_color: s.primary_color || '#f5c116',
        secondary_color: s.secondary_color || '#0f1f6b',
        accent_color: s.accent_color || '#2b2de8',
        welcome_message: s.welcome_message || 'Welcome to the Candora Staff Portal',
      },
    });
  } catch (error) {
    console.log('getPublicOrgBranding failed:', error?.message || error);
    return Response.json({ error: 'Branding could not be loaded.' }, { status: 500 });
  }
}