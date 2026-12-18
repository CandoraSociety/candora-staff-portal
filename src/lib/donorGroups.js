import { base44 } from '@/api/base44Client';

export async function fetchGroupPage({ groupId, search = '', sort = 'total_desc', cursor, limit = 50 }) {
  const res = await base44.functions.invoke('donorGroups', {
    action: 'get',
    group_id: groupId,
    search,
    sort,
    limit,
    ...(cursor ? { cursor } : {}),
  });
  return res.data;
}

export async function fetchAllGroupMembers({ groupId, search = '', sort = 'total_desc' }) {
  const out = [];
  let cursor;
  for (let page = 0; page < 200; page++) {
    const data = await fetchGroupPage({ groupId, search, sort, cursor, limit: 200 });
    out.push(...(data.members || []));
    cursor = data.next_cursor;
    if (!cursor || !data.has_more) break;
  }
  return out;
}

export function groupPath(groupId) {
  return `/donors/groups/${encodeURIComponent(groupId)}`;
}