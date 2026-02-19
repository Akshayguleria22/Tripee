import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader, Plus, Sparkles, Hotel, UtensilsCrossed } from 'lucide-react';
import { Input, Select, Tag, Card, Empty, Spin, Segmented, Typography, Tooltip, Switch } from 'antd';
import { SearchOutlined, HeartFilled, HeartOutlined, PlusOutlined, StarFilled, EnvironmentOutlined, FireOutlined, CompassOutlined, BulbOutlined } from '@ant-design/icons';
import toast from 'react-hot-toast';
import { artifactAPI, aiAPI, tripAPI, externalAPI } from '../services/api';
import { handleApiResponse, toastError } from '../utils/apiHelpers';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../context/AuthContext';
import { useTripContext } from '../context/TripContext';
import PageTransition from '../components/layout/PageTransition';
import { CulturalContextModal } from '../components/ui';
import AddToTripModal from '../components/trip/AddToTripModal';
import { preloadBatch } from '../utils/performance';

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

const resolveArtifactImage = (artifact) =>
  artifact?.imageUrl || artifact?.images?.[0]?.thumbnailUrl || artifact?.images?.[0]?.url || null;

const onArtifactImageError = (event) => {
  event.currentTarget.onerror = null;
  event.currentTarget.style.display = 'none';
  // Show the gradient placeholder underneath
  const placeholder = event.currentTarget.parentElement?.querySelector('.img-placeholder');
  if (placeholder) placeholder.style.display = 'flex';
};

/** Gradient placeholder when no image is available */
const ImagePlaceholder = ({ title, className = 'h-52' }) => (
  <div className={`${className} bg-gradient-to-br from-[var(--primary)]/20 via-[var(--surface)] to-[var(--accent)]/20 flex items-center justify-center`}>
    <div className="text-center px-4">
      <div className="w-12 h-12 mx-auto mb-2 rounded-full bg-[var(--primary)]/10 flex items-center justify-center">
        <Sparkles size={20} className="text-[var(--primary)]" />
      </div>
      <span className="text-xs text-[var(--text-muted)] line-clamp-2">{title}</span>
    </div>
  </div>
);

