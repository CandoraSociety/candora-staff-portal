import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function DonorPreferences() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [preferences, setPreferences] = useState({});
  const [doNotContact, setDoNotContact] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    base44.functions.invoke('donorPreferencesPublic', { action: 'get', token })
      .then((res) => {
        if (cancelled) return;
        const payload = res?.data || {};
        if (payload.error) throw new Error(payload.error);
        setData(payload);
        setPreferences(payload.preferences || {});
        setDoNotContact(!!payload.donor?.do_not_contact);
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.response?.data?.error || err?.message || 'This preference link could not be loaded.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  const toggle = (key) => {
    setPreferences((prev) => ({ ...prev, [key]: !prev[key] }));
    setSaved(false);
  };

  const save = async () => {
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const res = await base44.functions.invoke('donorPreferencesPublic', {
        action: 'update',
        token,
        preferences,
        do_not_contact: doNotContact,
      });
      const payload = res?.data || {};
      if (payload.error) throw new Error(payload.error);
      setData(payload);
      setPreferences(payload.preferences || preferences);
      setDoNotContact(!!payload.donor?.do_not_contact);
      setSaved(true);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Your preferences could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center gap-3">
          <img src="https://media.base44.com/images/public/6a249282cb496579542673b7/c7fbd36e2_logo.png" alt="Candora Society" className="h-12 w-auto" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Communication preferences</h1>
            <p className="text-sm text-slate-600">Manage how Candora Society stays in touch with you.</p>
          </div>
        </div>

        {loading ? (
          <Card><CardContent className="py-14 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-500" /></CardContent></Card>
        ) : !data ? (
          <Card>
            <CardContent className="py-10 text-center space-y-2">
              <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" />
              <p className="text-sm text-slate-700">{error || 'This preference link is not valid or has expired.'}</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Hello, {data.donor?.name || 'Supporter'}</CardTitle>
              <p className="text-sm text-slate-600">We will use the contact details we have on file for you: {data.donor?.email || 'no email'}{data.donor?.phone ? ` · ${data.donor.phone}` : ''}.</p>
            </CardHeader>
            <CardContent className="space-y-5">
              <label className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm">
                <Checkbox checked={doNotContact} onCheckedChange={(v) => { setDoNotContact(!!v); setSaved(false); }} />
                <span>
                  <span className="font-medium text-rose-900">Do not contact me</span>
                  <span className="block text-xs text-rose-800">Choose this if you do not want Candora Society to contact you. General do-not-contact stops donor communications until you clear it here or contact us. Official tax receipts are still issued and retained.</span>
                </span>
              </label>

              <div className="space-y-2">
                <div className="text-sm font-semibold text-slate-900">What would you like to receive?</div>
                {(data.purposes || []).map((purpose) => (
                  <label key={purpose.key} className="flex items-start gap-3 rounded-lg border p-3 text-sm cursor-pointer hover:bg-slate-50">
                    <Checkbox
                      checked={!!preferences[purpose.key]}
                      onCheckedChange={() => toggle(purpose.key)}
                      disabled={doNotContact}
                    />
                    <span>{purpose.label}</span>
                  </label>
                ))}
              </div>

              <div className="rounded-md border bg-slate-50 p-3 text-xs text-slate-600">
                Official tax receipts are always issued and retained. Donation confirmations may be sent through permitted channels. Email fundraising may rely on the registered charity fundraising exemption unless you opt out; promotional email and fundraising or promotional texts require consent. General do-not-contact stops donor communications until cleared.
              </div>

              {error && <p className="text-sm text-rose-700">{error}</p>}
              {saved && (
                <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" /> Your communication preferences have been saved.
                </div>
              )}

              <div className="flex justify-end">
                <Button onClick={save} disabled={saving}>
                  {saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving…</> : 'Save preferences'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}