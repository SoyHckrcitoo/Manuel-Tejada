import { Disc3 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface ArtworkImageProps {
  src: string | null | undefined;
  alt: string;
  title: string;
  className?: string;
  priority?: boolean;
}

export function ArtworkImage({
  src,
  alt,
  title,
  className = 'w-full h-full object-cover',
  priority = false,
}: ArtworkImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full flex flex-col items-center justify-center bg-[#121216] border border-white/10 p-4 text-center"
      >
        <Disc3 className="w-7 h-7 text-[#D92B2B] mb-2" aria-hidden="true" />
        <span className="font-mono-tabular text-xs text-[#9898A2] line-clamp-2">
          {title}
        </span>
      </div>
    );
  }

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`${className} transition-opacity duration-300 ease-out ${
        loaded || priority ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
}
