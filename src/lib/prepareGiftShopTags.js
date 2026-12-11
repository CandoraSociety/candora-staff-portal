import { base44 } from '@/api/base44Client';
import { newElfToken } from '@/lib/giftShopElf';

// Persist QR tokens before sending any label. Reprints keep the original code.
export default async function prepareGiftShopTags(tags) {
  const missing = tags.filter(tag => !tag.elf_token);
  if (!missing.length) return tags;
  const { items } = await base44.entities.ProgramRegistration.filter(
    { id: { $in: missing.map(tag => tag.id) } }, { limit: missing.length },
  );
  const stored = new Map(items.map(tag => [tag.id, tag]));
  const patches = missing.filter(tag => !stored.get(tag.id)?.elf_token)
    .map(tag => ({ id: tag.id, elf_token: newElfToken() }));
  if (patches.length) await base44.entities.ProgramRegistration.bulkUpdate(patches);
  const tokens = new Map(patches.map(patch => [patch.id, patch.elf_token]));
  return tags.map(tag => ({ ...tag, elf_token: tag.elf_token || stored.get(tag.id)?.elf_token || tokens.get(tag.id) }));
}