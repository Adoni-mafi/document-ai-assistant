# Document AI Assistant

Upload a PDF, DOCX or PPTX file, get a summary, and ask questions about it.

## Features
- Executive summary, key points, topics and definitions
- Question answering with page, slide or section sources
- Says when the information is not found

## Setup
1. Install Node.js 22.22 or newer
2. Run `npm install` and `npm install --prefix client`
3. Copy `.env.example` to `.env` and add your Gemini API key
4. Run `npm run db:setup` to create the database
5. Run `npm run dev`, and `npm run client` in a second terminal
6. Open http://localhost:5173

For one server instead: `npm run build`, `npm start`, then http://localhost:3000.
Run tests with `npm test`.

The database and uploaded files are kept in `storage/`, which is not in Git.
On a host, that folder must be on a persistent disk.

## How it works
1. The server validates the file and extracts its text
2. The text is sent to Gemini for a summary
3. For long documents, text is split into chunks and embedded
4. A question retrieves the closest chunks (short documents use all text)
5. Gemini answers from that evidence and the server attaches the sources

## Built with
React, Vite, React Router, Node.js, Express, SQLite, Prisma, Multer, unpdf,
mammoth, JSZip, fast-xml-parser, Google Gemini

## Limitations
- AI answers can be wrong; check the sources
- No OCR, so scanned documents are not supported
- Each question is answered on its own; follow-ups do not use chat history yet
- No password reset or email verification
- Prompt injection is reduced, not eliminated
- Document text is sent to Google; do not upload private files
