import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Upload, Search, ImageIcon, AlertTriangle, Sparkles, Globe, Compass, Landmark, MapPin, Binoculars, Star, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { imageAPI } from '../services/api';
import { handleApiResponse, toastError } from '../utils/apiHelpers';
import PageTransition from '../components/layout/PageTransition';
import { GlassCard, Button, LoadingSkeleton, DestinationCard, FloatingDecorations } from '../components/ui';
import { fadeUpInView, cardHoverLift } from '../utils/motion';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const resolveArtifactImage = (artifact) => {
  const candidates = [
    artifact?.imageUrl,
    artifact?.images?.[0]?.thumbnailUrl,
    artifact?.images?.[0]?.url,
  ];

  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    let value = candidate.trim();
    if (!value) continue;
    if (value.startsWith('//')) value = `https:${value}`;
    if (/^https?:\/\//i.test(value)) return value;
  }

  return null;
};

const confidenceColor = (pct) => {
  if (pct >= 80) return 'text-emerald-400 bg-emerald-400/20';
  if (pct >= 50) return 'text-amber-400 bg-amber-400/20';
  return 'text-red-400 bg-red-400/20';
};

/* Fun fact card shown while idle */
const FUN_FACTS = [
  { emoji: '🏛️', text: 'The Colosseum could hold up to 80,000 spectators!', category: 'Architecture' },
  { emoji: '🗿', text: 'Easter Island heads actually have full bodies buried underground.', category: 'Sculpture' },
  { emoji: '🎨', text: 'The Mona Lisa has no visible eyebrows — they were common in Renaissance fashion.', category: 'Painting' },
  { emoji: '⛩️', text: 'There are over 80,000 shrines in Japan, many hidden in forests.', category: 'Heritage' },
  { emoji: '🕌', text: 'The Taj Mahal changes color throughout the day — pink at dawn, white at noon, golden at dusk.', category: 'Monument' },
  { emoji: '🏺', text: 'The Rosetta Stone was the key to deciphering Egyptian hieroglyphics.', category: 'Artifact' },
];

