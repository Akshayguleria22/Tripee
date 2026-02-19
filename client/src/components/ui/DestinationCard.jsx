import { useState, useEffect, memo } from 'react';
import { motion } from 'framer-motion';
import { Heart, MapPin, Star } from 'lucide-react';
import { cardHover, fadeUpDelayed } from '../../utils/motion';

const DEFAULT_CARD_IMAGE = 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400&q=75';

const normalizeCardImage = (value) => {
  if (typeof value !== 'string') return null;
  let candidate = value.trim();
  if (!candidate) return null;
  if (candidate.startsWith('//')) candidate = `https:${candidate}`;
  if (!/^https?:\/\//i.test(candidate)) return null;
  return candidate;
};

const DestinationCard = memo(function DestinationCard({
  id,
  image,
  title,
  location,
  rating,
  era,
  category,
  isFavorite = false,
  onToggleFavorite,
  onClick,
  index = 0,
}) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgSrc, setImgSrc] = useState(() => normalizeCardImage(image) || DEFAULT_CARD_IMAGE);

  useEffect(() => {
    setImgLoaded(false);
    setImgSrc(normalizeCardImage(image) || DEFAULT_CARD_IMAGE);
  }, [image]);

  const handleImageError = () => {
    if (imgSrc !== DEFAULT_CARD_IMAGE) {
      setImgLoaded(false);
      setImgSrc(DEFAULT_CARD_IMAGE);
      return;
    }

    // Stop the skeleton pulse if the fallback image also fails.
    setImgLoaded(true);
  };

  return (
    <motion.div
      {...fadeUpDelayed(index, 0.06)}
      {...cardHover}
      className="group relative bg-[var(--card)] backdrop-blur-xl border border-[var(--glass-border)] rounded-2xl overflow-hidden shadow-[var(--shadow-card)] cursor-pointer"
      onClick={() => onClick?.(id)}
    >
      {/* Image */}
      <div className="relative h-52 overflow-hidden">
        {!imgLoaded && (
          <div className="absolute inset-0 bg-[var(--surface)] animate-pulse" />
        )}
        <img
          src={imgSrc}
          alt={title}
          loading="lazy"
          onLoad={() => setImgLoaded(true)}
          onError={handleImageError}
          className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
        />
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

        {/* Favorite button */}
        {onToggleFavorite && (
          <button
            onClick={(e) => { e.stopPropagation(); onToggleFavorite(id); }}
            className="absolute top-3 right-3 p-2 rounded-full bg-black/30 backdrop-blur-sm border border-white/10 hover:bg-black/50 transition-all z-10"
          >
            <Heart
              size={18}
              className={`transition-colors ${isFavorite ? 'fill-red-500 text-red-500' : 'text-white'}`}
            />
          </button>
        )}

        {/* Category badge */}
        {category && (
          <span className="absolute top-3 left-3 px-3 py-1 text-xs font-semibold rounded-full bg-[var(--primary)]/80 backdrop-blur-sm text-white">
            {category}
          </span>
        )}
      </div>

      {/* Info */}
      <div className="p-4 space-y-2">
        <h3 className="font-semibold text-[var(--text)] text-lg leading-tight truncate">
          {title}
        </h3>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 text-[var(--text-secondary)] text-sm">
            <MapPin size={14} className="text-[var(--primary)]" />
            <span className="truncate max-w-[140px]">{location || 'Unknown'}</span>
          </div>

          {rating > 0 && (
            <div className="flex items-center gap-1 text-amber-400 text-sm font-medium">
              <Star size={14} className="fill-amber-400" />
              {Number(rating).toFixed(1)}
            </div>
          )}
        </div>

        {era && (
          <span className="inline-block px-2.5 py-0.5 text-xs font-medium rounded-lg bg-[var(--glass-bg)] text-[var(--text-muted)] border border-[var(--glass-border)]">
            {era}
          </span>
        )}
      </div>
    </motion.div>
  );
});

export default DestinationCard;
