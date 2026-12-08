import JSZip from 'jszip';

const MAX_UNZIPPED_MB = 50;

// Open a DOCX or PPTX and check it is what it claims to be
export async function openOfficeZip(buffer, requiredFile) {
  const zip = await JSZip.loadAsync(buffer);

  if (!zip.file(requiredFile)) {
    throw new Error(`Missing ${requiredFile}`);
  }

  // Basic "zip bomb" guard: a tiny file that unpacks into a huge one.
  // It trusts the sizes the ZIP declares, so it is not complete protection.
  let total = 0;
  for (const entry of Object.values(zip.files)) {
    total += entry._data?.uncompressedSize ?? 0;
  }
  if (total > MAX_UNZIPPED_MB * 1024 * 1024) {
    const error = new Error('That document is too large once unpacked.');
    error.status = 413;
    throw error;
  }

  return zip;
}