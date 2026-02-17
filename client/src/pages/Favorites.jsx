import { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Trash2, SearchX } from 'lucide-react';
import toast from 'react-hot-toast';
import { artifactAPI } from '../services/api';
import { handleApiResponse, toastError } from '../utils/apiHelpers';
import PageTransition from '../components/layout/PageTransition';
import { GlassCard, Button, LoadingSkeleton, DestinationCard } from '../components/ui';

const FAVORITES_KEY = 'favoriteArtifactIds';
const readFavoriteIds = () => { try { const p = JSON.parse(localStorage.getItem(FAVORITES_KEY)); return Array.isArray(p) ? p.filter(Boolean) : []; } catch { return []; } };
const writeFavoriteIds = (ids) => localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));

const Favorites = () => {
  const [favoriteIds, setFavoriteIds] = useState(() => readFavoriteIds());
  const [loading, setLoading] = useState(true);
  const [artifacts, setArtifacts] = useState([]);
  const [error, setError] = useState(null);
  const prevIdsRef = useRef('');

  const fetchFavorites = useCallback(async (ids) => {
    if (ids.length === 0) { setArtifacts([]); setLoading(false); return; }
    try {
      setLoading(true);
      setError(null);
      const responses = await Promise.all(
        ids.map(id =>
          artifactAPI.getById(id)
            .then(r => handleApiResponse(r))
            .catch(() => null)
        )
      );
      const valid = responses.filter(Boolean);
      // Remove IDs that no longer resolve to artifacts (deleted/404)
      const validIds = valid.map(a => a._id).filter(Boolean);
      if (validIds.length < ids.length) {
        setFavoriteIds(validIds);
        writeFavoriteIds(validIds);
      }
      setArtifacts(valid);
    } catch (err) {
      setError('Failed to load favorites');
      toastError(err, 'Failed to load favorites');
    } finally { setLoading(false); }
  }, []);

  // Fetch when favoriteIds changes (de-duplicated via string key)
  useEffect(() => {
    const key = favoriteIds.join(',');
    if (key === prevIdsRef.current && artifacts.length > 0) return;
    prevIdsRef.current = key;
    fetchFavorites(favoriteIds);
  }, [favoriteIds, fetchFavorites]); // eslint-disable-line react-hooks/exhaustive-deps

  const removeFavorite = (id) => {
    const next = favoriteIds.filter(x => x !== id);
    setFavoriteIds(next);
    writeFavoriteIds(next);
    setArtifacts(prev => prev.filter(a => a._id !== id));
    toast.success('Removed from favorites');
  };

  const clearAll = () => {
    setFavoriteIds([]);
    writeFavoriteIds([]);
    setArtifacts([]);
    toast.success('Favorites cleared');
  };

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-6 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-[var(--text)]">Favorites</h1>
            <p className="text-[var(--text-secondary)] mt-1">
              {favoriteIds.length} saved artifact{favoriteIds.length !== 1 ? 's' : ''}
            </p>
          </div>
          {favoriteIds.length > 0 && (
            <Button variant="ghost" icon={Trash2} onClick={clearAll} size="sm">Clear All</Button>
          )}
        </div>

        {/* Error */}
        {error && !loading && (
          <GlassCard className="text-center py-12" hover={false}>
            <SearchX size={40} className="mx-auto text-red-400 mb-3" />
            <p className="text-lg font-medium text-[var(--text)] mb-2">{error}</p>
            <button
              onClick={() => fetchFavorites(favoriteIds)}
              className="mt-2 px-5 py-2 text-sm font-medium bg-[var(--primary)] text-white rounded-xl hover:opacity-90 transition-opacity"
            >
              Try Again
            </button>
          </GlassCard>
        )}

        {/* Content */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            <LoadingSkeleton type="card" count={favoriteIds.length || 4} />
          </div>
        ) : !error && favoriteIds.length === 0 ? (
          <GlassCard className="text-center py-16" hover={false}>
            <Heart size={48} className="mx-auto text-[var(--text-muted)] mb-4" />
            <p className="text-lg font-medium text-[var(--text)]">No favorites yet</p>
            <p className="text-sm text-[var(--text-muted)] mt-1 mb-6">
              Tap the heart on any artifact to save it here
            </p>
            <Link to="/explore">
              <Button>Explore Artifacts</Button>
            </Link>
          </GlassCard>
        ) : !error && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            <AnimatePresence>
              {artifacts.map((a, i) => (
                <DestinationCard
                  key={a._id}
                  id={a._id}
                  image={a.images?.[0]?.thumbnailUrl || a.images?.[0]?.url}
                  title={a.title}
                  location={a.place?.name || a.originCountry || 'Unknown'}
                  rating={a.averageRating}
                  era={a.era || a.yearCreated}
                  category={a.category}
                  isFavorite
                  onToggleFavorite={removeFavorite}
                  index={i}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </PageTransition>
  );
};

export default Favorites;
