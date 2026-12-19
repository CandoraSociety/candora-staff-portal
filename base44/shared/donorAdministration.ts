import { loadAllPages } from './donorGroups.ts';
import { pageItems, chunkArray, clean, orgTodayString } from './donorHelpers.ts';
import { recalcDonorSummaries } from './donorSummary.ts';
import { generateRecommendationsForDonors } from './donorRecommendations.ts';

function displayName(donor: any) {
  return [donor?.first_name, donor?.last_name].filter(Boolean).join(' ') || donor?.organization || 'Donor';
}

function norm(value: any) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function digits(value: any) {
  return String(value || '').replace(/\D/g, '');
}

function pairKey(aId: string, bId: string) {
  return [aId, bId].sort().join('|');
}

function addEvidence(pairMap: Map<string, any>, a: any, b: any, evidence: any) {
  if (!a?.id || !b?.id || a.id === b.id) return;
  const key = pairKey(a.id, b.id);
  let pair = pairMap.get(key);
  if (!pair) {
    pair = { donor_a: a, donor_b: b, evidence: new Map() };
    pairMap.set(key, pair);
  }
  const evKey = `${evidence.type}:${evidence.value}`;
  if (!pair.evidence.has(evKey)) pair.evidence.set(evKey, evidence);
}

function indexGroups(items: any[], keyFn: (item: any) => string) {
  const map = new Map<string, any[]>();
  for (const item of items) {
    const key = keyFn(item);
    if (!key) continue;
    const list = map.get(key) || [];
    list.push(item);
    map.set(key, list);
  }
  return map;
}

function pairGroup(pairMap: Map<string, any>, group: any[], evidenceFn: (a: any, b: any) => any, limit = 30) {
  const rows = (group || []).slice(0, limit);
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const ev = evidenceFn(rows[i], rows[j]);
      if (ev) addEvidence(pairMap, rows[i], rows[j], ev);
    }
  }
}

export function buildDuplicatePairs(donors: any[]) {
  const pairMap = new Map<string, any>();
  const active = (donors || []).filter((d) => d && !d.archived && !d.merged_into_id);

  const byEmail = indexGroups(active, (d) => String(d.email || '').trim().toLowerCase());
  for (const [email, group] of byEmail.entries()) {
    if (group.length > 1) pairGroup(pairMap, group, () => ({ type: 'email', label: 'Same email address', value: email, weight: 60 }));
  }

  const byPhone = indexGroups(active, (d) => digits(d.phone).length >= 10 ? digits(d.phone).slice(-10) : '');
  for (const [phone, group] of byPhone.entries()) {
    if (group.length > 1) pairGroup(pairMap, group, () => ({ type: 'phone', label: 'Same telephone number', value: phone, weight: 55 }));
  }

  const byNamePostal = indexGroups(active, (d) => {
    const n = norm(`${d.first_name || ''} ${d.last_name || ''}`);
    const p = norm(d.postal_code);
    return n && p ? `${n}|${p}` : '';
  });
  for (const [key, group] of byNamePostal.entries()) {
    if (group.length > 1) {
      const [name, postal] = key.split('|');
      pairGroup(pairMap, group, () => ({ type: 'name_postal', label: 'Same name and postal code', value: `${name} · ${postal}`, weight: 50 }));
    }
  }

  const byAddressName = indexGroups(active, (d) => {
    const n = norm(d.last_name);
    const a = norm(`${d.address || ''} ${d.city || ''}`);
    return n && a ? `${n}|${a}` : '';
  });
  for (const [key, group] of byAddressName.entries()) {
    if (group.length > 1) {
      const [last, address] = key.split('|');
      pairGroup(pairMap, group, () => ({ type: 'address_name', label: 'Same address and last name', value: `${address} · ${last}`, weight: 35 }));
    }
  }

  const byOrgCity = indexGroups(active, (d) => {
    const o = norm(d.organization);
    const c = norm(d.city);
    return o && c ? `${o}|${c}` : '';
  });
  for (const [key, group] of byOrgCity.entries()) {
    if (group.length > 1) {
      const [org, city] = key.split('|');
      pairGroup(pairMap, group, () => ({ type: 'organization_city', label: 'Same organization and city', value: `${org} · ${city}`, weight: 30 }));
    }
  }

  const byLastName = indexGroups(active, (d) => norm(d.last_name));
  for (const [last, group] of byLastName.entries()) {
    if (group.length < 2 || group.length > 40) continue;
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i];
        const b = group[j];
        const fa = norm(a.first_name);
        const fb = norm(b.first_name);
        if (!fa || !fb) continue;
        if (fa === fb) {
          addEvidence(pairMap, a, b, { type: 'name_exact', label: 'Same name', value: `${fa} ${last}`, weight: 30 });
        } else if (fa[0] === fb[0] && (fa.startsWith(fb) || fb.startsWith(fa))) {
          addEvidence(pairMap, a, b, { type: 'name_similar', label: 'Similar name', value: `${a.first_name} / ${b.first_name} ${last}`, weight: 15 });
        }
      }
    }
  }

  const out: any[] = [];
  for (const pair of pairMap.values()) {
    const evidence = [...pair.evidence.values()].sort((a, b) => b.weight - a.weight);
    const score = evidence.reduce((sum, e) => sum + (Number(e.weight) || 0), 0);
    const hasStrong = evidence.some((e) => ['email', 'phone', 'name_postal'].includes(e.type) && e.weight >= 50)
      || (evidence.some((e) => e.type === 'name_exact') && evidence.some((e) => ['address_name', 'organization_city'].includes(e.type)));
    const strength = hasStrong || score >= 80 ? 'strong' : 'possible';
    const signature = evidence.map((e) => `${e.type}:${e.value}`).sort().join('|');
    out.push({
      donor_a_id: pair.donor_a.id,
      donor_a_name: displayName(pair.donor_a),
      donor_b_id: pair.donor_b.id,
      donor_b_name: displayName(pair.donor_b),
      strength,
      score,
      evidence,
      signature,
    });
  }
  return out.sort((a, b) => b.score - a.score || a.donor_a_name.localeCompare(b.donor_a_name));
}

