import path from 'node:path';
import multer from 'multer';

const MAX_SIZE_MB = 10;

// The first bytes every real file of this type starts with
const SIGNATURES = {
  '.pdf': Buffer.from('%PDF-'),
  '.docx': Buffer.from('PK\x03\x04'), // DOCX and PPTX are ZIP files
  '.pptx': Buffer.from('PK\x03\x04'),
};

// An error that carries an HTTP status code
function uploadError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

const receive = multer({
  storage: multer.memoryStorage(), // never written to disk
  limits: { fileSize: MAX_SIZE_MB * 1024 * 1024, files: 1, fields: 0 },
  defParamCharset: 'utf8', // keeps non-English filenames readable
  fileFilter(req, file, done) {
    const extension = path.extname(file.originalname).toLowerCase();
    if (Object.hasOwn(SIGNATURES, extension)) return done(null, true);
    done(uploadError(415, 'Unsupported file type. Choose a PDF, DOCX or PPTX file.'));
  },
}).single('document');

export function uploadDocument(req, res, next) {
  receive(req, res, (error) => {
    if (error) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(uploadError(413, `That file is larger than ${MAX_SIZE_MB} MB.`));
      }
      if (error.status) return next(error);
      return next(uploadError(400, 'The upload was not valid. Send one file only.'));
    }

    const file = req.file;
    if (!file) return next(uploadError(400, 'No file was received.'));
    if (file.size === 0) return next(uploadError(400, 'That file is empty.'));

    const extension = path.extname(file.originalname).toLowerCase();
    const signature = SIGNATURES[extension];
    if (!file.buffer.subarray(0, signature.length).equals(signature)) {
      return next(uploadError(415, 'The file content does not match its type.'));
    }

    next();
  });
}