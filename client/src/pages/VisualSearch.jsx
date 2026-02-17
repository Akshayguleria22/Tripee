import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Upload, Search, ImageIcon, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { imageAPI } from '../services/api';
import { handleApiResponse, toastError } from '../utils/apiHelpers';
import PageTransition from '../components/layout/PageTransition';
import { GlassCard, Button, LoadingSkeleton, DestinationCard } from '../components/ui';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Returns a colour class based on similarity percentage
 * @param {number} pct 0–100
 */
const confidenceColor = (pct) => {
  if (pct >= 80) return 'text-emerald-400 bg-emerald-400/20';
  if (pct >= 50) return 'text-amber-400 bg-amber-400/20';
  return 'text-red-400 bg-red-400/20';
};

const VisualSearch = () => {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState(null);

  // Create / revoke object URL safely
  useEffect(() => {
    if (!file) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const onFile = useCallback((f) => {
    if (!f) return;
    if (!ACCEPTED_TYPES.includes(f.type)) {
      toast.error('Please select a JPG, PNG, or WebP image');
      return;
    }
    if (f.size > MAX_FILE_SIZE) {
      toast.error('Image must be under 10 MB');
      return;
    }
    setFile(f);
    setSearched(false);
    setResults([]);
    setError(null);
  }, []);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    onFile(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) { toast.error('Please choose an image'); return; }
    try {
      setLoading(true);
      setResults([]);
      setError(null);
      const fd = new FormData();
      fd.append('image', file);
      const r = await imageAPI.search(fd);
      const data = handleApiResponse(r);
      setResults(data?.results || []);
      setSearched(true);
      if ((data?.results || []).length === 0) {
        toast('No matching artifacts found', { icon: '🔍' });
      }
    } catch (err) {
      const msg = err?.response?.status === 503 || err?.message?.includes('ECONNREFUSED')
        ? 'Visual search service is currently unavailable. Please try again later.'
        : 'Visual search failed';
      setError(msg);
      toastError(err, msg);
      setSearched(true);
    } finally { setLoading(false); }
  };

  return (
    <PageTransition>
      {/* Hero */}
      <section className="relative -mt-20 h-64 flex items-end overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1580136579312-94651dfd596d?q=80&w=2000&auto=format&fit=crop"
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/60 to-transparent" />
        <div className="relative z-10 max-w-7xl mx-auto px-6 pb-8 w-full">
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text)]">
            Visual{' '}
            <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">
              Search
            </span>
          </h1>
          <p className="text-[var(--text-secondary)] mt-1">Upload an image to find similar artifacts</p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 mt-8 space-y-8">
        {/* Upload area */}
        <GlassCard hover={false}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`relative border-2 border-dashed rounded-2xl transition-all duration-300
                ${dragOver
                  ? 'border-[var(--primary)] bg-[var(--primary)]/10 scale-[1.01]'
                  : 'border-[var(--glass-border)] hover:border-[var(--primary)]/50'}`}
            >
              {previewUrl ? (
                <div className="relative">
                  <img src={previewUrl} alt="Preview" className="w-full max-h-80 object-contain rounded-xl" />
                  <div className="absolute inset-0 bg-black/30 rounded-xl opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center">
                    <label className="cursor-pointer px-4 py-2 rounded-xl bg-white/20 backdrop-blur text-white font-medium">
                      Change Image
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => onFile(e.target.files?.[0])} className="hidden" />
                    </label>
                  </div>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center py-16 cursor-pointer">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center mb-4">
                    <Upload size={28} className="text-white" />
                  </div>
                  <p className="text-[var(--text)] font-medium">Drop an image here or click to browse</p>
                  <p className="text-sm text-[var(--text-muted)] mt-1">Supports JPG, PNG, WebP (max 10 MB)</p>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => onFile(e.target.files?.[0])} className="hidden" />
                </label>
              )}
            </div>

            <div className="flex items-center gap-3">
              <Button type="submit" icon={Search} loading={loading} disabled={!file || loading}>
                {loading ? 'Searching…' : 'Search'}
              </Button>
              {file && <span className="text-sm text-[var(--text-muted)] truncate">{file.name}</span>}
            </div>
          </form>
        </GlassCard>

        {/* Error state */}
        {error && !loading && (
          <GlassCard className="text-center py-10" hover={false}>
            <AlertTriangle size={40} className="mx-auto text-amber-400 mb-3" />
            <p className="text-lg font-medium text-[var(--text)] mb-2">{error}</p>
            <Button size="sm" onClick={handleSubmit}>Retry</Button>
          </GlassCard>
        )}

        {/* Results */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            <LoadingSkeleton type="card" count={4} />
          </div>
        ) : !error && results.length > 0 ? (
          <>
            <p className="text-sm font-medium text-[var(--text-secondary)]">
              {results.length} match{results.length !== 1 ? 'es' : ''} found
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              <AnimatePresence>
                {results.map((r, i) => {
                  const a = r.artifact;
                  if (!a) return null;
                  const pct = typeof r.similarity === 'number' ? (r.similarity * 100) : null;
                  return (
                    <motion.div
                      key={a._id}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.06 }}
                      className="relative"
                    >
                      <DestinationCard
                        id={a._id}
                        image={a.images?.[0]?.thumbnailUrl || a.images?.[0]?.url}
                        title={a.title}
                        location={a.place?.name || a.originCountry || 'Unknown'}
                        rating={a.averageRating}
                        era={a.era || a.yearCreated}
                        category={a.category}
                        index={i}
                      />
                      {/* Confidence badge */}
                      {pct !== null && (
                        <span
                          className={`absolute top-3 right-3 z-10 text-xs font-mono font-bold px-2.5 py-1 rounded-full backdrop-blur-sm ${confidenceColor(pct)}`}
                        >
                          {pct.toFixed(1)}% match
                        </span>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </>
        ) : !error && searched && (
          <GlassCard className="text-center py-12" hover={false}>
            <ImageIcon size={40} className="mx-auto text-[var(--text-muted)] mb-3" />
            <p className="text-lg font-medium text-[var(--text)]">No matching artifacts</p>
            <p className="text-sm text-[var(--text-muted)] mt-1">Try a different image</p>
          </GlassCard>
        )}
      </div>
    </PageTransition>
  );
};

export default VisualSearch;