export async function scanDuplicateDonors(svc: any, user: any) {
  const donors = await loadAllPages(svc, 'Donor', {}, '-created_date', 500);
  const candidates = buildDuplicatePairs(donors);
  const existing = await loadAllPages(svc, 'DonorDuplicateReview', {}, '-last_scanned_at', 500);
  const existingByKey = new Map(existing.map((r: any) => [pairKey(r.donor_a_id, r.donor_b_id), r]));
  const now = new Date().toISOString();
  let created = 0;
  let updated = 0;
  let dismissedKept = 0;

  for (const candidate of candidates) {
    const key = pairKey(candidate.donor_a_id, candidate.donor_b_id);
    const current = existingByKey.get(key);
    if (!current) {
      await svc.entities.DonorDuplicateReview.create({
        ...candidate,
        status: 'open',
        last_scanned_at: now,
      });
      created += 1;
      continue;
    }
    if (current.status === 'merged') continue;
    if (current.status === 'dismissed' && current.signature === candidate.signature) {
      await svc.entities.DonorDuplicateReview.update(current.id, {
        last_scanned_at: now,
        donor_a_name: candidate.donor_a_name,
        donor_b_name: candidate.donor_b_name,
        score: candidate.score,
        strength: candidate.strength,
        evidence: candidate.evidence,
      });
      dismissedKept += 1;
      continue;
    }
    const status = current.status === 'dismissed' && current.signature !== candidate.signature ? 'open' : current.status;
    await svc.entities.DonorDuplicateReview.update(current.id, {
      ...candidate,
      status,
      ...(status === 'open' && current.status === 'dismissed'
        ? { dismissed_at: '', dismissed_by_name: '', dismissal_reason: '' }
        : {}),
      last_scanned_at: now,
    });
    updated += 1;
  }

  const reviews = await loadAllPages(svc, 'DonorDuplicateReview', {}, '-last_scanned_at', 500);
  return {
    scanned: donors.length,
    candidates: candidates.length,
    created,
    updated,
    dismissed_kept: dismissedKept,
    open: reviews.filter((r: any) => r.status === 'open').length,
    dismissed: reviews.filter((r: any) => r.status === 'dismissed').length,
  };
}