const VisualSearch = () => {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState(null);
  const [factIdx, setFactIdx] = useState(0);
  const [fallbackNote, setFallbackNote] = useState(null);

  // Rotate fun facts
  useEffect(() => {
    const interval = setInterval(() => {
      setFactIdx(prev => (prev + 1) % FUN_FACTS.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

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
    setFallbackNote(null);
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
      setFallbackNote(null);
      const fd = new FormData();
      fd.append('image', file);
      const r = await imageAPI.search(fd);
      const data = handleApiResponse(r);
      setResults(data?.results || []);
      setFallbackNote(typeof data?.note === 'string' ? data.note : null);
      setSearched(true);
      if ((data?.results || []).length === 0) {
        toast('No matching artifacts found', { icon: '🔍' });
      }
    } catch (err) {
      const msg = err?.response?.status === 503 || err?.message?.includes('ECONNREFUSED')
        ? 'Visual search service is currently unavailable. Please try again later.'
        : 'Visual search failed';
      setError(msg);
      setFallbackNote(null);
      toastError(err, msg);
      setSearched(true);
    } finally { setLoading(false); }
  };

  const currentFact = FUN_FACTS[factIdx];

  return (
    <PageTransition>
      {/* Hero */}
      <section className="relative -mt-20 h-80 flex items-end overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1580136579312-94651dfd596d?q=80&w=2000&auto=format&fit=crop"
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/60 to-transparent" />
        <FloatingDecorations variant="visual" />
        <div className="relative z-10 max-w-7xl mx-auto px-6 pb-8 w-full">
          <motion.div {...fadeUpInView()}>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/20 text-pink-400 text-sm font-medium mb-3">
              <Camera size={14} /> AI-Powered
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text)]">
              Visual{' '}
              <span className="bg-gradient-to-r from-pink-500 to-purple-500 bg-clip-text text-transparent">
                Search
              </span>
            </h1>
            <p className="text-[var(--text-secondary)] mt-1">Upload an image to find similar artifacts using AI</p>
          </motion.div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 mt-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left column — Upload + Results */}
          <div className="lg:col-span-2 space-y-8">
            {/* Upload area */}
            <motion.div {...fadeUpInView()}>
              <GlassCard hover={false} className="relative overflow-hidden">
                {/* Decorative corner icons */}
                <div className="absolute top-3 right-3 opacity-10">
                  <Camera size={40} className="text-pink-400" />
                </div>

                <div className="flex items-center gap-2 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 to-purple-500 flex items-center justify-center">
                    <Upload size={20} className="text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-[var(--text)]">Upload Image</h2>
                    <p className="text-xs text-[var(--text-muted)]">Our AI will find matching cultural artifacts</p>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    className={`relative border-2 border-dashed rounded-2xl transition-all duration-300
                      ${dragOver
                        ? 'border-pink-500 bg-pink-500/10 scale-[1.01]'
                        : 'border-[var(--glass-border)] hover:border-pink-500/50'}`}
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
                        {/* Scanning overlay when loading */}
                        {loading && (
                          <motion.div
                            className="absolute inset-0 rounded-xl overflow-hidden"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                          >
                            <motion.div
                              className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-pink-500 to-transparent"
                              animate={{ top: ['0%', '100%', '0%'] }}
                              transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
                            />
                          </motion.div>
                        )}
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center py-16 cursor-pointer">
                          <motion.div
                            className="w-20 h-20 rounded-3xl bg-gradient-to-br from-pink-500 to-purple-500 flex items-center justify-center mb-4 shadow-lg"
                            animate={{ rotate: [0, 5, -5, 0] }}
                            transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
                          >
                            <Upload size={32} className="text-white" />
                          </motion.div>
                          <p className="text-[var(--text)] font-medium text-lg">Drop an image here or click to browse</p>
                          <p className="text-sm text-[var(--text-muted)] mt-1">Supports JPG, PNG, WebP (max 10 MB)</p>
                          <div className="flex gap-3 mt-4">
                            {['📸 Photo', '🖼️ Art', '🏛️ Architecture'].map(tag => (
                              <span key={tag} className="text-xs px-2.5 py-1 rounded-full bg-[var(--glass-bg)] border border-[var(--glass-border)] text-[var(--text-muted)]">
                                {tag}
                              </span>
                            ))}
                          </div>
                        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => onFile(e.target.files?.[0])} className="hidden" />
                      </label>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <Button type="submit" icon={Search} loading={loading} disabled={!file || loading}>
                      {loading ? 'Searching…' : 'Search Artifacts'}
                    </Button>
                    {file && (
                      <motion.span
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="text-sm text-[var(--text-muted)] truncate flex items-center gap-1"
                      >
                        <ImageIcon size={14} /> {file.name}
                      </motion.span>
                    )}
                  </div>
                </form>
              </GlassCard>
            </motion.div>

            {/* Error state */}
            {error && !loading && (
              <motion.div {...fadeUpInView()}>
                <GlassCard className="text-center py-10" hover={false}>
                  <AlertTriangle size={40} className="mx-auto text-amber-400 mb-3" />
                  <p className="text-lg font-medium text-[var(--text)] mb-2">{error}</p>
                  <p className="text-sm text-[var(--text-muted)] mb-4">Make sure the ML service is running on port 8000</p>
                  <Button size="sm" onClick={handleSubmit}>Retry</Button>
                </GlassCard>
              </motion.div>
            )}

            {/* Loading state */}
            {loading && (
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-4 rounded-2xl border border-pink-500/20 bg-pink-500/5">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 2, ease: 'linear' }}
                  >
                    <Sparkles size={20} className="text-pink-400" />
                  </motion.div>
                  <div>
                    <p className="text-sm font-medium text-[var(--text)]">AI is analyzing your image...</p>
                    <p className="text-xs text-[var(--text-muted)]">Comparing with {'>'}10,000 cultural artifacts</p>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  <LoadingSkeleton type="card" count={3} />
                </div>
              </div>
            )}

            {/* Results */}
            {!loading && !error && results.length > 0 && (
              <motion.div {...fadeUpInView()}>
                <div className="flex items-center gap-2 mb-4">
                  <Zap size={18} className="text-amber-400" />
                  <p className="text-sm font-semibold text-[var(--text)]">
                    {results.length} match{results.length !== 1 ? 'es' : ''} found
                  </p>
                </div>
                {fallbackNote && (
                  <div className="mb-4 px-3 py-2 rounded-xl border border-sky-500/30 bg-sky-500/10 text-xs text-sky-200">
                    {fallbackNote}
                  </div>
                )}
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  <AnimatePresence>
                    {results.map((r, i) => {
                      const a = r.artifact;
                      if (!a) return null;
                      const image = resolveArtifactImage(a);
                      const pct = !r.fallback && typeof r.similarity === 'number' && Number.isFinite(r.similarity) && r.similarity > 0
                        ? Math.min(100, Math.max(0, r.similarity * 100))
                        : null;
                      return (
                        <motion.div
                          key={a._id}
                          initial={{ opacity: 0, y: 15 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.06 }}
                          className="relative"
                          {...cardHoverLift}
                        >
                          <DestinationCard
                            id={a._id}
                            image={image}
                            title={a.title}
                            location={a.place?.name || a.originCountry || 'Unknown'}
                            rating={a.averageRating}
                            era={a.era || a.yearCreated}
                            category={a.category}
                            index={i}
                          />
                          {pct !== null && (
                            <span
                              className={`absolute top-3 right-3 z-10 text-xs font-mono font-bold px-2.5 py-1 rounded-full backdrop-blur-sm ${confidenceColor(pct)}`}
                            >
                              {pct.toFixed(1)}% match
                            </span>
                          )}
                          {pct === null && r.fallback && (
                            <span className="absolute top-3 right-3 z-10 text-xs font-semibold px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30">
                              Popular pick
                            </span>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}

            {/* Empty results */}
            {!loading && !error && searched && results.length === 0 && (
              <GlassCard className="text-center py-12" hover={false}>
                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{ repeat: Infinity, duration: 3 }}
                >
                  <ImageIcon size={48} className="mx-auto text-[var(--text-muted)] mb-3" />
                </motion.div>
                <p className="text-lg font-medium text-[var(--text)]">No matching artifacts</p>
                <p className="text-sm text-[var(--text-muted)] mt-1">Try a different image — the AI works best with clear, well-lit photos</p>
              </GlassCard>
            )}
          </div>

          {/* Right sidebar */}
          <div className="lg:block">
            <div className="lg:sticky lg:top-24 space-y-6">
              {/* How it works */}
              <motion.div {...fadeUpInView(0.1)}>
                <GlassCard hover={false} className="relative overflow-hidden">
                  <div className="absolute top-2 right-2 opacity-10">
                    <Binoculars size={32} className="text-[var(--accent)]" />
                  </div>
                  <h3 className="text-base font-bold text-[var(--text)] mb-4 flex items-center gap-2">
                    <span className="text-lg">🔬</span> How It Works
                  </h3>
                  <div className="space-y-4">
                    {[
                      { step: '1', text: 'Upload a photo of any artifact, monument, or art piece', icon: '📤' },
                      { step: '2', text: 'Our CLIP AI model generates a visual embedding', icon: '🧠' },
                      { step: '3', text: 'We search our database for visually similar artifacts', icon: '🔍' },
                      { step: '4', text: 'Results ranked by similarity with cultural context', icon: '✨' },
                    ].map(s => (
                      <div key={s.step} className="flex items-start gap-3">
                        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center shrink-0 text-white text-xs font-bold">
                          {s.step}
                        </div>
                        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                          <span className="mr-1">{s.icon}</span> {s.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </GlassCard>
              </motion.div>

              {/* Fun fact rotator */}
              <motion.div {...fadeUpInView(0.2)}>
                <GlassCard hover={false} className="relative overflow-hidden">
                  <div className="absolute -bottom-4 -right-4 opacity-10">
                    <Globe size={60} className="text-[var(--primary)]" />
                  </div>
                  <h3 className="text-base font-bold text-[var(--text)] mb-3 flex items-center gap-2">
                    <span className="text-lg">💡</span> Did You Know?
                  </h3>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={factIdx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="min-h-[60px]"
                    >
                      <span className="text-2xl mb-2 block">{currentFact.emoji}</span>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{currentFact.text}</p>
                      <span className="text-xs text-[var(--primary)] mt-2 inline-block px-2 py-0.5 rounded-full bg-[var(--primary)]/10">
                        {currentFact.category}
                      </span>
                    </motion.div>
                  </AnimatePresence>
                </GlassCard>
              </motion.div>

              {/* Tips */}
              <motion.div {...fadeUpInView(0.3)}>
                <GlassCard hover={false}>
                  <h3 className="text-base font-bold text-[var(--text)] mb-3 flex items-center gap-2">
                    <span className="text-lg">📸</span> Photo Tips
                  </h3>
                  <div className="space-y-2.5">
                    {[
                      'Use well-lit, focused photos',
                      'Center the artifact in frame',
                      'Avoid excessive filters',
                      'Close-up shots work best',
                    ].map((tip, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                        <Star size={12} className="text-amber-400 shrink-0" />
                        {tip}
                      </div>
                    ))}
                  </div>
                </GlassCard>
              </motion.div>

              {/* Supported types */}
              <motion.div {...fadeUpInView(0.4)}>
                <div className="flex flex-wrap gap-2">
                  {['🏛️ Monuments', '🎨 Paintings', '🗿 Sculptures', '🏺 Pottery', '⚔️ Weapons', '📜 Manuscripts'].map(tag => (
                    <span key={tag} className="text-xs px-3 py-1.5 rounded-full bg-[var(--glass-bg)] border border-[var(--glass-border)] text-[var(--text-muted)]">
                      {tag}
                    </span>
                  ))}
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

export default VisualSearch;
