import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { recalcDonorSummaries, chunkList } from '../../shared/donorSummary.ts';
import { isDonorAdmin, hasModuleAccess, DONOR_MODULE, logSyncIssue } from '../../shared/donorAccess.ts';

// Imports a CanadaHelps donation report (the CSV download from the CanadaHelps
// dashboard). Every gift carries its CanadaHelps transaction number, which is
// stored as the gift's payment reference, so re-uploading the same report — or
// a later one that overlaps it — only adds gifts that are genuinely new.
// A supporter who is not in the donor database yet gets a new profile flagged
// for review; existing profiles are never overwritten. After the new gifts are
// saved, each affected donor's all-time total and first/last gift dates are
// recalculated from their full gift history.

const norm = (s: any) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const round2 = (n: any) => Math.round((Number(n) || 0) * 100) / 100;
const chunk = (arr: any[], size: number) => {
  const out: any[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

function parseCsv(t: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') {
        if (t[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

export default async function (req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isDonorAdmin(user) && !(await hasModuleAccess(base44.asServiceRole, user, DONOR_MODULE))) {
      return Response.json({ error: 'You do not have permission to import donor gifts.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const fileUri = String(body.file_uri || '').trim();
    if (!fileUri) return Response.json({ error: 'Upload a CanadaHelps report first.' }, { status: 400 });

    const svc = base44.asServiceRole;

    // ---- read the uploaded report ----
    const signed = await svc.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri, expires_in: 600 });
    const signedUrl = signed?.signed_url;
    if (!signedUrl) return Response.json({ error: 'The report could not be opened.' }, { status: 400 });
    const resp = await fetch(signedUrl, { signal: AbortSignal.timeout(60000) });
    if (!resp.ok) return Response.json({ error: 'The report could not be downloaded.' }, { status: 400 });
    const buffer = await resp.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const utf16le = bytes.length > 1 && ((bytes[0] === 0xFF && bytes[1] === 0xFE) || (bytes[0] !== 0 && bytes[1] === 0));
    const utf16be = bytes.length > 1 && ((bytes[0] === 0xFE && bytes[1] === 0xFF) || (bytes[0] === 0 && bytes[1] !== 0));
    const decoded = utf16le
      ? new TextDecoder('utf-16le').decode(buffer)
      : utf16be
        ? new TextDecoder('utf-16be').decode(buffer)
        : new TextDecoder('utf-8').decode(buffer);
    const text = decoded.replace(/^\uFEFF/, '').replace(/\u0000/g, '');

    const rows = parseCsv(text);
    const headerIndex = rows.findIndex((r) => {
      const keys = new Set(r.map((h) => norm(h)));
      return keys.has('transactionnumber') && keys.has('amount') && keys.has('donationdate');
    });
    if (headerIndex === -1) {
      return Response.json({
        error: "That file doesn't look like a CanadaHelps donation report. Download the donation report CSV from CanadaHelps and try again.",
      }, { status: 400 });
    }

    const header = rows[headerIndex].map((h) => norm(h));
    const colIndex = new Map<string, number>();
    header.forEach((h, i) => { if (h && !colIndex.has(h)) colIndex.set(h, i); });
    const cell = (row: string[], ...names: string[]) => {
      for (const name of names) {
        const i = colIndex.get(norm(name));
        if (i !== undefined) {
          const v = String(row[i] ?? '').trim();
          if (v) return v;
        }
      }
      return '';
    };
    const clean = (v: any) => {
      const s = String(v || '').trim();
      return (s.toUpperCase() === 'NULL' || s.toUpperCase() === 'ANON') ? '' : s;
    };
    const normalizeDate = (v: any) => {
      const s = String(v || '').trim();
      if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
      const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
      if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
      const d = new Date(s);
      return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
    };

    // ---- existing gift references (dedupe) and donors (matching) ----
    const existingRefs = new Set<string>();
    let cursor: string | undefined;
    for (let i = 0; i < 60; i++) {
      const page = await svc.entities.Donation.filter({}, { limit: 500, sort: '-created_date', ...(cursor ? { cursor } : {}) });
      const items = Array.isArray(page) ? page : (page.items || []);
      for (const g of items) {
        const ref = String(g.payment_reference || '').trim().toUpperCase();
        if (ref) existingRefs.add(ref);
      }
      cursor = page.next_cursor;
      if (!cursor || !page.has_more) break;
    }

    const loadDonors = async () => {
      const all: any[] = [];
      let c: string | undefined;
      for (let i = 0; i < 20; i++) {
        const page = await svc.entities.Donor.filter({}, { limit: 500, sort: '-created_date', ...(c ? { cursor: c } : {}) });
        const items = Array.isArray(page) ? page : (page.items || []);
        all.push(...items);
        c = page.next_cursor;
        if (!c || !page.has_more) break;
      }
      return all;
    };

    const donors = await loadDonors();
    const byEmail = new Map<string, any>();
    const byName = new Map<string, any>();
    const byOrg = new Map<string, any>();
    let anonDonor: any = null;
    for (const d of donors) {
      const email = String(d.email || '').trim().toLowerCase();
      if (email && email !== 'anon' && !byEmail.has(email)) byEmail.set(email, d);
      const nm = norm(d.first_name) + norm(d.last_name);
      if (nm && !byName.has(nm)) byName.set(nm, d);
      const org = norm(d.organization);
      if (org && !byOrg.has(org)) byOrg.set(org, d);
      if (!anonDonor && email === 'anon') anonDonor = d;
    }
    if (!anonDonor) {
      anonDonor = donors.find((d) => String(d.first_name || '').toLowerCase() === 'anonymous'
        || String(d.last_name || '').toLowerCase() === 'anonymous') || null;
    }

    // ---- read the report rows into donor groups ----
    const METHOD_MAP: Record<string, string> = {
      'credit card': 'credit_card',
      'paypal': 'online',
      'applepay': 'online',
      'googlepay': 'online',
      'cheque': 'cheque',
      'check': 'cheque',
      'cause funds disbursement': 'other',
    };

    const groups = new Map<string, any>();
    const seenRefs = new Set<string>();
    let duplicatesSkipped = 0;
    let voidedSkipped = 0;
    let invalidSkipped = 0;

    for (let ri = headerIndex + 1; ri < rows.length; ri++) {
      const r = rows[ri];
      if (!r || r.length < 3) continue;
      const txn = cell(r, 'TRANSACTION NUMBER').toUpperCase();
      const amount = Number(String(cell(r, 'AMOUNT')).replace(/[^0-9.\-]/g, ''));
      const date = normalizeDate(cell(r, 'DONATION DATE'));
      const voided = cell(r, 'VOIDED RECEIPT').toUpperCase();
      if (voided === 'TRUE' || voided === 'YES') { voidedSkipped++; continue; }
      if (!amount || amount <= 0 || !date) { invalidSkipped++; continue; }
      if (txn && (existingRefs.has(txn) || seenRefs.has(txn))) { duplicatesSkipped++; continue; }

      const rawFirst = cell(r, 'DONOR FIRST NAME');
      const rawLast = cell(r, 'DONOR LAST NAME');
      const isAnon = rawFirst.toUpperCase() === 'ANON' || rawLast.toUpperCase() === 'ANON';
      const fn = clean(rawFirst);
      const ln = clean(rawLast);
      const co = clean(cell(r, 'DONOR COMPANY NAME'));
      const email = clean(cell(r, 'DONOR EMAIL ADDRESS')).toLowerCase();
      const phone = clean(cell(r, 'DONOR PHONE NUMBER')).replace(/[^0-9+]/g, '');
      const nameKey = norm(fn + ln);
      const key = isAnon ? 'anon' : nameKey ? 'n:' + nameKey : co ? 'o:' + norm(co) : email ? 'e:' + email : 'row:' + ri;

      let g = groups.get(key);
      if (!g) {
        g = { key, isAnon, fn, ln, co, emails: [] as string[], phones: [] as string[], address: '', city: '', province: '', postal: '', rows: [], match: null };
        groups.set(key, g);
      }
      if (email && !g.emails.includes(email)) g.emails.push(email);
      if (phone && !g.phones.includes(phone)) g.phones.push(phone);
      if (!g.address) g.address = clean(cell(r, 'DONOR ADDRESS 1'));
      if (!g.city) g.city = clean(cell(r, 'DONOR CITY'));
      if (!g.province) g.province = clean(cell(r, 'DONOR PROVINCE/STATE'));
      if (!g.postal) g.postal = clean(cell(r, 'DONOR POSTAL/ZIP CODE'));

      g.rows.push({
        txn, amount: round2(amount), date,
        receipt: cell(r, 'RECEIPT #'),
        src: cell(r, 'DONATION SOURCE'),
        fund: cell(r, 'FUND DESIGNATION'),
        page: cell(r, 'PAGE TITLE/EVENT TITLE'),
        msg: cell(r, 'MESSAGE TO CHARITY'),
        method: cell(r, 'PAYMENT METHOD'),
        monthly: cell(r, 'MONTHLY GIFT ID'),
        email,
      });
      if (txn) seenRefs.add(txn);
    }

    if (!groups.size) {
      let message = 'No donation rows were found in that report.';
      if (invalidSkipped > 0) {
        message = `${invalidSkipped} row${invalidSkipped === 1 ? '' : 's'} could not be read because the amount or donation date was missing or invalid.`;
      } else if (duplicatesSkipped > 0) {
        message = 'Every gift in that report is already in the gift history.';
      } else if (voidedSkipped > 0) {
        message = 'Every gift in that report was voided.';
      }
      return Response.json({
        gifts_added: 0,
        duplicates_skipped: duplicatesSkipped,
        voided_skipped: voidedSkipped,
        invalid_skipped: invalidSkipped,
        new_donors: 0,
        existing_donors: 0,
        total_amount: 0,
        date_from: '',
        date_to: '',
        new_donor_names: [],
        message,
      });
    }

    // ---- match each group to an existing donor (never editing their profile) ----
    const newGroups: any[] = [];
    for (const g of groups.values()) {
      let match: any = null;
      if (g.isAnon) match = anonDonor;
      if (!match) {
        for (const e of g.emails) {
          const d = byEmail.get(e);
          if (d) { match = d; break; }
        }
      }
      if (!match) {
        const d = byName.get(norm(g.fn + g.ln));
        if (d) match = d;
      }
      if (!match && g.co) {
        const d = byOrg.get(norm(g.co));
        if (d) match = d;
      }
      g.match = match || null;
      if (!g.match) newGroups.push(g);
    }

    // ---- open profiles only for supporters who are not on file yet ----
    const today = new Date().toISOString().slice(0, 10);
    let createdDonors = 0;
    if (newGroups.length) {
      const payloads = newGroups.map((g) => {
        const otherEmails = g.emails.slice(1);
        let note = g.isAnon
          ? 'Gifts made anonymously through CanadaHelps.'
          : `Added automatically from the CanadaHelps donation report import on ${today}.`;
        if (otherEmails.length) note += ` Other email(s) in the import: ${otherEmails.join(', ')}`;
        return {
          first_name: g.isAnon ? 'Anonymous' : (g.fn || ''),
          last_name: g.isAnon ? '' : (g.ln || ''),
          organization: g.isAnon ? '' : (g.co || ''),
          email: g.isAnon ? 'Anon' : (g.emails[0] || ''),
          phone: g.isAnon ? '' : (g.phones[0] || ''),
          address: g.address || '',
          city: g.city || '',
          province: g.province || '',
          postal_code: g.postal || '',
          giving_level: 'new',
          needs_review: !g.isAnon,
          review_note: g.isAnon
            ? ''
            : 'Added from a CanadaHelps donation report import — not previously in the donor database. Review whether to include in future campaigns.',
          notes: note,
          do_not_contact: !g.isAnon && g.emails.some((e: string) => e.includes('canadahelps.org')),
        };
      });
      for (const part of chunk(payloads, 100)) {
        const res = await svc.entities.Donor.bulkCreate(part);
        const arr = Array.isArray(res) ? res : (res?.items || []);
        createdDonors += arr.length || part.length;
      }

      const fresh = await loadDonors();
      const freshByEmail = new Map<string, any>();
      fresh.forEach((d) => {
        const e = String(d.email || '').trim().toLowerCase();
        if (e && !freshByEmail.has(e)) freshByEmail.set(e, d);
      });
      for (const g of newGroups) {
        const targetEmail = g.isAnon ? 'anon' : (g.emails[0] || '');
        let d = targetEmail ? freshByEmail.get(targetEmail.toLowerCase()) : null;
        if (!d) {
          const nmKey = norm(g.fn + g.ln);
          d = fresh.find((x) => nmKey && (norm(x.first_name) + norm(x.last_name)) === nmKey && norm(x.organization) === norm(g.co))
            || fresh.find((x) => g.co && norm(x.organization) === norm(g.co));
        }
        if (d) g.match = d;
      }
    }

    // ---- build the new gift records ----
    const donationsToCreate: any[] = [];
    const affectedDonorIds = new Set<string>();
    let totalAmount = 0;
    let dateFrom = '';
    let dateTo = '';

    for (const g of groups.values()) {
      if (!g.match) continue;
      const donorId = g.match.id;
      for (const row of g.rows) {
        const parts = ['CanadaHelps import'];
        if (row.src) parts.push(row.src);
        if (row.fund) parts.push('Fund: ' + row.fund);
        if (row.page) parts.push(row.page);
        if (row.msg) parts.push('Message: ' + row.msg);
        let notes = parts.join(' · ');
        if (notes.length > 450) notes = notes.slice(0, 447) + '…';
        const donorName = g.isAnon ? 'Anonymous' : ([g.fn, g.ln].filter(Boolean).join(' ') || g.co || '');
        const monthly = !!row.monthly || /monthly|scheduled/i.test(row.src || '');
        donationsToCreate.push({
          donor_id: donorId,
          donor_name: donorName,
          amount: row.amount,
          donation_date: row.date,
          donation_type: monthly ? 'recurring_monthly' : 'one_time',
          status: 'received',
          payment_method: METHOD_MAP[String(row.method || '').toLowerCase()] || 'other',
          source: 'canadahelps',
          payment_reference: row.txn || '',
          donor_email: g.isAnon ? '' : row.email,
          is_anonymous: g.isAnon,
          receipt_issued: !!row.receipt,
          receipt_number: row.receipt || '',
          gift_message: row.msg || '',
          notes,
          recorded_by_name: 'CanadaHelps import',
        });
        affectedDonorIds.add(donorId);
        totalAmount += row.amount;
        if (!dateFrom || row.date < dateFrom) dateFrom = row.date;
        if (!dateTo || row.date > dateTo) dateTo = row.date;
      }
    }

    for (const part of chunk(donationsToCreate, 100)) {
      await svc.entities.Donation.bulkCreate(part);
    }

    // ---- recalculate recorded giving summaries for every donor whose history changed ----
    const ids = Array.from(affectedDonorIds);
    for (const idPart of chunkList(ids, 100)) {
      try {
        await recalcDonorSummaries(svc.entities, idPart);
      } catch (recalcError) {
        console.log('importCanadaHelpsDonations: summary recalculation failed', recalcError?.message || recalcError);
        for (const id of idPart) {
          await logSyncIssue(svc, {
            donor_id: id,
            issue_type: 'recalc_failed',
            details: `CanadaHelps import summary update failed: ${String(recalcError?.message || recalcError).slice(0, 200)}`,
          });
        }
      }
    }

    const matchedExisting = new Set<string>();
    for (const g of groups.values()) {
      if (g.match && !newGroups.includes(g)) matchedExisting.add(g.match.id);
    }

    return Response.json({
      gifts_added: donationsToCreate.length,
      duplicates_skipped: duplicatesSkipped,
      voided_skipped: voidedSkipped,
      invalid_skipped: invalidSkipped,
      new_donors: createdDonors,
      existing_donors: matchedExisting.size,
      total_amount: round2(totalAmount),
      date_from: dateFrom,
      date_to: dateTo,
      new_donor_names: newGroups.map((g) => g.isAnon ? 'Anonymous' : ([g.fn, g.ln].filter(Boolean).join(' ') || g.co || 'Unnamed')),
      message: '',
    });
  } catch (error) {
    console.log('importCanadaHelpsDonations failed:', error?.message || error);
    return Response.json({ error: 'The report could not be imported. Try again.' }, { status: 500 });
  }
}