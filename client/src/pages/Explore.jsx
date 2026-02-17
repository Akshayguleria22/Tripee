import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader, Plus, Sparkles } from 'lucide-react';
import { Input, Select, Tag, Card, Empty, Spin, Segmented, Typography, Tooltip } from 'antd';
import { SearchOutlined, HeartFilled, HeartOutlined, PlusOutlined, StarFilled, EnvironmentOutlined } from '@ant-design/icons';
import toast from 'react-hot-toast';
import { artifactAPI, aiAPI, tripAPI } from '../services/api';
import { handleApiResponse, toastError } from '../utils/apiHelpers';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../context/AuthContext';
import PageTransition from '../components/layout/PageTransition';
import { CulturalContextModal } from '../components/ui';
import AddToTripModal from '../components/trip/AddToTripModal';

const { Text } = Typography;

const FAVORITES_KEY = 'favoriteArtifactIds';
const readFavs = () => { try { const p = JSON.parse(localStorage.getItem(FAVORITES_KEY)); return Array.isArray(p) ? p : []; } catch { return []; } };
const writeFavs = (ids) => localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));

const categories = [
  'all', 'sculpture', 'painting', 'artifact', 'architecture',
  'manuscript', 'textile', 'ceramic', 'jewelry', 'weapon', 'tool',
];

const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest' },
  { value: 'createdAt:asc',  label: 'Oldest' },
  { value: 'title:asc',      label: 'A → Z' },
  { value: 'title:desc',     label: 'Z → A' },
  { value: 'averageRating:desc', label: 'Top Rated' },
];

const PAGE_SIZE = 20;

