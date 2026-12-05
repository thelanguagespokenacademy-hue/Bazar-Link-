import { Truck } from 'lucide-react';

interface TryOnDeliveryToggleProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  dark?: boolean;
}

export function TryOnDeliveryToggle({
  checked,
  onChange,
  dark = false,
}: TryOnDeliveryToggleProps) {
  return (
    <label
      className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
        checked
          ? dark
            ? 'border-emerald-500/50 bg-emerald-950/30'
            : 'border-emerald-300 bg-emerald-50/70'
          : dark
            ? 'border-zinc-800 bg-zinc-950/70'
            : 'border-slate-200 bg-slate-50/70'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
            checked
              ? 'bg-emerald-600 text-white'
              : dark
                ? 'bg-zinc-800 text-zinc-400'
                : 'bg-slate-200 text-slate-600'
          }`}
        >
          <Truck className="w-4 h-4" />
        </div>
        <div>
          <p className={`text-xs font-semibold ${dark ? 'text-white' : 'text-slate-900'}`}>
            Try on Delivery Time
          </p>
          <p className={`text-[11px] leading-relaxed mt-0.5 ${dark ? 'text-zinc-400' : 'text-slate-500'}`}>
            Allows buyers to add this item to their Shopping Bag with the &ldquo;Try on Delivery Time&rdquo;
            tag so the rider waits briefly for doorstep fitting.
          </p>
        </div>
      </div>

      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-label="Enable Try on Delivery Time"
        className="w-4 h-4 mt-1 accent-emerald-600 shrink-0 cursor-pointer"
      />
    </label>
  );
}
