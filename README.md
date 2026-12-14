# Document AI Assistant

Upload a PDF, DOCX or PPTX file, get a structured summary, and ask questions about it—in standard Q&A or Agent Mode.

## Features

- Executive summary, key points, topics and key concept definitions
- Question answering with page, slide or section sources
- Says when the information is not found
- User accounts with session authentication and persistent SQLite storage
- Agent Mode with multi-step tool calls, confirmation prompts for state-changing actions, and per-user rate limiting

## Setup

1. Install Node.js 22 or newer
2. Run `npm install` and `npm --prefix client install`
3. Copy `.env.example` to `.env` and add your Gemini API key and session secret
4. Build the client with `npm --prefix client run build`
5. Run `npm start` and open `http://localhost:3000`
6. Run tests with `npm test`

## How it works

1. The server validates the file and extracts its text
2. The text is stored with user-scoped records in SQLite and uploaded files on disk
3. The text is sent to Gemini to generate a structured summary (`executiveSummary`, `keyPoints`, `topics`, `concepts`)
4. For long documents, text is split into chunks and embedded; short documents use all chunks
5. A question retrieves the closest chunks in standard Q&A, or runs tool steps in Agent Mode (asking confirmation before saving actions such as quiz results)
6. Gemini answers from that evidence and the server attaches the sources

## Built with

React, Vite, HTML, CSS, JavaScript, Node.js, Express, SQLite, Multer, unpdf, mammoth, JSZip, fast-xml-parser, Google Gemini

## Limitations

- AI answers can be wrong; check the sources
- No OCR, so scanned documents are not supported
- Prompt injection is reduced, not eliminated
- Document text is sent to Google; do not upload private files
- Local SQLite data and uploaded files require persistent disk storage when deployed