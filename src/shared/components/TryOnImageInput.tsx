import { ChangeEvent, useState } from 'react';
import { Eraser, Sparkles, Upload, X } from 'lucide-react';
import { TRYON_ASSETS, type TryOnType } from '../types';
import { uploadTransparentPngFile } from '../firebase';

interface TryOnImageInputProps {
  value: string;
  tryOnType: TryOnType;
  onChangeImage: (url: string) => void;
  onChangeType: (type: TryOnType) => void;
  sellerId: string;
  dark?: boolean;
  onNotify?: (type: 'success' | 'error', text: string) => void;
}

const PRESETS: { label: string; url: string; type: TryOnType }[] = [
  { label: 'Hoodie', url: TRYON_ASSETS.hoodie, type: 'upper' },
  { label: 'Jacket', url: TRYON_ASSETS.jacket, type: 'upper' },
  { label: 'Kurta', url: TRYON_ASSETS.kurta, type: 'upper' },
  { label: 'T-Shirt', url: TRYON_ASSETS.tshirt, type: 'upper' },
  { label: 'Jeans', url: TRYON_ASSETS.jeans, type: 'lower' },
  { label: 'Dress', url: TRYON_ASSETS.dress, type: 'full' },
];

/**
 * Removes solid/studio edge backgrounds from uploaded product photos via corner-seeded flood fill
 * while keeping inner garment white prints/stitching intact.
 */
