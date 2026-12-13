// Used only by tests: answers Gemini requests locally, so no key or quota is needed
const realFetch = globalThis.fetch;
const json = (value) => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });

globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input.url ?? String(input);
  if (!url.includes('googleapis.com')) return realFetch(input, init);
  const body = JSON.parse(init?.body ?? (await input.clone().text()));

  if (url.includes('mbedContent')) {
    return json({ embeddings: body.requests.map((_, i) => ({ values: [1, i % 7, 0.5] })) });
  }

  // Handle Agent Mode tool-calling interactions
  if (Array.isArray(body.tools) && body.tools.length > 0) {
    // Turn 2+: tool results sent back via previous_interaction_id
    if (Array.isArray(body.input)) {
      const toolResults = body.input.filter((item) => item?.type === 'function_result');
      const parsed = toolResults.map((r) => {
        const textBlock = Array.isArray(r.result) ? r.result[0]?.text : '{}';
        return { name: r.name, output: JSON.parse(textBlock || '{}') };
      });

      const needsConfirm = parsed.find((p) => p.output?.requiresConfirmation);
      const replyText = needsConfirm
        ? 'Your quiz answers are ready to save. Please confirm the action below.'
        : `Completed agent tool call (${parsed.map((p) => p.name).join(', ') || 'none'}).`;

      return json({
        id: 'interaction-agent-final',
        status: 'completed',
        steps: [{ type: 'model_output', content: [{ type: 'text', text: replyText }] }],
      });
    }

    // Turn 1: initial string prompt -> decide which tool to invoke
    const prompt = String(body.input ?? '');
    let call = { id: 'call-1', name: 'list_documents', arguments: {} };

    const quizMatch = prompt.match(/quizId:\s*([a-zA-Z0-9-]+)/i);
    if (quizMatch) {
      call = {
        id: 'call-save-quiz',
        name: 'save_quiz_result',
        arguments: { quizId: quizMatch[1], answers: ['Paris', '6'] },
      };
    } else if (/search/i.test(prompt)) {
      const docMatch = prompt.match(/Active document ID in this conversation:\s*([^\s\n]+)/);
      if (docMatch) {
        call = {
          id: 'call-search',
          name: 'search_documents',
          arguments: { documentId: docMatch[1], query: 'key facts' },
        };
      }
    }

    return json({
      id: 'interaction-agent-1',
      status: 'completed',
      steps: [{ type: 'function_call', id: call.id, name: call.name, arguments: call.arguments }],
    });
  }

  // Handle standard JSON summary / grounded QA requests
  const data = JSON.parse(body.input);
  const reply = data.document
    ? { executiveSummary: 'A short summary.', keyPoints: ['One'], topics: ['Topic'], concepts: [] }
    : { found: true, answer: 'A test answer.', sourceIds: [data.passages[0].id] };
  const content = [{ type: 'text', text: JSON.stringify(reply) }];
  return json({ id: 'x', status: 'completed', steps: [{ type: 'model_output', content }] });
};