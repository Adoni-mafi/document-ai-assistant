// How similar are two vectors? Closer to 1 means closer in meaning.
export function cosineSimilarity(a, b) {
  let dot = 0;
  let lengthA = 0;
  let lengthB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    lengthA += a[i] * a[i];
    lengthB += b[i] * b[i];
  }

  if (lengthA === 0 || lengthB === 0) return 0;
  return dot / (Math.sqrt(lengthA) * Math.sqrt(lengthB));
}

// Score every chunk, sort best first, keep the top few
export function findRelevant(index, questionVector, topK = 5) {
  return index
    .map(({ vector, ...chunk }) => ({ ...chunk, score: cosineSimilarity(vector, questionVector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}