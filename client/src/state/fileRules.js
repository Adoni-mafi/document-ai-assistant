// The same limits as the server. The server still checks everything again:
// this only gives the user a faster message.
export const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'pptx'];
export const MAX_SIZE_MB = 10;

// Returns an error message, or null if the file looks fine
export function findProblem(file) {
  const extension = file.name.split('.').pop().toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    return 'Unsupported file type. Choose a PDF, DOCX or PPTX file.';
  }
  if (file.size === 0) return 'That file is empty.';
  if (file.size > MAX_SIZE_MB * 1024 * 1024) return `That file is larger than ${MAX_SIZE_MB} MB.`;
  return null;
}
