import { useState } from 'react';
import { Headphones, Package, Shirt, Smartphone } from 'lucide-react';

interface ProductImageProps {
  src: string;
  alt: string;
  category?: string;
  className?: string;
  dark?: boolean;
  priority?: boolean;
}

export function ProductImage({
  src,
  alt,
  category = 'Mobiles',
  className = '',
  dark = false,
  priority = false,
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    const normalized = String(category || 'Mobiles').toLowerCase();
    return (
      <div
        className={`flex flex-col items-center justify-center p-4 text-center ${
          dark
            ? 'bg-zinc-800/80 text-zinc-400'
            : 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-500 dark:text-zinc-400'
        } ${className}`}
        aria-label={alt}
      >
        {normalized.includes('mobile') ? (
          <Smartphone className="w-7 h-7 mb-1.5 opacity-75" strokeWidth={1.5} />
        ) : normalized.includes('cloth') ||
          normalized.includes('kurta') ||
          normalized.includes('hoodie') ||
          normalized.includes('jacket') ||
          normalized.includes('dress') ||
          normalized.includes('jeans') ||
          normalized.includes('shirt') ? (
          <Shirt className="w-7 h-7 mb-1.5 opacity-75" strokeWidth={1.5} />
        ) : normalized.includes('airbud') || normalized.includes('audio') ? (
          <Headphones className="w-7 h-7 mb-1.5 opacity-75" strokeWidth={1.5} />
        ) : (
          <Package className="w-7 h-7 mb-1.5 opacity-75" strokeWidth={1.5} />
        )}
        <span className="text-[11px] font-medium line-clamp-2 max-w-[160px]">{alt}</span>
      </div>
    );
  }

  const isVideo = /\.(mp4|webm)(\?|$)/i.test(src);

  if (isVideo) {
    return (
      <video
        src={src}
        muted
        playsInline
        autoPlay
        loop
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