export async function listDuplicateReviews(svc: any) {
  const reviews = await loadAllPages(svc, 'DonorDuplicateReview', {}, '-last_scanned_at', 500);
  const ids = Array.from(new Set(reviews.flatMap((r: any) => [r.donor_a_id, r.donor_b_id]).filter(Boolean)));
  const donors: any[] = [];
  for (const part of chunkArray(ids, 100)) {
    donors.push(...pageItems(await svc.entities.Donor.filter({ id: { $in: part } }, { limit: 500 })));
  }
  const donorMap = new Map(donors.map((d: any) => [d.id, d]));
  return reviews
    .map((r: any) => ({
      ...r,
      donor_a: donorMap.get(r.donor_a_id) || null,
      donor_b: donorMap.get(r.donor_b_id) || null,
    }))
    .sort((a: any, b: any) => {
      if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
      return (Number(b.score) || 0) - (Number(a.score) || 0);
    });
}

export async function dismissDuplicateReview(svc: any, user: any, reviewId: string, reason: string) {
  const review = await svc.entities.DonorDuplicateReview.get(reviewId).catch(() => null);
  if (!review) return { error: 'This duplicate review could not be found.', status: 404 };
  if (review.status === 'merged') return { error: 'This pair has already been merged.', status: 400 };
  const updated = await svc.entities.DonorDuplicateReview.update(review.id, {
    status: 'dismissed',
    dismissed_at: new Date().toISOString(),
    dismissed_by_name: user.full_name || user.email || '',
    dismissal_reason: clean(reason, 2000),
  });
  return { ok: true, review: updated };
}

function mergeDecision(decisions: any, field: string, survivor: any, merged: any) {
  const choice = decisions?.[field];
  if (choice === 'merged' && merged?.[field] !== undefined && merged?.[field] !== null && String(merged[field]).trim() !== '') return merged[field];
  if (choice === 'survivor') return survivor?.[field];
  const s = survivor?.[field];
  return (s !== undefined && s !== null && String(s).trim() !== '') ? s : merged?.[field];
}

function historicalFieldsFrom(donor: any) {
  return {
    imported_total: donor?.imported_total,
    imported_first_date: donor?.imported_first_date || '',
    imported_last_date: donor?.imported_last_date || '',
    imported_source: donor?.imported_source || '',
    imported_at: donor?.imported_at || '',
    historical_total: donor?.historical_total || 0,
    historical_first_date: donor?.historical_first_date || '',
    historical_last_date: donor?.historical_last_date || '',
    historical_estimated_total: donor?.historical_estimated_total || 0,
    confirmed_historical_total: donor?.confirmed_historical_total || 0,
    historical_overlap: donor?.historical_overlap || 'unknown',
    historical_status: donor?.historical_status || 'none',
    historical_note: donor?.historical_note || '',
    historical_reconciliation_note: donor?.historical_reconciliation_note || '',
    historical_reconciled_by_name: donor?.historical_reconciled_by_name || '',
    historical_reconciled_at: donor?.historical_reconciled_at || '',
    historical_reconciliation_history: Array.isArray(donor?.historical_reconciliation_history) ? donor.historical_reconciliation_history : [],
  };
}

function hasHistorical(donor: any) {
  return (Number(donor?.imported_total) || 0) > 0
    || (Number(donor?.historical_total) || 0) > 0
    || (Number(donor?.confirmed_historical_total) || 0) > 0
    || (Number(donor?.historical_estimated_total) || 0) > 0;
}