const Explore = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  /* ---------- filter state (initialised from URL) ---------- */
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const [category, setCategory]       = useState(searchParams.get('category') || 'all');
  const [sort, setSort]               = useState(searchParams.get('sort') || 'createdAt:desc');
  const [favIds, setFavIds]           = useState(() => readFavs());

  /* ---------- data state ---------- */
  const [artifacts, setArtifacts] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError]         = useState(null);
  const [page, setPage]           = useState(1);
  const [hasMore, setHasMore]     = useState(false);
  const [total, setTotal]         = useState(0);

  const debouncedSearch = useDebounce(searchInput, 400);
  const observerRef = useRef(null);
  const bottomRef   = useRef(null);

  /* ---------- sync URL query params ---------- */
  useEffect(() => {
    const params = {};
    if (debouncedSearch)           params.q = debouncedSearch;
    if (category !== 'all')        params.category = category;
    if (sort !== 'createdAt:desc') params.sort = sort;
    setSearchParams(params, { replace: true });
  }, [debouncedSearch, category, sort, setSearchParams]);

  /* ---------- fetch ---------- */
  const fetchArtifacts = useCallback(async (pageNum = 1, append = false) => {
    try {
      if (pageNum === 1) { setLoading(true); setError(null); }
      else setLoadingMore(true);

      const [sortBy, order] = sort.split(':');
      const params = { page: pageNum, limit: PAGE_SIZE, sortBy, order };
      if (debouncedSearch)    params.search   = debouncedSearch;
      if (category !== 'all') params.category = category;

      const res  = await artifactAPI.getAll(params);
      const data = handleApiResponse(res);
      const list       = data?.artifacts || [];
      const pagination = data?.pagination || {};

      setArtifacts(prev => append ? [...prev, ...list] : list);
      setTotal(pagination.total ?? list.length);
      setHasMore(pageNum < (pagination.pages ?? 1));
      setPage(pageNum);
    } catch (err) {
      setError('Failed to load artifacts');
      toastError(err, 'Failed to load artifacts');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [debouncedSearch, category, sort]);

  /* re-fetch from page 1 when filters change */
  useEffect(() => { fetchArtifacts(1, false); }, [fetchArtifacts]);

  /* ---------- infinite-scroll observer ---------- */
  useEffect(() => {
    if (observerRef.current) observerRef.current.disconnect();

    observerRef.current = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasMore && !loading && !loadingMore) {
          fetchArtifacts(page + 1, true);
        }
      },
      { threshold: 0.1 },
    );

    if (bottomRef.current) observerRef.current.observe(bottomRef.current);
    return () => observerRef.current?.disconnect();
  }, [hasMore, loading, loadingMore, page, fetchArtifacts]);

  /* ---------- favorites toggle ---------- */
  const toggleFav = (id) => {
    if (!isAuthenticated) {
      toast('Please log in to use favorites', { icon: '🔒' });
      navigate('/login?returnTo=/explore');
      return;
    }
    const removing = favIds.includes(id);
    const next = removing ? favIds.filter(x => x !== id) : [...favIds, id];
    setFavIds(next);
    writeFavs(next);
    toast.success(removing ? 'Removed from favorites' : 'Added to favorites');
  };

  /* ---------- "Add to Trip" modal state ---------- */
  const [tripModalOpen, setTripModalOpen] = useState(false);
  const [tripModalItem, setTripModalItem] = useState(null);

  const openAddToTrip = (artifact) => {
    if (!isAuthenticated) {
      toast('Please log in to add artifacts to your trip', { icon: '🔒' });
      navigate('/login?returnTo=/explore');
      return;
    }
    setTripModalItem({
      type: 'artifact',
      referenceId: artifact._id,
      name: artifact.title,
      description: artifact.description,
    });
    setTripModalOpen(true);
  };

  /* ---------- AI Cultural Context modal state ---------- */
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiLoading, setAiLoading]     = useState(false);
  const [aiData, setAiData]           = useState(null);
  const [aiError, setAiError]         = useState(null);
  const [aiItemName, setAiItemName]   = useState('');

  const openAiContext = async (artifact) => {
    setAiItemName(artifact.title);
    setAiData(null);
    setAiError(null);
    setAiModalOpen(true);
    setAiLoading(true);
    try {
      const res = await aiAPI.getCulturalContext({
        name: artifact.title,
        type: 'artifact',
        description: artifact.description || artifact.category || '',
      });
      const data = res.data?.data || res.data;
      setAiData(data);
    } catch (err) {
      setAiError('Failed to load cultural context. Please try again.');
      toastError(err, 'AI context failed');
    } finally {
      setAiLoading(false);
    }
  };

  /* ---------- trip-contextual filter ---------- */
  const [tripFilter, setTripFilter]     = useState('all');   // 'all' | tripId
  const [userTrips, setUserTrips]       = useState([]);
  const [tripDest, setTripDest] = useState([]);      // city/country list from selected trip

  useEffect(() => {
    if (!isAuthenticated) return;
    tripAPI.getAll({ limit: 50 })
      .then(r => setUserTrips((r.data?.data || r.data)?.trips || []))
      .catch(() => {});
  }, [isAuthenticated]);

  useEffect(() => {
    if (tripFilter === 'all') { setTripDest([]); return; }
    const trip = userTrips.find(t => t._id === tripFilter);
    if (trip?.destination) {
      const dests = [trip.destination.city, trip.destination.country].filter(Boolean).map(d => d.toLowerCase());
      setTripDest(dests);
    }
  }, [tripFilter, userTrips]);

  // client-side filter for trip destinations
  const displayedArtifacts = tripDest.length > 0
    ? artifacts.filter(a => {
        const loc = (a.place?.city || a.place?.name || a.originCountry || '').toLowerCase();
        return tripDest.some(d => loc.includes(d));
      })
    : artifacts;

  /* ---------- render ---------- */
  return (
    <PageTransition>
      {/* Hero */}
      <section className="relative -mt-20 h-72 flex items-end overflow-hidden">
        <img src="https://images.unsplash.com/photo-1518998053901-5348d3961a04?q=80&w=2000&auto=format&fit=crop" alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/60 to-transparent" />
        <div className="relative z-10 max-w-7xl mx-auto px-6 pb-8 w-full">
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text)]">
            Explore <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">Cultural Treasures</span>
          </h1>
          <p className="text-[var(--text-secondary)] mt-1">Discover artifacts from around the world</p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 mt-8 space-y-6">
        {/* Search + Sort + Trip Filter */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center flex-wrap">
          <Input.Search
            placeholder="Search artifacts..."
            allowClear
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            onSearch={val => setSearchInput(val)}
            style={{ maxWidth: 360 }}
            size="large"
          />
          <Select
            value={sort}
            onChange={setSort}
            options={SORT_OPTIONS}
            style={{ minWidth: 140 }}
            size="large"
          />
          {isAuthenticated && userTrips.length > 0 && (
            <Select
              value={tripFilter}
              onChange={setTripFilter}
              style={{ minWidth: 180 }}
              size="large"
              placeholder="Filter by trip"
              options={[
                { value: 'all', label: '🌍 All Places' },
                ...userTrips.map(t => ({
                  value: t._id,
                  label: `✈ ${t.title || t.destination?.city || 'Trip'}`,
                })),
              ]}
            />
          )}
        </div>

        {/* Category chips */}
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {categories.map(c => (
            <Tag
              key={c}
              className="cursor-pointer capitalize text-sm px-3 py-1 select-none"
              color={category === c ? 'blue' : undefined}
              onClick={() => setCategory(c)}
              style={{ borderRadius: 20, fontSize: 13, lineHeight: '24px' }}
            >
              {c === 'all' ? 'All' : c}
            </Tag>
          ))}
        </div>

        {/* Count */}
        {!loading && !error && (
          <Text type="secondary" style={{ fontSize: 13 }}>
            {displayedArtifacts.length}{tripDest.length > 0 ? ` of ${total}` : ''} artifact{displayedArtifacts.length !== 1 ? 's' : ''} found
            {tripDest.length > 0 && <Tag color="purple" style={{ marginLeft: 8 }}>Trip filtered</Tag>}
          </Text>
        )}

        {/* Error state */}
        {error && !loading && (
          <Card style={{ background: 'var(--card)', borderColor: 'var(--glass-border)', textAlign: 'center', padding: '40px 0' }}>
            <Empty
              description={<Text style={{ color: 'var(--text)' }}>{error}</Text>}
            />
            <button
              onClick={() => fetchArtifacts(1, false)}
              className="mt-4 px-5 py-2 text-sm font-medium bg-[var(--primary)] text-white rounded-xl hover:opacity-90 transition-opacity"
            >
              Try Again
            </button>
          </Card>
        )}

        {/* Grid */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <Card key={i} loading style={{ background: 'var(--card)', borderColor: 'var(--glass-border)', borderRadius: 16 }}>
                <Card.Meta title="Loading..." description="..." />
              </Card>
            ))}
          </div>
        ) : !error && displayedArtifacts.length === 0 ? (
          <Card style={{ background: 'var(--card)', borderColor: 'var(--glass-border)', textAlign: 'center', padding: '40px 0' }}>
            <Empty description={<Text style={{ color: 'var(--text)' }}>No artifacts found</Text>} />
            {(debouncedSearch || category !== 'all' || tripDest.length > 0) && (
              <button
                onClick={() => { setSearchInput(''); setCategory('all'); setTripFilter('all'); }}
                className="mt-4 px-5 py-2 text-sm font-medium bg-[var(--glass-bg)] border border-[var(--glass-border)] rounded-xl text-[var(--text-secondary)] hover:border-[var(--primary)]/40 transition-all"
              >
                Clear Filters
              </button>
            )}
          </Card>
        ) : !error && (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              <AnimatePresence>
                {displayedArtifacts.map((a, i) => (
                  <motion.div
                    key={a._id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ delay: (i % PAGE_SIZE) * 0.04 }}
                    className="relative group/card"
                  >
                    <Card
                      hoverable
                      onClick={() => navigate(`/explore/${a._id}`)}
                      cover={
                        <div className="relative h-52 overflow-hidden">
                          <img
                            alt={a.title}
                            src={a.imageUrl || a.images?.[0]?.thumbnailUrl || a.images?.[0]?.url || 'https://images.unsplash.com/photo-1518998053901-5348d3961a04?w=400&q=75'}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-110"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                          {a.category && (
                            <Tag color="blue" className="absolute top-3 left-3 capitalize" style={{ borderRadius: 12 }}>
                              {a.category}
                            </Tag>
                          )}
                          {/* Favorite button */}
                          {isAuthenticated && (
                            <button
                              onClick={(e) => { e.stopPropagation(); toggleFav(a._id); }}
                              className="absolute top-3 right-3 p-2 rounded-full bg-black/30 backdrop-blur-sm border border-white/10 hover:bg-black/50 transition-all z-10"
                            >
                              {favIds.includes(a._id)
                                ? <HeartFilled style={{ color: '#ef4444', fontSize: 16 }} />
                                : <HeartOutlined style={{ color: '#fff', fontSize: 16 }} />
                              }
                            </button>
                          )}
                        </div>
                      }
                      style={{
                        background: 'var(--card)',
                        borderColor: 'var(--glass-border)',
                        borderRadius: 16,
                        overflow: 'hidden',
                      }}
                      styles={{ body: { padding: '12px 16px 16px' } }}
                    >
                      <Card.Meta
                        title={
                          <span style={{ color: 'var(--text)', fontSize: 15 }} className="line-clamp-1">
                            {a.title}
                          </span>
                        }
                        description={
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="flex items-center gap-1 text-[var(--text-secondary)] text-sm">
                                <EnvironmentOutlined style={{ color: 'var(--primary)' }} />
                                <span className="truncate max-w-[140px]">{a.place?.name || a.originCountry || 'Unknown'}</span>
                              </span>
                              {a.averageRating > 0 && (
                                <span className="flex items-center gap-1 text-amber-400 text-sm font-medium">
                                  <StarFilled style={{ fontSize: 13 }} />
                                  {Number(a.averageRating).toFixed(1)}
                                </span>
                              )}
                            </div>
                            {(a.era || a.yearCreated) && (
                              <Tag style={{ borderRadius: 8, fontSize: 11 }}>
                                {a.era || a.yearCreated}
                              </Tag>
                            )}
                          </div>
                        }
                      />
                    </Card>

                    {/* Floating action buttons */}
                    {isAuthenticated && (
                      <Tooltip title="Add to trip">
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={(e) => { e.stopPropagation(); openAddToTrip(a); }}
                          className="absolute bottom-3 right-3 z-10 p-2 rounded-full bg-[var(--primary)] text-white shadow-lg opacity-0 group-hover/card:opacity-100 transition-opacity duration-200"
                        >
                          <Plus size={16} />
                        </motion.button>
                      </Tooltip>
                    )}
                    <Tooltip title="AI Cultural Context">
                      <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={(e) => { e.stopPropagation(); openAiContext(a); }}
                        className="absolute bottom-3 left-3 z-10 p-2 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg opacity-0 group-hover/card:opacity-100 transition-opacity duration-200"
                      >
                        <Sparkles size={16} />
                      </motion.button>
                    </Tooltip>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* Infinite-scroll sentinel */}
            <div ref={bottomRef} className="h-4" />

            {loadingMore && (
              <div className="flex justify-center py-6">
                <Spin size="large" />
              </div>
            )}

            {!hasMore && artifacts.length > 0 && (
              <p className="text-center text-sm text-[var(--text-muted)] py-4">You've reached the end</p>
            )}
          </>
        )}
      </div>

      {/* Add to Trip Modal */}
      <AddToTripModal
        open={tripModalOpen}
        onClose={() => setTripModalOpen(false)}
        item={tripModalItem}
      />

      {/* AI Cultural Context Modal */}
      <CulturalContextModal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        data={aiData}
        loading={aiLoading}
        error={aiError}
        itemName={aiItemName}
      />
    </PageTransition>
  );
};

export default Explore;
