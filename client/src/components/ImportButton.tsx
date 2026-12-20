import { Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import { IMPORT_ACCEPT, validateImportFile } from '../lib/files';
import { Spinner } from './Skeleton';
import { useToast } from './Toast';

/** "Import file" button: validates .txt/.md/.docx ≤ 5 MB, uploads, then opens the new doc. */
export function ImportButton({ variant = 'secondary' }: { variant?: 'primary' | 'secondary' }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const problem = validateImportFile(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setUploading(true);
    try {
      const doc = await api.importFile(file);
      toast.success(`Imported “${doc.title}”`);
      navigate(`/d/${doc.id}`);
    } catch (err) {
      toast.error(errorMessage(err, 'Import failed. Please try again.'));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={IMPORT_ACCEPT}
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
      <button
        type="button"
        className={`btn btn--${variant}`}
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        aria-busy={uploading}
      >
        {uploading ? <Spinner size={16} /> : <Upload size={18} />}
        {uploading ? 'Importing…' : 'Import file'}
      </button>
    </>
  );
}