export async function mergeDonors(svc: any, user: any, body: any) {
  const survivorId = clean(body?.survivor_id, 80);
  const mergedId = clean(body?.merged_id || body?.merged_donor_id, 80);
  if (!survivorId || !mergedId) return { error: 'Choose the surviving donor and the donor to merge.', status: 400 };
  if (survivorId === mergedId) return { error: 'Choose two different donor records.', status: 400 };
  if (body?.confirm !== true) return { error: 'Confirm the merge before continuing.', status: 400 };
  const survivor = await svc.entities.Donor.get(survivorId).catch(() => null);
  const merged = await svc.entities.Donor.get(mergedId).catch(() => null);
  if (!survivor || !merged) return { error: 'One of the donor records could not be found.', status: 404 };
  if (survivor.merged_into_id) return { error: 'The surviving donor record has itself been merged away. Choose the current surviving record.', status: 400 };
  if (merged.merged_into_id && merged.merged_into_id !== survivorId) {
    return { error: 'The donor to merge has already been merged into another record.', status: 400 };
  }

  const existingLogs = await loadAllPages(svc, 'DonorMergeLog', { merged_donor_id: merged.id }, '-started_at', 500);
  const completed = existingLogs.find((l: any) => l.status === 'completed' && l.survivor_id === survivor.id);
  if (completed) return { ok: true, already_completed: true, merge: completed };

  const decisions = body?.decisions || {};
  const userName = user.full_name || user.email || '';
  const now = new Date().toISOString();
  const existingOpen = existingLogs.find((l: any) => ['in_progress', 'failed'].includes(l.status) && l.survivor_id === survivor.id);

  // The merged donor was already archived to this survivor, but the final log
  // update or follow-up recalculation may have been interrupted. Finish the
  // bookkeeping without moving any related records a second time.
  if (merged.merged_into_id === survivor.id) {
    let recoveredLog = existingOpen;
    if (!recoveredLog) {
      recoveredLog = await svc.entities.DonorMergeLog.create({
        survivor_id: survivor.id,
        survivor_name: displayName(survivor),
        merged_donor_id: merged.id,
        merged_donor_name: displayName(merged),
        status: 'in_progress',
        decisions,
        survivor_snapshot: survivor,
        merged_snapshot: merged,
        survivor_before: survivor,
        merged_before: merged,
        performed_by_id: user.id || '',
        performed_by_name: userName,
        started_at: now,
      });
    }
    let recalcUpdated = 0;
    try {
      recalcUpdated = await recalcDonorSummaries(svc.entities, [survivor.id]);
    } catch (error) {
      console.log('mergeDonors: recovered survivor summary recalculation failed', error?.message || error);
    }
    try {
      await generateRecommendationsForDonors(svc, [survivor.id], { source: 'manual', userName });
    } catch (error) {
      console.log('mergeDonors: recovered recommendation refresh failed', error?.message || error);
    }
    const completedLog = await svc.entities.DonorMergeLog.update(recoveredLog.id, {
      status: 'completed',
      completed_at: new Date().toISOString(),
      error: '',
      moved_counts: recoveredLog.moved_counts || {},
      survivor_snapshot: survivor,
      merged_snapshot: merged,
    });
    return { ok: true, already_completed: true, recovered: true, merge: completedLog, survivor, merged, moved_counts: recoveredLog.moved_counts || {}, recalculated: recalcUpdated };
  }

  let log = existingOpen;
  if (!log) {
    log = await svc.entities.DonorMergeLog.create({
      survivor_id: survivor.id,
      survivor_name: displayName(survivor),
      merged_donor_id: merged.id,
      merged_donor_name: displayName(merged),
      status: 'in_progress',
      decisions,
      survivor_snapshot: survivor,
      merged_snapshot: merged,
      survivor_before: survivor,
      merged_before: merged,
      performed_by_id: user.id || '',
      performed_by_name: userName,
      started_at: now,
    });
  } else {
    await svc.entities.DonorMergeLog.update(log.id, { status: 'in_progress', error: '', decisions, performed_by_name: userName });
  }

  try {
    const mergedName = displayName(merged);
    const survivorName = displayName(survivor);
    const tags = Array.from(new Set([...(Array.isArray(survivor.tags) ? survivor.tags : []), ...(Array.isArray(merged.tags) ? merged.tags : [])].filter(Boolean)));
    const mergedHistorical = hasHistorical(merged);
    const survivorHistorical = hasHistorical(survivor);
    const history = [
      ...(Array.isArray(survivor.historical_reconciliation_history) ? survivor.historical_reconciliation_history : []),
      ...(Array.isArray(merged.historical_reconciliation_history) ? merged.historical_reconciliation_history : []).map((h: any) => ({
        ...h,
        note: `From merged donor ${mergedName}${h.note ? `: ${h.note}` : ''}`,
      })),
    ];
    const survivorHistoricalFields = historicalFieldsFrom(survivor);
    const mergedHistoricalFields = historicalFieldsFrom(merged);
    let historicalPatch: any = {};
    if (!survivorHistorical && mergedHistorical) {
      historicalPatch = {
        ...mergedHistoricalFields,
        historical_status: 'unreconciled',
        historical_note: `Historical giving carried from merged donor ${mergedName}. Overlap with recorded gifts has not been determined.`,
        historical_reconciliation_history: history,
      };
    } else if (survivorHistorical && mergedHistorical) {
      historicalPatch = {
        historical_status: survivor.historical_status === 'reconciled' ? 'unreconciled' : (survivor.historical_status || 'unreconciled'),
        historical_note: [survivor.historical_note, `Merged donor ${mergedName} also had historical giving; totals were not combined and require reconciliation review.`].filter(Boolean).join(' '),
        historical_reconciliation_history: history,
      };
    } else if (survivorHistorical) {
      historicalPatch = { historical_reconciliation_history: history };
    } else {
      historicalPatch = {};
    }

    const survivorPatch: any = {
      first_name: mergeDecision(decisions, 'first_name', survivor, merged),
      last_name: mergeDecision(decisions, 'last_name', survivor, merged),
      organization: mergeDecision(decisions, 'organization', survivor, merged),
      donor_type: mergeDecision(decisions, 'donor_type', survivor, merged),
      email: mergeDecision(decisions, 'email', survivor, merged),
      phone: mergeDecision(decisions, 'phone', survivor, merged),
      address: mergeDecision(decisions, 'address', survivor, merged),
      city: mergeDecision(decisions, 'city', survivor, merged),
      province: mergeDecision(decisions, 'province', survivor, merged),
      postal_code: mergeDecision(decisions, 'postal_code', survivor, merged),
      preferred_communication: mergeDecision(decisions, 'preferred_communication', survivor, merged),
      receipt_preference: mergeDecision(decisions, 'receipt_preference', survivor, merged),
      assigned_to: mergeDecision(decisions, 'assigned_to', survivor, merged),
      assigned_to_name: mergeDecision(decisions, 'assigned_to_name', survivor, merged),
      do_not_contact: !!(survivor.do_not_contact || merged.do_not_contact),
      opt_out_public_recognition: !!(survivor.opt_out_public_recognition || merged.opt_out_public_recognition),
      is_anonymous: !!(survivor.is_anonymous || merged.is_anonymous),
      is_business: !!(survivor.is_business || merged.is_business),
      needs_review: !!(survivor.needs_review || merged.needs_review),
      recurring_arrangement_verified: !!(survivor.recurring_arrangement_verified || merged.recurring_arrangement_verified),
      recurring_arrangement_note: [survivor.recurring_arrangement_note, merged.recurring_arrangement_note].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' '),
      tags,
      notes: [survivor.notes, merged.notes ? `Merged from ${mergedName}: ${merged.notes}` : ''].filter(Boolean).join('\n'),
      ...historicalPatch,
    };

    // Preserve the more restrictive communication instruction when either record has one.
    if (!survivorPatch.preferred_communication && merged.preferred_communication) survivorPatch.preferred_communication = merged.preferred_communication;
    if (!survivorPatch.receipt_preference && merged.receipt_preference) survivorPatch.receipt_preference = merged.receipt_preference;

    // Keep the surviving record's most recent communication summary accurate
    // after the merged donor's communication history is reassigned.
    const survivorLastComm = survivor.last_communication_at ? new Date(survivor.last_communication_at).getTime() : 0;
    const mergedLastComm = merged.last_communication_at ? new Date(merged.last_communication_at).getTime() : 0;
    if (mergedLastComm > survivorLastComm) {
      survivorPatch.last_communication_at = merged.last_communication_at;
      survivorPatch.last_communication_channel = merged.last_communication_channel || '';
      survivorPatch.last_communication_subject = merged.last_communication_subject || '';
      survivorPatch.last_communication_status = merged.last_communication_status || '';
      survivorPatch.last_communication_type = merged.last_communication_type || '';
      survivorPatch.last_communication_bulk_id = merged.last_communication_bulk_id || '';
    }

    const movedCounts: Record<string, number> = { ...(log.moved_counts || {}) };
    const moveEntity = async (entityName: string, hasName = true) => {
      const rows = await loadAllPages(svc, entityName, { donor_id: merged.id }, '-created_date', 500);
      if (!rows.length) return;
      let moved = 0;
      for (const part of chunkArray(rows, 100)) {
        await svc.entities[entityName].updateMany(
          { id: { $in: part.map((r: any) => r.id) } },
          { $set: hasName ? { donor_id: survivor.id, donor_name: survivorName } : { donor_id: survivor.id } }
        );
        moved += part.length;
      }
      movedCounts[entityName] = (Number(movedCounts[entityName]) || 0) + moved;
    };

    // Manual group memberships need duplicate handling before reassignment.
    const mergedMemberships = await loadAllPages(svc, 'DonorGroupMember', { donor_id: merged.id }, '-created_date', 500);
    const survivorMemberships = await loadAllPages(svc, 'DonorGroupMember', { donor_id: survivor.id }, '-created_date', 500);
    const survivorGroups = new Set(survivorMemberships.map((m: any) => m.group_id));
    let movedMemberships = 0;
    for (const member of mergedMemberships) {
      if (survivorGroups.has(member.group_id)) {
        await svc.entities.DonorGroupMember.delete(member.id);
      } else {
        await svc.entities.DonorGroupMember.update(member.id, { donor_id: survivor.id, donor_name: survivorName });
        survivorGroups.add(member.group_id);
        movedMemberships += 1;
      }
    }
    if (movedMemberships) movedCounts.DonorGroupMember = (Number(movedCounts.DonorGroupMember) || 0) + movedMemberships;

    await moveEntity('Donation', false);
    await moveEntity('DonorContact', false);
    await moveEntity('DonorRelationship', false);
    await moveEntity('DonorInterest', false);
    await moveEntity('DonorNote', false);
    await moveEntity('DonorTask', true);
    await moveEntity('DonorCommunication', true);
    await moveEntity('DonorRecommendation', true);
    await moveEntity('DonorConsent', true);
    await moveEntity('DonorSyncIssue', false);

    // Close duplicate reviews involving the merged donor and point relationships
    // that referenced it at the surviving record.
    const duplicateReviews = await loadAllPages(
      svc,
      'DonorDuplicateReview',
      { $or: [{ donor_a_id: merged.id }, { donor_b_id: merged.id }] },
      '-last_scanned_at',
      500
    );
    for (const review of duplicateReviews) {
      if (review.status !== 'merged') {
        await svc.entities.DonorDuplicateReview.update(review.id, { status: 'merged', last_scanned_at: now });
      }
    }
    const referringRelationships = await loadAllPages(svc, 'DonorRelationship', { related_donor_id: merged.id }, '-created_date', 500);
    for (const relationship of referringRelationships) {
      await svc.entities.DonorRelationship.update(relationship.id, {
        related_donor_id: survivor.id,
        related_name: survivorName,
      });
    }

    const updatedSurvivor = await svc.entities.Donor.update(survivor.id, survivorPatch);
    const updatedMerged = await svc.entities.Donor.update(merged.id, {
      archived: true,
      archived_at: now,
      archived_by_name: userName,
      archive_reason: `Merged into ${survivorName}`,
      merged_into_id: survivor.id,
      merged_into_name: survivorName,
      merged_at: now,
      do_not_contact: true,
    });

    // Keep one active recommendation per rule on the survivor after reassignment.
    const recs = await loadAllPages(svc, 'DonorRecommendation', { donor_id: survivor.id }, '-generated_at', 500);
    const activeByRule = new Map<string, any>();
    for (const rec of recs.filter((r: any) => ['open', 'accepted', 'deferred'].includes(r.status))) {
      const key = rec.rule_key || rec.id;
      if (!activeByRule.has(key)) activeByRule.set(key, rec);
      else if (rec.id !== activeByRule.get(key).id) {
        await svc.entities.DonorRecommendation.update(rec.id, {
          status: 'dismissed',
          dismissed_at: now,
          dismissed_by_name: userName,
          dismissal_reason: 'Duplicate stewardship recommendation after donor merge.',
        });
      }
    }

    let recalcUpdated = 0;
    try {
      recalcUpdated = await recalcDonorSummaries(svc.entities, [survivor.id]);
    } catch (error) {
      console.log('mergeDonors: survivor summary recalculation failed', error?.message || error);
    }
    try {
      await generateRecommendationsForDonors(svc, [survivor.id], { source: 'manual', userName });
    } catch (error) {
      console.log('mergeDonors: recommendation refresh failed', error?.message || error);
    }

    const completedLog = await svc.entities.DonorMergeLog.update(log.id, {
      status: 'completed',
      completed_at: new Date().toISOString(),
      moved_counts: movedCounts,
      survivor_snapshot: updatedSurvivor,
      merged_snapshot: updatedMerged,
    });
    return { ok: true, merge: completedLog, survivor: updatedSurvivor, merged: updatedMerged, moved_counts: movedCounts, recalculated: recalcUpdated };
  } catch (error) {
    await svc.entities.DonorMergeLog.update(log.id, {
      status: 'failed',
      error: String(error?.message || error).slice(0, 1000),
    }).catch(() => null);
    return { error: 'The donor merge could not be completed. The operation can be safely retried; no donor record was deleted.', status: 500 };
  }
}

