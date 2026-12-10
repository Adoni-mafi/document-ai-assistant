export default function UploadPanel({ upload, onFiles }) {
  if (upload) {
    return (
      <div className="drop-zone" role="status">
        <p>{upload.percent < 100 ? `Uploading ${upload.name}...` : `Reading ${upload.name}...`}</p>
        {/* Without a value the bar animates: the server is extracting text */}
        <progress max="100" value={upload.percent < 100 ? upload.percent : undefined} />
      </div>
    );
  }

  return (
    <div className="drop-zone">
      <p>Drag and drop a file here, or choose one</p>
      <label htmlFor="file-input">PDF, DOCX or PPTX, up to 10 MB</label>
      <input
        type="file"
        id="file-input"
        accept=".pdf,.docx,.pptx"
        onChange={(event) => {
          onFiles([...event.target.files]);
          event.target.value = ''; // allows choosing the same file again
        }}
      />
    </div>
  );
}
