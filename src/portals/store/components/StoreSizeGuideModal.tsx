import { Ruler, X } from 'lucide-react';

interface StoreSizeGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const ADULT_ROWS = [
  { size: 'XS', chest: '34–36"', waist: '28–29"', length: '26.5"' },
  { size: 'S', chest: '36–38"', waist: '30–31"', length: '27.5"' },
  { size: 'M', chest: '38–40"', waist: '32–33"', length: '28.5"' },
  { size: 'L', chest: '41–43"', waist: '34–35"', length: '29.5"' },
  { size: 'XL', chest: '44–46"', waist: '36–38"', length: '30.5"' },
  { size: 'XXL', chest: '47–49"', waist: '39–41"', length: '31.5"' },
];

const KIDS_ROWS = [
  { size: '2-3Y', age: '2–3 yrs', height: '92–98 cm', chest: '21"' },
  { size: '4-5Y', age: '4–5 yrs', height: '104–110 cm', chest: '23"' },
  { size: '6-7Y', age: '6–7 yrs', height: '116–122 cm', chest: '25"' },
  { size: '8-9Y', age: '8–9 yrs', height: '128–134 cm', chest: '27"' },
  { size: '10-12Y', age: '10–12 yrs', height: '140–152 cm', chest: '29"' },
  { size: '13-14Y', age: '13–14 yrs', height: '158–164 cm', chest: '32"' },
];

export function StoreSizeGuideModal({ open, onClose }: StoreSizeGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Size Guide"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 p-5 sm:p-6 shadow-2xl max-h-[88vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Ruler className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
              Garment Size Guide
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close size guide"
            className="w-10 h-10 rounded-xl text-zinc-500 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Adults (Men / Women / Unisex)
          </p>
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-stone-50 dark:bg-zinc-800/70 text-zinc-600 dark:text-zinc-300">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Size</th>
                  <th className="py-2.5 px-3 font-semibold">Chest</th>
                  <th className="py-2.5 px-3 font-semibold">Waist</th>
                  <th className="py-2.5 px-3 font-semibold">Length</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800 text-zinc-800 dark:text-zinc-200">
                {ADULT_ROWS.map((row) => (
                  <tr key={row.size}>
                    <td className="py-2 px-3 font-bold text-emerald-700 dark:text-emerald-400">
                      {row.size}
                    </td>
                    <td className="py-2 px-3">{row.chest}</td>
                    <td className="py-2 px-3">{row.waist}</td>
                    <td className="py-2 px-3">{row.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Kids &amp; Juniors
          </p>
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-stone-50 dark:bg-zinc-800/70 text-zinc-600 dark:text-zinc-300">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Size</th>
                  <th className="py-2.5 px-3 font-semibold">Age</th>
                  <th className="py-2.5 px-3 font-semibold">Height</th>
                  <th className="py-2.5 px-3 font-semibold">Chest</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800 text-zinc-800 dark:text-zinc-200">
                {KIDS_ROWS.map((row) => (
                  <tr key={row.size}>
                    <td className="py-2 px-3 font-bold text-emerald-700 dark:text-emerald-400">
                      {row.size}
                    </td>
                    <td className="py-2 px-3">{row.age}</td>
                    <td className="py-2 px-3">{row.height}</td>
                    <td className="py-2 px-3">{row.chest}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