export async function archiveDonor(svc: any, user: any, donorId: string, reason: string) {
  const donor = await svc.entities.Donor.get(donorId).catch(() => null);
  if (!donor) return { error: 'This donor could not be found.', status: 404 };
  if (donor.merged_into_id) return { error: 'This donor has already been merged into another record.', status: 400 };
  const userName = user.full_name || user.email || '';
  if (!donor.archived) {
    const now = new Date().toISOString();
    await svc.entities.Donor.update(donor.id, {
      archived: true,
      archived_at: now,
      archived_by_name: userName,
      archive_reason: clean(reason, 1000),
    });
    await svc.entities.DonorArchiveLog.create({
      donor_id: donor.id,
      donor_name: displayName(donor),
      action: 'archived',
      reason: clean(reason, 1000),
      performed_by_id: user.id || '',
      performed_by_name: userName,
      performed_at: now,
    });
  }
  const updated = await svc.entities.Donor.get(donor.id);
  return { ok: true, donor: updated };
}

export async function restoreDonor(svc: any, user: any, donorId: string, reason: string) {
  const donor = await svc.entities.Donor.get(donorId).catch(() => null);
  if (!donor) return { error: 'This donor could not be found.', status: 404 };
  if (donor.merged_into_id) return { error: 'This donor was merged into another record and cannot be restored separately. Restore the surviving donor instead.', status: 400 };
  const userName = user.full_name || user.email || '';
  if (donor.archived) {
    const now = new Date().toISOString();
    await svc.entities.Donor.update(donor.id, {
      archived: false,
      archived_at: '',
      archived_by_name: '',
      archive_reason: '',
    });
    await svc.entities.DonorArchiveLog.create({
      donor_id: donor.id,
      donor_name: displayName(donor),
      action: 'restored',
      reason: clean(reason, 1000),
      performed_by_id: user.id || '',
      performed_by_name: userName,
      performed_at: now,
    });
  }
  let recalculated = 0;
  try {
    recalculated = await recalcDonorSummaries(svc.entities, [donor.id]);
  } catch (error) {
    console.log('restoreDonor: summary recalculation failed', error?.message || error);
  }
  try {
    await generateRecommendationsForDonors(svc, [donor.id], { source: 'manual', userName });
  } catch (error) {
    console.log('restoreDonor: recommendation refresh failed', error?.message || error);
  }
  const updated = await svc.entities.Donor.get(donor.id);
  return { ok: true, donor: updated, recalculated };
}

