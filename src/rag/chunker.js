const CHUNK_SIZE = 1000; // characters
const OVERLAP = 150;     // characters repeated between neighbouring chunks

// Cut sections into small passages that remember where they came from
export function chunkSections(sections, size = CHUNK_SIZE, overlap = OVERLAP) {
  const chunks = [];

  // Each section is cut separately, so a chunk never spans two pages
  for (const { ref, text } of sections) {
    let start = 0;

    while (start < text.length) {
      let end = Math.min(start + size, text.length);

      // Prefer to cut at a space or line break, not inside a word
      if (end < text.length) {
        const breakAt = Math.max(text.lastIndexOf(' ', end), text.lastIndexOf('\n', end));
        if (breakAt > start + size / 2) end = breakAt;
      }

      const piece = text.slice(start, end).trim();
      if (piece) chunks.push({ id: chunks.length + 1, ref, text: piece });

      if (end === text.length) break;
      start = end - overlap;
    }
  }

  return chunks;
}