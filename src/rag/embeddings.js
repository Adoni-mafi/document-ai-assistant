import { getClient, aiError } from '../ai/client.js';
import { explain } from '../ai/generate.js';

const BATCH_SIZE = 50;   // passages per request
const DIMENSIONS = 768;  // numbers per embedding

// Turn a list of strings into a list of embeddings, in the same order
async function embed(texts) {
  const client = getClient();
  const model = process.env.GEMINI_EMBEDDING_MODEL;
  if (!model) throw aiError(503, 'Add GEMINI_EMBEDDING_MODEL to .env, then restart.');

  let response;
  try {
    response = await client.models.embedContent({
      model,
      // One object per text. Plain strings would be merged into ONE embedding.
      contents: texts.map((text) => ({ parts: [{ text }] })),
      config: { outputDimensionality: DIMENSIONS },
    });
  } catch (error) {
    throw explain(error);
  }

  if (response.embeddings?.length !== texts.length) {
    throw aiError(502, 'The AI returned the wrong number of embeddings.');
  }
  return response.embeddings.map((embedding) => embedding.values);
}

// The "title: | text:" and "task: | query:" labels are the formats
// Google documents for gemini-embedding-2
export async function embedChunks(chunks) {
  const vectors = [];
  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE);
    vectors.push(...await embed(batch.map((c) => `title: ${c.ref} | text: ${c.text}`)));
  }
  return chunks.map((chunk, i) => ({ ...chunk, vector: vectors[i] }));
}

export async function embedQuestion(question) {
  const [vector] = await embed([`task: question answering | query: ${question}`]);
  return vector;
}