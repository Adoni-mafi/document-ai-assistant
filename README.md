# Document AI Assistant

Upload a PDF, DOCX or PPTX file, get a summary, and ask questions about it.

## Features
- Executive summary, key points, topics and definitions
- Question answering with page, slide or section sources
- Says when the information is not found

## Setup
1. Install Node.js 22 or newer
2. Run `npm install`
3. Copy `.env.example` to `.env` and add your Gemini API key
4. Run `npm start` and open http://localhost:3000
5. Run tests with `npm test`

## How it works
1. The server validates the file and extracts its text
2. The text is sent to Gemini for a summary
3. For long documents, text is split into chunks and embedded
4. A question retrieves the closest chunks (short documents use all text)
5. Gemini answers from that evidence and the server attaches the sources

## Built with
HTML, CSS, JavaScript, Node.js, Express, Multer, unpdf, mammoth,
JSZip, fast-xml-parser, Google Gemini

## Limitations
- AI answers can be wrong; check the sources
- No OCR, so scanned documents are not supported
- Data is held in memory and lost on restart
- No user accounts; for local use only
- Prompt injection is reduced, not eliminated
- Document text is sent to Google; do not upload private files