export async function donorDataQuality(svc: any) {
  const activeCondition = { $or: [{ archived: { $exists: false } }, { archived: { $ne: true } }] };
  const [total, archived, missingEmail, missingPhone, doNotContact, unreconciled, openDuplicates, consentRecords] = await Promise.all([
    svc.entities.Donor.count({}),
    svc.entities.Donor.count({ archived: true }),
    svc.entities.Donor.count({ $and: [activeCondition, { $or: [{ email: '' }, { email: { $exists: false } }, { email: null }] }] }),
    svc.entities.Donor.count({ $and: [activeCondition, { $or: [{ phone: '' }, { phone: { $exists: false } }, { phone: null }] }] }),
    svc.entities.Donor.count({ $and: [activeCondition, { do_not_contact: true }] }),
    svc.entities.Donor.count({ $and: [activeCondition, { historical_status: 'unreconciled' }] }),
    svc.entities.DonorDuplicateReview.count({ status: 'open' }).catch(() => 0),
    svc.entities.DonorConsent.count({}).catch(() => 0),
  ]);
  const noContact = await svc.entities.Donor.count({
    $and: [
      activeCondition,
      { $or: [{ email: '' }, { email: { $exists: false } }, { email: null }] },
      { $or: [{ phone: '' }, { phone: { $exists: false } }, { phone: null }] },
    ],
  });
  return {
    total,
    active: total - archived,
    archived,
    missing_email: missingEmail,
    missing_phone: missingPhone,
    no_contact_information: noContact,
    do_not_contact: doNotContact,
    unreconciled_historical: unreconciled,
    open_duplicate_candidates: openDuplicates,
    consent_records: consentRecords,
  };
}