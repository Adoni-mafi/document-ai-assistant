// Used only by tests: answers Gemini requests locally, so no key or quota is needed
const realFetch = globalThis.fetch;
const json = (value) => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });

globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input.url ?? String(input);
  if (!url.includes('googleapis.com')) return realFetch(input, init);
  const body = JSON.parse(init?.body ?? await input.clone().text());

  if (url.includes('mbedContent')) {
    return json({ embeddings: body.requests.map((_, i) => ({ values: [1, i % 7, 0.5] })) });
  }

  const data = JSON.parse(body.input);
  const reply = data.document
    ? { executiveSummary: 'A short summary.', keyPoints: ['One'], topics: ['Topic'], concepts: [] }
    : { found: true, answer: 'A test answer.', sourceIds: [data.passages[0].id] };
  const content = [{ type: 'text', text: JSON.stringify(reply) }];
  return json({ id: 'x', status: 'completed', steps: [{ type: 'model_output', content }] });
};
