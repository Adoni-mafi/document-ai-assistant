import { getClient, aiError } from './client.js';
import { SUMMARY_INSTRUCTIONS, SUMMARY_SCHEMA } from './prompts.js';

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
    return aiError(502, 'The AI model was not found. Check GEMINI_MODEL in .env.');
  }
  return aiError(502, 'The AI service could not be reached. Try again shortly.');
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
  const client = getClient();

  let interaction;
  try {
    interaction = await client.interactions.create(
      {
        model: process.env.GEMINI_MODEL,
        system_instruction: SUMMARY_INSTRUCTIONS,
        input: JSON.stringify({ document: sections }),
        response_format: { type: 'text', mime_type: 'application/json', schema: SUMMARY_SCHEMA },
        store: false, // do not keep this conversation for later retrieval
      },
      { timeout: 60_000, maxRetries: 1 }, // retries use up quota
    );
  } catch (error) {
    throw explain(error);
  }

  let summary;
  try {
    summary = JSON.parse(interaction.output_text);
  } catch {
    summary = null;
  }
  if (!isValidSummary(summary)) {
    throw aiError(502, 'The AI returned an unusable answer. Try again.');
  }
  return summary;
}