/** Compact trending sidebar card for artifacts */
const ArtifactSidebarCard = ({ artifact, idx, onClick }) => (
  <div
    onClick={onClick}
    className="flex gap-3 p-2 rounded-xl cursor-pointer hover:bg-[var(--glass-bg)] transition-colors group/trend"
  >
    <span className="text-xs font-bold text-[var(--text-muted)] w-5 text-right flex-shrink-0 mt-1">{idx + 1}</span>
    <div className="w-12 h-12 flex-shrink-0 rounded-lg overflow-hidden">
      {resolveArtifactImage(artifact) ? (
        <img src={resolveArtifactImage(artifact)} onError={onArtifactImageError} alt={artifact.title} className="w-full h-full object-cover" loading="lazy" />
      ) : (
        <ImagePlaceholder title="" className="w-full h-full" />
      )}
    </div>
    <div className="min-w-0 flex-1 flex flex-col justify-center">
      <span className="text-sm font-medium text-[var(--text)] line-clamp-1 group-hover/trend:text-[var(--primary)] transition-colors">{artifact.title}</span>
      <span className="text-xs text-[var(--text-muted)] line-clamp-1">{artifact.originCountry || artifact.era || artifact.category || ''}</span>
      {artifact.averageRating > 0 && (
        <span className="flex items-center gap-1 text-amber-400 text-[11px] mt-0.5">
          <StarFilled style={{ fontSize: 10 }} />
          {Number(artifact.averageRating).toFixed(1)}
        </span>
      )}
    </div>
  </div>
);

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
  const [useEnhancedSearch, setUseEnhancedSearch] = useState(true);

  /* ---------- trending sidebar state ---------- */
  const [trendingSidebar, setTrendingSidebar] = useState([]);
  const [trendingSidebarLoading, setTrendingSidebarLoading] = useState(false);
  const [trendingCity, setTrendingCity] = useState('');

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
      if (useEnhancedSearch || !!debouncedSearch) {
        params.useHybrid = true;
        params.enrich = true;
      }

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
  }, [debouncedSearch, category, sort, useEnhancedSearch]);

  /* re-fetch from page 1 when filters change */
  useEffect(() => { fetchArtifacts(1, false); }, [fetchArtifacts]);

  /* preload images for the current batch */
  useEffect(() => {
    if (artifacts.length > 0) preloadBatch(artifacts, resolveArtifactImage);
  }, [artifacts]);

  /* ---------- trending sidebar (reactive to search) ---------- */
  useEffect(() => {
    setTrendingSidebarLoading(true);
    const searchCity = debouncedSearch?.trim() || '';
    artifactAPI.getTrending({ limit: 10, ...(searchCity ? { search: searchCity } : {}) })
      .then(r => {
        const data = r.data?.data || r.data;
        setTrendingSidebar(data?.artifacts || []);
        setTrendingCity(data?.city || searchCity || '');
      })
      .catch(() => setTrendingSidebar([]))
      .finally(() => setTrendingSidebarLoading(false));
  }, [debouncedSearch]);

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

  /* ---------- trip-contextual sections (TripContext-powered) ---------- */
  const { activeTrip, tripMode, setTripMode } = useTripContext();
  const [tripArtifacts, setTripArtifacts] = useState([]);
  const [trendingArtifacts, setTrendingArtifacts] = useState([]);
  const [tripLoading, setTripLoading] = useState(false);
  const [trendingLoading, setTrendingLoading] = useState(false);
  // Keep the old filter for backward compatibility (manual trip picker)
  const [tripFilter, setTripFilter] = useState('all');
  const [userTrips, setUserTrips] = useState([]);
  const [tripDest, setTripDest] = useState([]);

  // Fetch artifacts related to the user's active trip destination
  useEffect(() => {
    if (!activeTrip?.destination) { setTripArtifacts([]); return; }
    const destinationQuery = [activeTrip.destination.city, activeTrip.destination.country]
      .filter(Boolean)
      .join(' ')
      .trim();
    if (!destinationQuery) return;

    setTripLoading(true);
    artifactAPI.getAll({ search: destinationQuery, limit: 8, sortBy: 'popular' })
      .then(r => {
        const data = r.data?.data || r.data;
        setTripArtifacts(data?.artifacts || []);
      })
      .catch(() => setTripArtifacts([]))
      .finally(() => setTripLoading(false));
  }, [activeTrip]);

  // Fetch trending artifacts
  useEffect(() => {
    if (!activeTrip) { setTrendingArtifacts([]); return; }
    setTrendingLoading(true);
    artifactAPI.getTrending({ limit: 8 })
      .then(r => {
        const data = r.data?.data || r.data;
        setTrendingArtifacts(data?.artifacts || []);
      })
      .catch(() => setTrendingArtifacts([]))
      .finally(() => setTrendingLoading(false));
  }, [activeTrip]);

  // When trip filter changes, update trending sidebar as well
  useEffect(() => {
    if (tripFilter === 'all') return;
    const trip = userTrips.find(t => t._id === tripFilter);
    const city = trip?.destination?.city;
    if (!city) return;
    setTrendingSidebarLoading(true);
    artifactAPI.getTrending({ limit: 10, search: city })
      .then(r => {
        const data = r.data?.data || r.data;
        setTrendingSidebar(data?.artifacts || []);
        setTrendingCity(city);
      })
      .catch(() => { })
      .finally(() => setTrendingSidebarLoading(false));
  }, [tripFilter, userTrips]);

  /* ---------- AI-powered recommendations (interest-based) ---------- */
  const [aiRecommendedArtifacts, setAiRecommendedArtifacts] = useState([]);
  const [aiRecsLoading, setAiRecsLoading] = useState(false);
  const [nearbyServices, setNearbyServices] = useState({ hotels: [], restaurants: [] });
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [loadAiRecs, setLoadAiRecs] = useState(false);
  const [loadNearbyServices, setLoadNearbyServices] = useState(false);

  // Fetch AI-recommended artifacts — works with active trip or current search query
  useEffect(() => {
    if (!loadAiRecs) { setAiRecommendedArtifacts([]); return; }

    const interests = activeTrip?.interests || activeTrip?.preferences?.interests || [];
    const destinationQuery = [activeTrip?.destination?.city, activeTrip?.destination?.country]
      .filter(Boolean)
      .join(' ')
      .trim() || debouncedSearch;

    setAiRecsLoading(true);

    const fetchRecs = interests.length > 0
      ? aiAPI.getRecommendedArtifacts({ interests, limit: 8 })
      : destinationQuery
        ? artifactAPI.getAll({
          ...(destinationQuery ? { search: destinationQuery } : {}),
          limit: 8,
          sortBy: 'popular',
          order: 'desc',
        })
        : artifactAPI.getTrending({ limit: 8 });

    fetchRecs
      .then(r => {
        const data = r.data?.data || r.data;
        setAiRecommendedArtifacts(data?.artifacts || []);
      })
      .catch(() => setAiRecommendedArtifacts([]))
      .finally(() => setAiRecsLoading(false));
  }, [activeTrip, debouncedSearch, loadAiRecs]);

  // Fetch nearby hotels & restaurants when trip mode is on and trip has coordinates
  useEffect(() => {
    if (!tripMode || !activeTrip?.destination || !loadNearbyServices) { setNearbyServices({ hotels: [], restaurants: [] }); return; }
    const { coordinates, city, country } = activeTrip.destination;
    const lat = coordinates?.lat;
    const lon = coordinates?.lon || coordinates?.lng;
    const destination = [city, country].filter(Boolean).join(', ');
    if (!lat && !destination) return;

    setNearbyLoading(true);
    externalAPI.getNearbyServices({ lat, lon, destination, radius: 5000, allowAiFallback: false })
      .then(r => {
        const data = r.data?.data || r.data;
        setNearbyServices({
          hotels: data?.hotels || [],
          restaurants: data?.restaurants || [],
        });
      })
      .catch(() => setNearbyServices({ hotels: [], restaurants: [] }))
      .finally(() => setNearbyLoading(false));
  }, [tripMode, activeTrip, loadNearbyServices]);

  useEffect(() => {
    if (!tripMode) {
      setLoadAiRecs(false);
      setLoadNearbyServices(false);
      setAiRecommendedArtifacts([]);
      setNearbyServices({ hotels: [], restaurants: [] });
    }
  }, [tripMode]);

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

  /* Derive the trending label from the trip filter or search */
  const trendingLabel = useMemo(() => {
    if (tripFilter !== 'all') {
      const trip = userTrips.find(t => t._id === tripFilter);
      if (trip?.destination?.city) return trip.destination.city;
    }
    return trendingCity || '';
  }, [tripFilter, userTrips, trendingCity]);

  /* ---------- render ---------- */
  return (
    <PageTransition>
      {/* Hero */}
      <section className="relative -mt-20 h-72 flex items-end overflow-hidden">
        <img src="https://images.unsplash.com/photo-1518998053901-5348d3961a04?q=80&w=2000&auto=format&fit=crop" alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/60 to-transparent" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pb-8 w-full">
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text)]">
            Explore <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">Cultural Treasures</span>
          </h1>
          <p className="text-[var(--text-secondary)] mt-1">Discover artifacts from around the world</p>
        </div>
      </section>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 mt-8 space-y-4">
        {/* Search + Sort + Trip Filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:gap-4 sm:items-center sm:flex-wrap mb-3">
          <Input.Search
            placeholder="Search artifacts..."
            allowClear
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            onSearch={val => setSearchInput(val)}
            className="w-full sm:max-w-[360px]"
            size="large"
          />
          <div className="flex gap-3 flex-wrap">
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
          <div className="flex items-center gap-3 flex-wrap">
            {isAuthenticated && activeTrip && (
              <div className="flex items-center gap-2">
                <CompassOutlined style={{ color: 'var(--primary)' }} />
                <span className="text-sm text-[var(--text-secondary)]">Trip Mode</span>
                <Switch
                  checked={tripMode}
                  onChange={setTripMode}
                  size="small"
                />
              </div>
            )}
            <button
              onClick={() => setUseEnhancedSearch((prev) => !prev)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-opacity ${useEnhancedSearch
                ? 'bg-[var(--primary)] text-white hover:opacity-90'
                : 'bg-[var(--glass-bg)] border border-[var(--glass-border)] text-[var(--text-secondary)] hover:border-[var(--primary)]/40'
                }`}
              title="Manually toggle hybrid + Met enrichment for search results"
            >
              {useEnhancedSearch ? 'Enhanced Search: ON' : 'Enhanced Search: OFF'}
            </button>
          </div>
        </div>

        {/* Category chips */}
        <div className="flex gap-2 overflow-x-auto pb-2 pt-1 scrollbar-none">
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
          <Text type="secondary" style={{ fontSize: 13 }} className="block mb-2">
            {displayedArtifacts.length}{tripDest.length > 0 ? ` of ${total}` : ''} artifact{displayedArtifacts.length !== 1 ? 's' : ''} found
            {tripDest.length > 0 && <Tag color="purple" style={{ marginLeft: 8 }}>Trip filtered</Tag>}
          </Text>
        )}

        {/* ── Main content + Trending sidebar layout ── */}
        <div className="flex gap-6">
          {/* LEFT: main content */}
          <div className="flex-1 min-w-0 space-y-6">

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

            {/* ──── Trip-Aware Sections (when trip mode is ON) ──── */}
            {tripMode && activeTrip && (
              <div className="space-y-8">
                {/* Recommended for your trip */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <CompassOutlined style={{ fontSize: 18, color: 'var(--primary)' }} />
                    <h2 className="text-lg font-semibold text-[var(--text)]">
                      Recommended for Your {activeTrip.destination?.city || activeTrip.destination?.country || ''} Trip
                    </h2>
                  </div>
                  {tripLoading ? (
                    <div className="flex justify-center py-6"><Spin /></div>
                  ) : tripArtifacts.length > 0 ? (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {tripArtifacts.map(a => (
                        <Card
                          key={a._id}
                          hoverable
                          size="small"
                          onClick={() => navigate(`/explore/${a._id}`)}
                          cover={
                            <div className="h-36 overflow-hidden relative">
                              {resolveArtifactImage(a) ? (
                                <img alt={a.title} src={resolveArtifactImage(a)} onError={onArtifactImageError} className="w-full h-full object-cover" />
                              ) : (
                                <ImagePlaceholder title={a.title} className="w-full h-full" />
                              )}
                              <div className={`img-placeholder absolute inset-0 ${resolveArtifactImage(a) ? 'hidden' : ''}`} />
                            </div>
                          }
                          style={{ background: 'var(--card)', borderColor: 'var(--primary)', borderRadius: 12, overflow: 'hidden' }}
                          styles={{ body: { padding: '8px 12px' } }}
                        >
                          <span className="text-sm font-medium text-[var(--text)] line-clamp-1">{a.title}</span>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <Text type="secondary" className="text-sm">No artifacts found for this destination yet.</Text>
                  )}
                </div>

                {/* Trending worldwide */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <FireOutlined style={{ fontSize: 18, color: '#f59e0b' }} />
                    <h2 className="text-lg font-semibold text-[var(--text)]">Trending Worldwide</h2>
                  </div>
                  {trendingLoading ? (
                    <div className="flex justify-center py-6"><Spin /></div>
                  ) : trendingArtifacts.length > 0 ? (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {trendingArtifacts.map(a => (
                        <Card
                          key={a._id}
                          hoverable
                          size="small"
                          onClick={() => navigate(`/explore/${a._id}`)}
                          cover={
                            <div className="h-36 overflow-hidden relative">
                              {resolveArtifactImage(a) ? (
                                <img alt={a.title} src={resolveArtifactImage(a)} onError={onArtifactImageError} className="w-full h-full object-cover" />
                              ) : (
                                <ImagePlaceholder title={a.title} className="w-full h-full" />
                              )}
                              <div className={`img-placeholder absolute inset-0 ${resolveArtifactImage(a) ? 'hidden' : ''}`} />
                            </div>
                          }
                          style={{ background: 'var(--card)', borderColor: 'var(--glass-border)', borderRadius: 12, overflow: 'hidden' }}
                          styles={{ body: { padding: '8px 12px' } }}
                        >
                          <span className="text-sm font-medium text-[var(--text)] line-clamp-1">{a.title}</span>
                        </Card>
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* AI-Recommended Artifacts (interest-based) */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <BulbOutlined style={{ fontSize: 18, color: '#8b5cf6' }} />
                    <h2 className="text-lg font-semibold text-[var(--text)]">
                      Recommended for Your Interests
                    </h2>
                    <Tag color="purple" style={{ borderRadius: 10, fontSize: 11 }}>AI-powered</Tag>
                    {!loadAiRecs && (
                      <button
                        onClick={() => setLoadAiRecs(true)}
                        className="ml-2 px-3 py-1 text-xs font-medium bg-[var(--primary)] text-white rounded-lg hover:opacity-90 transition-opacity"
                      >
                        Load AI Recommendations
                      </button>
                    )}
                  </div>
                  {aiRecsLoading ? (
                    <div className="flex justify-center py-6"><Spin /></div>
                  ) : (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {aiRecommendedArtifacts.map(a => (
                        <Card
                          key={a._id}
                          hoverable
                          size="small"
                          onClick={() => navigate(`/explore/${a._id}`)}
                          cover={
                            <div className="h-36 overflow-hidden relative">
                              {resolveArtifactImage(a) ? (
                                <img alt={a.title} src={resolveArtifactImage(a)} onError={onArtifactImageError} className="w-full h-full object-cover" />
                              ) : (
                                <ImagePlaceholder title={a.title} className="w-full h-full" />
                              )}
                              <div className={`img-placeholder absolute inset-0 ${resolveArtifactImage(a) ? 'hidden' : ''}`} />
                            </div>
                          }
                          style={{ background: 'var(--card)', borderColor: '#8b5cf6', borderRadius: 12, overflow: 'hidden' }}
                          styles={{ body: { padding: '8px 12px' } }}
                        >
                          <span className="text-sm font-medium text-[var(--text)] line-clamp-1">{a.title}</span>
                          {a.category && <Tag color="purple" style={{ borderRadius: 8, fontSize: 10, marginTop: 4 }}>{a.category}</Tag>}
                        </Card>
                      ))}
                    </div>
                  )}
                </div>

                {/* Nearby Hotels & Restaurants */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Hotel size={18} className="text-emerald-500" />
                    <h2 className="text-lg font-semibold text-[var(--text)]">
                      Nearby Services
                    </h2>
                    {!loadNearbyServices && (
                      <button
                        onClick={() => setLoadNearbyServices(true)}
                        className="ml-2 px-3 py-1 text-xs font-medium bg-[var(--primary)] text-white rounded-lg hover:opacity-90 transition-opacity"
                      >
                        Load Nearby Services
                      </button>
                    )}
                  </div>
                  {nearbyLoading ? (
                    <div className="flex justify-center py-6"><Spin /></div>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-6">
                      {/* Hotels */}
                      {nearbyServices.hotels.length > 0 && (
                        <div>
                          <div className="flex items-center gap-1.5 mb-3">
                            <Hotel size={14} className="text-blue-400" />
                            <span className="text-sm font-medium text-[var(--text-secondary)]">Hotels & Stays</span>
                          </div>
                          <div className="space-y-2">
                            {nearbyServices.hotels.slice(0, 5).map((h, idx) => (
                              <div key={idx} className="flex items-center gap-3 p-2 rounded-lg bg-[var(--glass-bg)] border border-[var(--glass-border)]">
                                <Hotel size={16} className="text-blue-400 flex-shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium text-[var(--text)] truncate">{h.name || 'Hotel'}</p>
                                  {h.address && <p className="text-xs text-[var(--text-muted)] truncate">{h.address}</p>}
                                </div>
                                {h.stars && <Tag color="gold" style={{ borderRadius: 8, fontSize: 10 }}>{h.stars}★</Tag>}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {/* Restaurants */}
                      {nearbyServices.restaurants.length > 0 && (
                        <div>
                          <div className="flex items-center gap-1.5 mb-3">
                            <UtensilsCrossed size={14} className="text-orange-400" />
                            <span className="text-sm font-medium text-[var(--text-secondary)]">Restaurants & Cafes</span>
                          </div>
                          <div className="space-y-2">
                            {nearbyServices.restaurants.slice(0, 5).map((r, idx) => (
                              <div key={idx} className="flex items-center gap-3 p-2 rounded-lg bg-[var(--glass-bg)] border border-[var(--glass-border)]">
                                <UtensilsCrossed size={16} className="text-orange-400 flex-shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium text-[var(--text)] truncate">{r.name || 'Restaurant'}</p>
                                  {r.cuisine && <p className="text-xs text-[var(--text-muted)] truncate">{r.cuisine}</p>}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Divider */}
                <div className="border-t border-[var(--glass-border)]" />
              </div>
            )}

            {/* Global AI recommendations (when not in trip mode) */}
            {!tripMode && (
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <BulbOutlined style={{ fontSize: 18, color: '#8b5cf6' }} />
                  <h2 className="text-lg font-semibold text-[var(--text)]">AI Recommendations</h2>
                  <Tag color="purple" style={{ borderRadius: 10, fontSize: 11 }}>AI-powered</Tag>
                  {!loadAiRecs && (
                    <button
                      onClick={() => setLoadAiRecs(true)}
                      className="ml-2 px-3 py-1 text-xs font-medium bg-[var(--primary)] text-white rounded-lg hover:opacity-90 transition-opacity"
                    >
                      Load AI Recommendations
                    </button>
                  )}
                </div>
                {aiRecsLoading ? (
                  <div className="flex justify-center py-6"><Spin /></div>
                ) : aiRecommendedArtifacts.length > 0 ? (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-2">
                    {aiRecommendedArtifacts.map(a => (
                      <Card
                        key={a._id}
                        hoverable
                        size="small"
                        onClick={() => navigate(`/explore/${a._id}`)}
                        cover={
                          <div className="h-36 overflow-hidden relative">
                            {resolveArtifactImage(a) ? (
                              <img alt={a.title} src={resolveArtifactImage(a)} onError={onArtifactImageError} className="w-full h-full object-cover" />
                            ) : (
                              <ImagePlaceholder title={a.title} className="w-full h-full" />
                            )}
                            <div className={`img-placeholder absolute inset-0 ${resolveArtifactImage(a) ? 'hidden' : ''}`} />
                          </div>
                        }
                        style={{ background: 'var(--card)', borderColor: '#8b5cf6', borderRadius: 12, overflow: 'hidden' }}
                        styles={{ body: { padding: '8px 12px' } }}
                      >
                        <span className="text-sm font-medium text-[var(--text)] line-clamp-1">{a.title}</span>
                      </Card>
                    ))}
                  </div>
                ) : loadAiRecs ? (
                  <Text type="secondary" className="text-sm">No recommendations found yet. Try searching a city first.</Text>
                ) : null}
              </div>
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
                          {resolveArtifactImage(a) ? (
                            <img
                              alt={a.title}
                              src={resolveArtifactImage(a)}
                              onError={onArtifactImageError}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-110"
                            />
                          ) : null}
                          <div className={`img-placeholder absolute inset-0 ${resolveArtifactImage(a) ? 'hidden' : 'flex'}`}>
                            <ImagePlaceholder title={a.title} className="w-full h-full" />
                          </div>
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

                    {hasMore && !loadingMore && (
                      <div className="flex justify-center py-4">
                        <button
                          onClick={() => fetchArtifacts(page + 1, true)}
                          className="px-6 py-2.5 text-sm font-medium bg-[var(--primary)] text-white rounded-xl hover:opacity-90 transition-opacity shadow-md"
                        >
                          Load More Artifacts
                        </button>
                      </div>
                    )}

            {!hasMore && artifacts.length > 0 && (
                      <p className="text-center text-sm text-[var(--text-muted)] py-4">You've reached the end — {total} artifacts total</p>
            )}
          </>
        )}

          </div>{/* end flex-1 main content */}

          {/* RIGHT: Trending sidebar */}
          <aside className="hidden lg:block w-72 xl:w-80 flex-shrink-0">
            <div className="sticky top-24 space-y-4">
              <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--card)] p-4 shadow-sm">
                <div className="flex items-center gap-2 mb-3">
                  <FireOutlined style={{ fontSize: 16, color: '#f59e0b' }} />
                  <h3 className="text-sm font-semibold text-[var(--text)]">
                    {trendingLabel ? `Trending in ${trendingLabel}` : 'Trending Artifacts'}
                  </h3>
                </div>
                {trendingSidebarLoading ? (
                  <div className="flex justify-center py-6"><Spin /></div>
                ) : trendingSidebar.length > 0 ? (
                  <div className="space-y-1">
                    {trendingSidebar.map((a, idx) => (
                      <ArtifactSidebarCard key={a._id} artifact={a} idx={idx} onClick={() => navigate(`/explore/${a._id}`)} />
                    ))}
                  </div>
                ) : (
                  <Text type="secondary" className="text-xs block text-center py-4">No trending artifacts found{trendingLabel ? ` for "${trendingLabel}"` : ''}</Text>
                )}
              </div>
            </div>
          </aside>

        </div>{/* end flex row */}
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
