import { getClient, aiError } from './client.js';
import {
  SUMMARY_INSTRUCTIONS,
  SUMMARY_SCHEMA,
  ANSWER_INSTRUCTIONS,
  ANSWER_SCHEMA,
} from './prompts.js';

const NOT_FOUND = 'I could not find that information in the uploaded document.';

// Turn Google's errors into messages a user can act on
export function explain(error) {
  console.error('Gemini request failed:', error.status, error.message);
  if (error.status === 429) {
    return aiError(429, 'The AI usage limit was reached. Wait a minute and try again.');
  }
  if ([400, 401, 403].includes(error.status)) {
    return aiError(502, 'The AI service rejected the request. Check your API key and the server terminal.');
  }
  if (error.status === 404) {
    return aiError(502, 'The AI model was not found. Check the model names in .env.');
  }
  return aiError(502, 'The AI service could not be reached. Try again shortly.');
}

// Send instructions and data, get back JSON (or null if it was not JSON)
async function askForJson(instructions, data, schema) {
  const client = getClient();

  let interaction;
  try {
    interaction = await client.interactions.create(
      {
        model: process.env.GEMINI_MODEL,
        system_instruction: instructions,
        input: JSON.stringify(data),
        response_format: { type: 'text', mime_type: 'application/json', schema },
        store: false, // do not keep this conversation for later retrieval
      },
      { timeout: 60_000, maxRetries: 1 }, // retries use up quota
    );
  } catch (error) {
    throw explain(error);
  }

  try {
    return JSON.parse(interaction.output_text);
  } catch {
    return null;
  }
}

function unusable() {
  return aiError(502, 'The AI returned an unusable answer. Try again.');
}

// Never assume the model returned what we asked for
function isValidSummary(data) {
  const isTextList = (list) => Array.isArray(list) && list.every((item) => typeof item === 'string');
  return (
    typeof data?.executiveSummary === 'string' &&
    isTextList(data.keyPoints) &&
    isTextList(data.topics) &&
    Array.isArray(data.concepts) &&
    data.concepts.every((c) => typeof c?.term === 'string' && typeof c?.definition === 'string')
  );
}

export async function generateSummary(sections) {
  const summary = await askForJson(SUMMARY_INSTRUCTIONS, { document: sections }, SUMMARY_SCHEMA);
  if (!isValidSummary(summary)) throw unusable();
  return summary;
}

export async function generateAnswer(question, chunks) {
  const passages = chunks.map(({ id, ref, text }) => ({ id, ref, text }));
  const reply = await askForJson(ANSWER_INSTRUCTIONS, { question, passages }, ANSWER_SCHEMA);

  if (
    typeof reply?.found !== 'boolean' ||
    typeof reply.answer !== 'string' ||
    !Array.isArray(reply.sourceIds)
  ) {
    throw unusable();
  }

  // Keep only ids that we really sent. References come from OUR data.
  const used = passages.filter((passage) => reply.sourceIds.includes(passage.id));

  // No evidence means no answer
  if (!reply.found || !reply.answer.trim() || used.length === 0) {
    return { found: false, answer: NOT_FOUND, sources: [] };
  }

  return {
    found: true,
    answer: reply.answer,
    sources: used.map(({ ref, text }) => ({ ref, excerpt: text.slice(0, 200) })),
  };
}