export const AGENT_TOOL_DECLARATIONS = [
  {
    type: 'function',
    name: 'list_documents',
    description: "List the current user's uploaded documents with their IDs, names, types, and status.",
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function',
    name: 'search_documents',
    description: 'Search a document owned by the current user for passages matching a query.',
    parameters: {
      type: 'object',
      properties: {
        documentId: { type: 'string', description: 'The document ID to search' },
        query: { type: 'string', description: 'Search query or question' },
      },
      required: ['documentId', 'query'],
    },
  },
  {
    type: 'function',
    name: 'get_document_summary',
    description: 'Get the stored summary for a document owned by the current user, generating it if missing.',
    parameters: {
      type: 'object',
      properties: {
        documentId: { type: 'string', description: 'The document ID to summarise' },
      },
      required: ['documentId'],
    },
  },
  {
    type: 'function',
    name: 'generate_quiz',
    description: 'Generate and store a quiz from a document owned by the current user, returning questions without answers.',
    parameters: {
      type: 'object',
      properties: {
        documentId: { type: 'string', description: 'The document ID to create the quiz from' },
        title: { type: 'string', description: 'Short quiz title' },
        count: { type: 'integer', description: 'Number of questions (1 to 10)' },
      },
      required: ['documentId'],
    },
  },
  {
    type: 'function',
    name: 'save_quiz_result',
    description: "Propose saving a user's quiz answers for grading and confirmation before writing a final result.",
    parameters: {
      type: 'object',
      properties: {
        quizId: { type: 'string', description: 'The quiz ID' },
        answers: {
          type: 'array',
          description: 'User answers in order',
          items: { type: 'string' },
        },
      },
      required: ['quizId', 'answers'],
    },
  },
];