import { ChangeEvent, useState } from 'react';
import { ImagePlus, Plus, Star, Upload, X } from 'lucide-react';
import { uploadProductImageFiles } from '../firebase';
import { ProductImage } from './ProductImage';

interface MultiImageInputProps {
  images: string[];
  onChange: (nextImages: string[]) => void;
  sellerId: string;
  presets: { label: string; url: string }[];
  dark?: boolean;
  maxImages?: number;
  onNotify?: (type: 'success' | 'error', text: string) => void;
}

export function MultiImageInput({
  images,
  onChange,
  sellerId,
  presets,
  dark = false,
  maxImages = 8,
  onNotify,
}: MultiImageInputProps) {
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);

  const safeImages = Array.isArray(images)
    ? images.filter((u) => typeof u === 'string' && u.trim().length > 0)
    : [];
  const remainingSlots = Math.max(0, maxImages - safeImages.length);

  function addUrls(candidates: string[]) {
    const cleaned = candidates
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !safeImages.includes(s));

    if (cleaned.length === 0) return;

    const next = [...safeImages, ...cleaned].slice(0, maxImages);
    onChange(next);

    if (safeImages.length + cleaned.length > maxImages) {
      onNotify?.('error', `Maximum ${maxImages} images allowed per product.`);
    }
  }

  function handleAddUrlClick() {
    if (!urlInput.trim()) return;
    const parts = urlInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    addUrls(parts);
    setUrlInput('');
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    if (remainingSlots <= 0) {
      onNotify?.('error', `Maximum ${maxImages} images already added.`);
      e.target.value = '';
      return;
    }

    const selected = Array.from(fileList).slice(0, remainingSlots);
    setUploading(true);
    try {
      const { urls } = await uploadProductImageFiles(selected, sellerId);
      if (urls.length > 0) {
        onChange([...safeImages, ...urls].slice(0, maxImages));
        onNotify?.('success', `Added ${urls.length} ${urls.length === 1 ? 'photo' : 'photos'}.`);
      } else {
        onNotify?.('error', 'No valid image files selected.');
      }
    } catch (error) {
      onNotify?.('error', error instanceof Error ? error.message : 'Failed to process selected images.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function handleRemove(idx: number) {
    onChange(safeImages.filter((_, i) => i !== idx));
  }

  function handleMakeMain(idx: number) {
    if (idx <= 0 || idx >= safeImages.length) return;
    const target = safeImages[idx];
    const next = [target, ...safeImages.filter((_, i) => i !== idx)];
    onChange(next);
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className={`block text-xs font-medium ${dark ? 'text-zinc-400' : 'text-slate-600'}`}>
          Product Photos ({safeImages.length}/{maxImages})
        </label>
        <label
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
            remainingSlots === 0 || uploading
              ? dark
                ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              : dark
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                : 'bg-sky-600 hover:bg-sky-500 text-white'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          {uploading ? 'Processing Photos...' : 'Upload Multiple Photos'}
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={remainingSlots === 0 || uploading}
            onChange={handleFileSelect}
            className="hidden"
          />
        </label>
      </div>

      {/* Add Image URL */}
      <div className="flex gap-2">
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddUrlClick();
            }
          }}
          placeholder="Paste image URL (or multiple comma-separated URLs)..."
          className={`flex-1 px-3 py-2 rounded-xl border text-xs focus:outline-none ${
            dark
              ? 'bg-zinc-950 border-zinc-800 text-white placeholder:text-zinc-500 focus:border-indigo-500'
              : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-sky-500'
          }`}
        />
        <button
          type="button"
          disabled={!urlInput.trim() || remainingSlots === 0}
          onClick={handleAddUrlClick}
          className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40 ${
            dark
              ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100'
              : 'bg-slate-900 hover:bg-slate-800 text-white'
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          Add URL
        </button>
      </div>

      {/* Studio Presets (adds to gallery) */}
      <div className="flex flex-wrap gap-1.5">
        {presets.map((preset) => {
          const added = safeImages.includes(preset.url);
          return (
            <button
              key={preset.label}
              type="button"
              disabled={added || remainingSlots === 0}
              onClick={() => addUrls([preset.url])}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer disabled:opacity-50 ${
                added
                  ? dark
                    ? 'bg-indigo-600/30 border-indigo-500 text-indigo-200'
                    : 'bg-sky-50 border-sky-400 text-sky-700'
                  : dark
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {added ? `✓ ${preset.label}` : `+ ${preset.label}`}
            </button>
          );
        })}
      </div>

      {/* Thumbnails Grid */}
      {safeImages.length === 0 ? (
        <div
          className={`rounded-xl border border-dashed p-4 text-center text-xs flex flex-col items-center gap-1.5 ${
            dark
              ? 'border-zinc-800 bg-zinc-950/60 text-zinc-500'
              : 'border-slate-300 bg-slate-50 text-slate-500'
          }`}
        >
          <ImagePlus className="w-5 h-5 opacity-70" />
          <span>Add 1 to {maxImages} product photos (upload multiple at once or paste URLs).</span>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
          {safeImages.map((src, idx) => (
            <div
              key={`${idx}-${src.slice(0, 32)}`}
              className={`relative group rounded-xl overflow-hidden border ${
                idx === 0
                  ? dark
                    ? 'border-indigo-500 ring-1 ring-indigo-500/40'
                    : 'border-sky-500 ring-1 ring-sky-500/30'
                  : dark
                    ? 'border-zinc-800'
                    : 'border-slate-200'
              }`}
            >
              <ProductImage
                src={src}
                alt={`Product photo ${idx + 1}`}
                dark={dark}
                className="w-full h-20 object-cover"
              />
              {idx === 0 ? (
                <span
                  className={`absolute top-1 left-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                    dark ? 'bg-indigo-600 text-white' : 'bg-sky-600 text-white'
                  }`}
                >
                  Main
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleMakeMain(idx)}
                  title="Set as main photo"
                  className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 hover:bg-black text-white text-[10px] font-medium inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Star className="w-2.5 h-2.5" />
                  Main
                </button>
              )}
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                aria-label={`Remove photo ${idx + 1}`}
                className="absolute top-1 right-1 p-1 rounded-full bg-black/75 hover:bg-red-600 text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
