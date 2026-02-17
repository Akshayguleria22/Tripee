import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Sparkles } from 'lucide-react';
import {
  Input, Select, Tag, Card, Empty, Spin, Typography, Tooltip, Rate,
} from 'antd';
import {
  EnvironmentOutlined, StarFilled, GlobalOutlined, DollarOutlined,
} from '@ant-design/icons';
import { placeAPI, aiAPI, tripAPI } from '../services/api';
import { handleApiResponse, toastError } from '../utils/apiHelpers';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../context/AuthContext';
import PageTransition from '../components/layout/PageTransition';
import { CulturalContextModal } from '../components/ui';
import AddToTripModal from '../components/trip/AddToTripModal';

const { Text } = Typography;

/* ── place type chips (must match Place.schema.type enum) ── */
const PLACE_TYPES = [
  { value: 'all',             label: 'All' },
  { value: 'museum',          label: 'Museums' },
  { value: 'gallery',         label: 'Galleries' },
  { value: 'monument',        label: 'Monuments' },
  { value: 'historical_site', label: 'Historical Sites' },
  { value: 'park',            label: 'Parks' },
  { value: 'landmark',        label: 'Landmarks' },
  { value: 'other',           label: 'Other' },
];

const PAGE_SIZE = 18;

const Places = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  /* ---------- filter state ---------- */
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const [placeType, setPlaceType]     = useState(searchParams.get('type') || 'all');

  /* ---------- data state ---------- */
  const [places, setPlaces]           = useState([]);
  const [loading, setLoading]         = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError]             = useState(null);
  const [page, setPage]               = useState(1);
  const [hasMore, setHasMore]         = useState(false);
  const [total, setTotal]             = useState(0);

  const debouncedSearch = useDebounce(searchInput, 400);
  const observerRef = useRef(null);
  const bottomRef   = useRef(null);

  /* ---------- sync URL ---------- */
  useEffect(() => {
    const params = {};
    if (debouncedSearch)       params.q    = debouncedSearch;
    if (placeType !== 'all')   params.type = placeType;
    setSearchParams(params, { replace: true });
  }, [debouncedSearch, placeType, setSearchParams]);

  /* ---------- fetch ---------- */
  const fetchPlaces = useCallback(async (pageNum = 1, append = false) => {
    try {
      if (pageNum === 1) { setLoading(true); setError(null); }
      else setLoadingMore(true);

      const params = { page: pageNum, limit: PAGE_SIZE };
      if (debouncedSearch)     params.search = debouncedSearch;
      if (placeType !== 'all') params.type   = placeType;

      const res  = await placeAPI.getAll(params);
      const data = handleApiResponse(res);
      const list       = data?.places || [];
      const pagination = data?.pagination || {};

      setPlaces(prev => append ? [...prev, ...list] : list);
      setTotal(pagination.total ?? list.length);
      setHasMore(pageNum < (pagination.pages ?? 1));
      setPage(pageNum);
    } catch (err) {
      setError('Failed to load places');
      toastError(err, 'Failed to load places');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [debouncedSearch, placeType]);

  useEffect(() => { fetchPlaces(1, false); }, [fetchPlaces]);

  /* ---------- "Add to Trip" modal state ---------- */
  const [tripModalOpen, setTripModalOpen] = useState(false);
  const [tripModalItem, setTripModalItem] = useState(null);

  const openAddToTrip = (place) => {
    setTripModalItem({
      type: 'place',
      referenceId: place._id,
      name: place.name,
      description: place.description,
    });
    setTripModalOpen(true);
  };

  /* ---------- AI Cultural Context modal state ---------- */
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiLoading, setAiLoading]     = useState(false);
  const [aiData, setAiData]           = useState(null);
  const [aiError, setAiError]         = useState(null);
  const [aiItemName, setAiItemName]   = useState('');

  const openAiContext = async (place) => {
    setAiItemName(place.name);
    setAiData(null);
    setAiError(null);
    setAiModalOpen(true);
    setAiLoading(true);
    try {
      const res = await aiAPI.getCulturalContext({
        name: place.name,
        type: 'place',
        description: place.description || place.type || '',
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

  /* ---------- infinite scroll ---------- */
  useEffect(() => {
    if (observerRef.current) observerRef.current.disconnect();

    observerRef.current = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasMore && !loading && !loadingMore) {
          fetchPlaces(page + 1, true);
        }
      },
      { threshold: 0.1 },
    );

    if (bottomRef.current) observerRef.current.observe(bottomRef.current);
    return () => observerRef.current?.disconnect();
  }, [hasMore, loading, loadingMore, page, fetchPlaces]);

  /* ---------- trip-contextual filter ---------- */
  const [tripFilter, setTripFilter]     = useState('all');
  const [userTrips, setUserTrips]       = useState([]);
  const [tripDestinations, setTripDest] = useState([]);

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

  const displayedPlaces = tripDestinations.length > 0
    ? places.filter(p => {
        const loc = `${p.city || ''} ${p.country || ''} ${p.name || ''}`.toLowerCase();
        return tripDestinations.some(d => loc.includes(d));
      })
    : places;

  /* ---------- render ---------- */
  return (
    <PageTransition>
      {/* Hero */}
      <section className="relative -mt-20 h-72 flex items-end overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1564399579883-451a5d44ec08?q=80&w=2000&auto=format&fit=crop"
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/60 to-transparent" />
        <div className="relative z-10 max-w-7xl mx-auto px-6 pb-8 w-full">
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text)]">
            Discover{' '}
            <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">
              Places
            </span>
          </h1>
          <p className="text-[var(--text-secondary)] mt-1">Museums, landmarks, and cultural spots</p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 mt-8 space-y-6">
        {/* Search + Trip filter */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center flex-wrap">
          <Input.Search
            placeholder="Search places..."
            allowClear
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            onSearch={val => setSearchInput(val)}
            style={{ maxWidth: 360 }}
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

        {/* Type chips */}
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {PLACE_TYPES.map(t => (
            <Tag
              key={t.value}
              className="cursor-pointer text-sm px-3 py-1 select-none"
              color={placeType === t.value ? 'blue' : undefined}
              onClick={() => setPlaceType(t.value)}
              style={{ borderRadius: 20, fontSize: 13, lineHeight: '24px' }}
            >
              {t.label}
            </Tag>
          ))}
        </div>

        {/* Count */}
        {!loading && !error && (
          <Text type="secondary" style={{ fontSize: 13 }}>
            {displayedPlaces.length}{tripDestinations.length > 0 ? ` of ${total}` : ''} place{displayedPlaces.length !== 1 ? 's' : ''} found
            {tripDestinations.length > 0 && <Tag color="purple" style={{ marginLeft: 8 }}>Trip filtered</Tag>}
          </Text>
        )}

        {/* Error */}
        {error && !loading && (
          <Card style={{ background: 'var(--card)', borderColor: 'var(--glass-border)', textAlign: 'center', padding: '40px 0' }}>
            <Empty description={<Text style={{ color: 'var(--text)' }}>{error}</Text>} />
            <button
              onClick={() => fetchPlaces(1, false)}
              className="mt-4 px-5 py-2 text-sm font-medium bg-[var(--primary)] text-white rounded-xl hover:opacity-90 transition-opacity"
            >
              Try Again
            </button>
          </Card>
        )}

        {/* Grid */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <Card key={i} loading style={{ background: 'var(--card)', borderColor: 'var(--glass-border)', borderRadius: 16 }}>
                <Card.Meta title="Loading..." description="..." />
              </Card>
            ))}
          </div>
        ) : !error && displayedPlaces.length === 0 ? (
          <Card style={{ background: 'var(--card)', borderColor: 'var(--glass-border)', textAlign: 'center', padding: '40px 0' }}>
            <Empty description={<Text style={{ color: 'var(--text)' }}>No places found</Text>} />
            {(debouncedSearch || placeType !== 'all' || tripDestinations.length > 0) && (
              <button
                onClick={() => { setSearchInput(''); setPlaceType('all'); setTripFilter('all'); }}
                className="mt-4 px-5 py-2 text-sm font-medium bg-[var(--glass-bg)] border border-[var(--glass-border)] rounded-xl text-[var(--text-secondary)] hover:border-[var(--primary)]/40 transition-all"
              >
                Clear Filters
              </button>
            )}
          </Card>
        ) : !error && (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <AnimatePresence>
                {displayedPlaces.map((p, i) => (
                  <motion.div
                    key={p._id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ delay: (i % PAGE_SIZE) * 0.04 }}
                    className="relative group/card"
                  >
                    <Card
                      hoverable
                      onClick={() => navigate(`/places/${p._id}`)}
                      cover={
                        p.images?.[0] && (
                          <div className="relative h-44 overflow-hidden">
                            <img
                              src={p.images[0]}
                              alt={p.name}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-110"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                          </div>
                        )
                      }
                      style={{
                        background: 'var(--card)',
                        borderColor: 'var(--glass-border)',
                        borderRadius: 16,
                        overflow: 'hidden',
                      }}
                      styles={{ body: { padding: '12px 16px 16px' } }}
                    >
                      {/* Type badge */}
                      <Tag color="blue" className="capitalize mb-2" style={{ borderRadius: 12 }}>
                        {p.type?.replaceAll('_', ' ') || 'Place'}
                      </Tag>

                      <Card.Meta
                        title={
                          <span style={{ color: 'var(--text)', fontSize: 16 }} className="line-clamp-1">
                            {p.name}
                          </span>
                        }
                        description={
                          <div className="space-y-2">
                            {p.description && (
                              <Text style={{ color: 'var(--text-muted)', fontSize: 13 }} className="line-clamp-2 block">
                                {p.description}
                              </Text>
                            )}

                            {/* Location + Rating */}
                            <div className="flex items-center justify-between">
                              <span className="flex items-center gap-1 text-sm min-w-0" style={{ color: 'var(--text-secondary)' }}>
                                <EnvironmentOutlined style={{ color: 'var(--primary)' }} />
                                <span className="truncate">{p.city || '—'}{p.country ? `, ${p.country}` : ''}</span>
                              </span>
                              {p.rating?.average > 0 && (
                                <span className="flex items-center gap-1 text-amber-400 text-sm font-medium shrink-0">
                                  <StarFilled style={{ fontSize: 13 }} />
                                  {Number(p.rating.average).toFixed(1)}
                                  {p.rating.count > 0 && (
                                    <Text type="secondary" style={{ fontSize: 11 }}>({p.rating.count})</Text>
                                  )}
                                </span>
                              )}
                            </div>

                            {/* Extras */}
                            <div className="flex items-center gap-2 flex-wrap">
                              {p.admission?.isFree && (
                                <Tag color="green" style={{ fontSize: 11, borderRadius: 8 }}>Free Entry</Tag>
                              )}
                              {p.contact?.website && (
                                <a
                                  href={p.contact.website}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={e => e.stopPropagation()}
                                  className="text-[var(--primary)] text-xs hover:underline flex items-center gap-1"
                                >
                                  <GlobalOutlined style={{ fontSize: 11 }} /> Website
                                </a>
                              )}
                              {p.amenities?.slice(0, 3).map(a => (
                                <Tag key={a} className="capitalize" style={{ fontSize: 10, borderRadius: 6 }}>
                                  {a.replaceAll('_', ' ')}
                                </Tag>
                              ))}
                            </div>
                          </div>
                        }
                      />
                    </Card>

                    {/* Floating action buttons */}
                    <Tooltip title="Add to trip">
                      <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={(e) => { e.stopPropagation(); openAddToTrip(p); }}
                        className="absolute bottom-3 right-3 z-10 p-2 rounded-full bg-[var(--primary)] text-white shadow-lg opacity-0 group-hover/card:opacity-100 transition-opacity duration-200"
                      >
                        <Plus size={16} />
                      </motion.button>
                    </Tooltip>
                    <Tooltip title="AI Cultural Context">
                      <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={(e) => { e.stopPropagation(); openAiContext(p); }}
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

            {!hasMore && places.length > 0 && (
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

export default Places;