async function processToTransparentPng(
  file: File,
  autoRemoveBg: boolean,
  tolerance = 42,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Unable to read ${file.name}`));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(`Invalid image: ${file.name}`));
      img.onload = () => {
        const maxDim = 480;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        if (autoRemoveBg) {
          const imgData = ctx.getImageData(0, 0, w, h);
          const data = imgData.data;

          // Sample average of 4 corners as background reference
          const corners = [
            0,
            (w - 1) * 4,
            (h - 1) * w * 4,
            ((h - 1) * w + (w - 1)) * 4,
          ];
          let bgR = 0;
          let bgG = 0;
          let bgB = 0;
          let bgCount = 0;
          for (const idx of corners) {
            if (data[idx + 3] > 200) {
              bgR += data[idx];
              bgG += data[idx + 1];
              bgB += data[idx + 2];
              bgCount += 1;
            }
          }

          if (bgCount > 0) {
            bgR /= bgCount;
            bgG /= bgCount;
            bgB /= bgCount;

            const visited = new Uint8Array(w * h);
            const queue = new Int32Array(w * h);
            let head = 0;
            let tail = 0;

            const pushIfBg = (x: number, y: number) => {
              if (x < 0 || x >= w || y < 0 || y >= h) return;
              const pIdx = y * w + x;
              if (visited[pIdx]) return;
              visited[pIdx] = 1;
              const i = pIdx * 4;
              const dist = Math.hypot(data[i] - bgR, data[i + 1] - bgG, data[i + 2] - bgB);
              if (dist <= tolerance) {
                queue[tail++] = pIdx;
              }
            };

            for (let x = 0; x < w; x += 1) {
              pushIfBg(x, 0);
              pushIfBg(x, h - 1);
            }
            for (let y = 0; y < h; y += 1) {
              pushIfBg(0, y);
              pushIfBg(w - 1, y);
            }

            while (head < tail) {
              const curr = queue[head++];
              const cx = curr % w;
              const cy = Math.floor(curr / w);
              const i = curr * 4;
              data[i + 3] = 0;

              pushIfBg(cx + 1, cy);
              pushIfBg(cx - 1, cy);
              pushIfBg(cx, cy + 1);
              pushIfBg(cx, cy - 1);
            }

            ctx.putImageData(imgData, 0, 0);
          }
        }

        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function TryOnImageInput({
  value,
  tryOnType,
  onChangeImage,
  onChangeType,
  sellerId,
  dark = false,
  onNotify,
}: TryOnImageInputProps) {
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [tolerance, setTolerance] = useState(44);
  const [busy, setBusy] = useState(false);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const pngData = await processToTransparentPng(file, autoRemoveBg, tolerance);
      const { url } = await uploadTransparentPngFile(pngData, sellerId);
      onChangeImage(url);
      onNotify?.(
        'success',
        autoRemoveBg
          ? 'Try-On cutout generated with transparent background.'
          : 'Try-On transparent PNG attached.',
      );
    } catch (error) {
      onNotify?.('error', error instanceof Error ? error.message : 'Unable to process Try-On PNG.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  return (
    <div
      className={`rounded-xl border p-3.5 space-y-3 ${
        dark ? 'border-zinc-800 bg-zinc-950/70' : 'border-slate-200 bg-slate-50/70'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className={`text-xs font-semibold flex items-center gap-1.5 ${dark ? 'text-white' : 'text-slate-900'}`}>
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            Virtual Try-On Overlay PNG (Optional)
          </p>
          <p className={`text-[11px] ${dark ? 'text-zinc-400' : 'text-slate-500'}`}>
            Transparent PNG cutout enables the live camera &amp; AI &ldquo;Try On&rdquo; button.
          </p>
        </div>

        <select
          value={tryOnType}
          onChange={(e) => onChangeType(e.target.value as TryOnType)}
          aria-label="Try-on garment placement type"
          className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
            dark
              ? 'bg-zinc-900 border-zinc-700 text-white'
              : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          <option value="upper">Upper Body (Shirt/Hoodie/Kurta)</option>
          <option value="lower">Lower Body (Jeans/Trousers)</option>
          <option value="full">Full Body (Dress/Abaya)</option>
        </select>
      </div>

      {/* Auto-Remove Background Controls */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className={`inline-flex items-center gap-1.5 cursor-pointer ${dark ? 'text-zinc-300' : 'text-slate-700'}`}>
          <input
            type="checkbox"
            checked={autoRemoveBg}
            onChange={(e) => setAutoRemoveBg(e.target.checked)}
            className="accent-emerald-600"
          />
          <Eraser className="w-3.5 h-3.5 text-emerald-500" />
          Auto-remove studio background
        </label>

        {autoRemoveBg && (
          <label className={`inline-flex items-center gap-2 ${dark ? 'text-zinc-400' : 'text-slate-500'}`}>
            <span>Tolerance:</span>
            <input
              type="range"
              min="15"
              max="85"
              value={tolerance}
              onChange={(e) => setTolerance(Number(e.target.value))}
              className="w-20 accent-emerald-600"
            />
          </label>
        )}

        <label
          className={`ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            busy
              ? 'opacity-50 pointer-events-none bg-zinc-700 text-zinc-300'
              : 'bg-emerald-700 hover:bg-emerald-600 text-white'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          {busy ? 'Processing PNG...' : 'Upload Cutout / Photo'}
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              onChangeImage(preset.url);
              onChangeType(preset.type);
            }}
            className={`px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer ${
              value === preset.url
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : dark
                  ? 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-400'
            }`}
          >
            + {preset.label} PNG
          </button>
        ))}
      </div>

      {/* URL & Preview */}
      <div className="flex items-center gap-3">
        {value && (
          <div className="relative w-16 h-20 rounded-lg overflow-hidden border border-stone-300 dark:border-zinc-700 checkerboard-bg shrink-0 flex items-center justify-center">
            <img src={value} alt="Try-On PNG preview" className="max-w-full max-h-full object-contain" />
            <button
              type="button"
              onClick={() => onChangeImage('')}
              aria-label="Clear try-on PNG"
              className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/75 text-white hover:bg-red-600 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
        <input
          type="text"
          value={value}
          onChange={(e) => onChangeImage(e.target.value)}
          placeholder="Or paste transparent .png path/URL (e.g., /tryon/kurta.png)"
          className={`flex-1 px-3 py-2 rounded-xl border text-xs focus:outline-none ${
            dark
              ? 'bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-500 focus:border-indigo-500'
              : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-sky-500'
          }`}
        />
      </div>
    </div>
  );
}
