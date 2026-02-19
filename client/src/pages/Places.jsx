import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Sparkles, MapPin } from 'lucide-react';
import {
  Input, Select, Tag, Card, Empty, Spin, Typography, Tooltip, Rate, Switch,
} from 'antd';
import {
  EnvironmentOutlined, StarFilled, GlobalOutlined, DollarOutlined, FireOutlined, CompassOutlined,
} from '@ant-design/icons';
import { placeAPI, aiAPI, tripAPI, externalAPI } from '../services/api';
import { handleApiResponse, toastError } from '../utils/apiHelpers';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../context/AuthContext';
import { useTripContext } from '../context/TripContext';
import PageTransition from '../components/layout/PageTransition';
import { CulturalContextModal } from '../components/ui';
import AddToTripModal from '../components/trip/AddToTripModal';
import { preloadBatch } from '../utils/performance';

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
  { value: 'restaurant', label: 'Restaurants' },
  { value: 'other',           label: 'Other' },
];

const PAGE_SIZE = 24;

const getPlaceImage = (place) => {
  const url = place?.imageUrl
    || (typeof place?.images?.[0] === 'string' ? place.images[0] : (place?.images?.[0]?.url || place?.images?.[0]?.thumbnailUrl))
    || null;
  if (!url || typeof url !== 'string') return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return null;
};

const onImageError = (event) => {
  event.currentTarget.onerror = null;
  event.currentTarget.style.display = 'none';
  const placeholder = event.currentTarget.parentElement?.querySelector('.img-placeholder');
  if (placeholder) placeholder.style.display = 'flex';
};

/** Gradient placeholder for places with no image */
const PlacePlaceholder = ({ name, className = 'h-44' }) => (
  <div className={`${className} bg-gradient-to-br from-[var(--primary)]/20 via-[var(--surface)] to-[var(--accent)]/20 flex items-center justify-center`}>
    <div className="text-center px-4">
      <div className="w-12 h-12 mx-auto mb-2 rounded-full bg-[var(--primary)]/10 flex items-center justify-center">
        <MapPin size={20} className="text-[var(--primary)]" />
      </div>
      <span className="text-xs text-[var(--text-muted)] line-clamp-2">{name}</span>
    </div>
  </div>
);

/** Compact trending sidebar card */
const TrendingSidebarCard = ({ place, idx, onClick }) => (
  <div
    onClick={onClick}
    className="flex gap-3 p-2 rounded-xl cursor-pointer hover:bg-[var(--glass-bg)] transition-colors group/trend"
  >
    <span className="text-xs font-bold text-[var(--text-muted)] w-5 text-right flex-shrink-0 mt-1">{idx + 1}</span>
    <div className="w-12 h-12 flex-shrink-0 rounded-lg overflow-hidden">
      {getPlaceImage(place) ? (
        <img src={getPlaceImage(place)} onError={onImageError} alt={place.name} className="w-full h-full object-cover" loading="lazy" />
      ) : (
        <PlacePlaceholder name="" className="w-full h-full" />
      )}
    </div>
    <div className="min-w-0 flex-1 flex flex-col justify-center">
      <span className="text-sm font-medium text-[var(--text)] line-clamp-1 group-hover/trend:text-[var(--primary)] transition-colors">{place.name}</span>
      <span className="text-xs text-[var(--text-muted)] line-clamp-1">{place.city}{place.country ? `, ${place.country}` : ''}</span>
      {place.rating?.average > 0 && (
        <span className="flex items-center gap-1 text-amber-400 text-[11px] mt-0.5">
          <StarFilled style={{ fontSize: 10 }} />
          {Number(place.rating.average).toFixed(1)}
        </span>
      )}
    </div>
  </div>
);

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
  const [nearbyServices, setNearbyServices] = useState({ hotels: [], restaurants: [] });
  const [servicesLoading, setServicesLoading] = useState(false);

  /* ---------- trending sidebar state ---------- */
  const [trendingSidebar, setTrendingSidebar] = useState([]);
  const [trendingSidebarLoading, setTrendingSidebarLoading] = useState(false);
  const [trendingCity, setTrendingCity] = useState('');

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

      const params = { page: pageNum, limit: PAGE_SIZE, useHybrid: true };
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

  /* preload images for the current batch */
  useEffect(() => {
    if (places.length > 0) preloadBatch(places, getPlaceImage);
  }, [places]);

  /* ---------- trending sidebar (reactive to search/trip filter) ---------- */
  useEffect(() => {
    setTrendingSidebarLoading(true);
    const searchCity = debouncedSearch?.trim() || '';
    placeAPI.getTrending({ limit: 10, ...(searchCity ? { city: searchCity } : {}) })
      .then(r => {
        const data = r.data?.data || r.data;
        setTrendingSidebar(data?.places || []);
        setTrendingCity(data?.city || searchCity || '');
      })
      .catch(() => setTrendingSidebar([]))
      .finally(() => setTrendingSidebarLoading(false));
  }, [debouncedSearch]);

  // Search-driven food/hotel results (Google-like nearby services for a city/query)
  useEffect(() => {
    if (!debouncedSearch || debouncedSearch.trim().length < 3) {
      setNearbyServices({ hotels: [], restaurants: [] });
      return;
    }

    setServicesLoading(true);
    externalAPI.getNearbyServices({ destination: debouncedSearch.trim(), radius: 7000, allowAiFallback: true })
      .then((r) => {
        const data = r.data?.data || r.data;
        setNearbyServices({
          hotels: data?.hotels || [],
          restaurants: data?.restaurants || [],
        });
      })
      .catch(() => setNearbyServices({ hotels: [], restaurants: [] }))
      .finally(() => setServicesLoading(false));
  }, [debouncedSearch]);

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

  /* ---------- trip-contextual sections (TripContext-powered) ---------- */
  const { activeTrip, tripMode, setTripMode } = useTripContext();
  const [nearbyPlaces, setNearbyPlaces] = useState([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);

  // Fetch nearby places for the active trip destination
  useEffect(() => {
    if (!tripMode || !activeTrip?.destination) { setNearbyPlaces([]); return; }
    // Use country-level search as a fallback if no lat/lng is available
    const country = activeTrip.destination.country;
    const city = activeTrip.destination.city;
    if (!country && !city) return;

    setNearbyLoading(true);
    placeAPI.getAll({ search: city || country, limit: 8, quality: 'premium' })
      .then(r => {
        const data = r.data?.data || r.data;
        setNearbyPlaces(data?.places || []);
      })
      .catch(() => setNearbyPlaces([]))
      .finally(() => setNearbyLoading(false));
  }, [tripMode, activeTrip]);

  // Keep the old manual trip filter for backward compat
  const [tripFilter, setTripFilter]     = useState('all');
  const [userTrips, setUserTrips]       = useState([]);
  const [tripDestinations, setTripDest] = useState([]);

  // When trip filter changes, update trending sidebar as well
  useEffect(() => {
    if (tripFilter === 'all') return;
    const trip = userTrips.find(t => t._id === tripFilter);
    const city = trip?.destination?.city;
    if (!city) return;
    setTrendingSidebarLoading(true);
    placeAPI.getTrending({ limit: 10, city })
      .then(r => {
        const data = r.data?.data || r.data;
        setTrendingSidebar(data?.places || []);
        setTrendingCity(city);
      })
      .catch(() => { })
      .finally(() => setTrendingSidebarLoading(false));
  }, [tripFilter, userTrips]);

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

  const filteredPlaces = tripDestinations.length > 0
    ? places.filter(p => {
        const loc = `${p.city || ''} ${p.country || ''} ${p.name || ''}`.toLowerCase();
        return tripDestinations.some(d => loc.includes(d));
      })
    : places;

  // Keep places with resolved images first, then fallback/placeholder cards
  const displayedPlaces = [...filteredPlaces].sort((a, b) => {
    const aHasImage = !!getPlaceImage(a);
    const bHasImage = !!getPlaceImage(b);
    return Number(bHasImage) - Number(aHasImage);
  });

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
        <img
          src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=2000&auto=format&fit=crop"
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--background)]/80 via-[var(--background)]/60 to-[var(--accent)]/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/50 to-transparent" />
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

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 mt-8">
        {/* Search + Trip filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:gap-4 sm:items-center sm:flex-wrap mb-3">
          <Input.Search
            placeholder="Search places... (e.g. Delhi, Shimla, Jaipur)"
            allowClear
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            onSearch={val => setSearchInput(val)}
            className="w-full sm:max-w-[400px]"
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
        </div>

        {/* Type chips */}
        <div className="flex gap-2 overflow-x-auto pb-2 pt-1 scrollbar-none mb-3">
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
          <Text type="secondary" style={{ fontSize: 13 }} className="block mb-4">
            {displayedPlaces.length}{tripDestinations.length > 0 ? ` of ${total}` : ''} place{displayedPlaces.length !== 1 ? 's' : ''} found
            {tripDestinations.length > 0 && <Tag color="purple" style={{ marginLeft: 8 }}>Trip filtered</Tag>}
          </Text>
        )}

        {/* ── Main content + Trending sidebar layout ── */}
        <div className="flex gap-6">
          {/* LEFT: main content */}
          <div className="flex-1 min-w-0 space-y-6">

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

            {/* ──── Trip-Aware Sections (when trip mode is ON) ──── */}
            {tripMode && activeTrip && (
              <div className="space-y-8">
                {/* Nearby / Destination places */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <CompassOutlined style={{ fontSize: 18, color: 'var(--primary)' }} />
                    <h2 className="text-lg font-semibold text-[var(--text)]">
                      Places in {activeTrip.destination?.city || activeTrip.destination?.country || 'Your Destination'}
                    </h2>
                  </div>
                  {nearbyLoading ? (
                    <div className="flex justify-center py-6"><Spin /></div>
                  ) : nearbyPlaces.length > 0 ? (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {nearbyPlaces.map(p => (
                        <Card
                          key={p._id}
                          hoverable
                          size="small"
                          onClick={() => navigate(`/places/${p._id}`)}
                          cover={
                            <div className="h-32 overflow-hidden relative">
                              {getPlaceImage(p) ? (
                                <img src={getPlaceImage(p)} onError={onImageError} alt={p.name} className="w-full h-full object-cover" />
                              ) : (
                                <PlacePlaceholder name={p.name} className="w-full h-full" />
                              )}
                              <div className={`img-placeholder absolute inset-0 ${getPlaceImage(p) ? 'hidden' : ''}`} />
                            </div>
                          }
                          style={{ background: 'var(--card)', borderColor: 'var(--primary)', borderRadius: 12, overflow: 'hidden' }}
                          styles={{ body: { padding: '8px 12px' } }}
                        >
                          <span className="text-sm font-medium text-[var(--text)] line-clamp-1">{p.name}</span>
                          <span className="text-xs text-[var(--text-secondary)] block">{p.city}{p.country ? `, ${p.country}` : ''}</span>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <Text type="secondary" className="text-sm">No places found for this destination yet.</Text>
                  )}
                </div>

                {/* Divider */}
                <div className="border-t border-[var(--glass-border)]" />
              </div>
            )}

            {/* Search-based food & stay results */}
            {debouncedSearch && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <FireOutlined style={{ fontSize: 16, color: '#f59e0b' }} />
                  <h3 className="text-base font-semibold text-[var(--text)]">
                    Food & Stays near "{debouncedSearch}"
                  </h3>
                </div>
                {servicesLoading ? (
                  <div className="flex justify-center py-3"><Spin /></div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Card size="small" style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}>
                      <div className="text-sm font-medium text-[var(--text)] mb-2">Hotels</div>
                      {nearbyServices.hotels.length > 0 ? (
                        <div className="space-y-2">
                          {nearbyServices.hotels.slice(0, 4).map((h, idx) => (
                            <div key={`hotel-${idx}`} className="text-xs text-[var(--text-secondary)] truncate">
                              • {h.name || 'Hotel'}
                            </div>
                          ))}
                        </div>
                      ) : <Text type="secondary">No hotel results yet</Text>}
                    </Card>
                    <Card size="small" style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}>
                      <div className="text-sm font-medium text-[var(--text)] mb-2">Restaurants</div>
                      {nearbyServices.restaurants.length > 0 ? (
                        <div className="space-y-2">
                          {nearbyServices.restaurants.slice(0, 4).map((r, idx) => (
                            <div key={`restaurant-${idx}`} className="text-xs text-[var(--text-secondary)] truncate">
                              • {r.name || 'Restaurant'}
                            </div>
                          ))}
                        </div>
                      ) : <Text type="secondary">No restaurant results yet</Text>}
                    </Card>
                  </div>
                )}
              </div>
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
                        <div className="relative h-44 overflow-hidden">
                          {getPlaceImage(p) ? (
                            <img
                              src={getPlaceImage(p)}
                              onError={onImageError}
                              alt={p.name}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-110"
                            />
                          ) : null}
                          <div className={`img-placeholder absolute inset-0 ${getPlaceImage(p) ? 'hidden' : 'flex'}`}>
                            <PlacePlaceholder name={p.name} className="w-full h-full" />
                          </div>
                          <div className="absolute inset-0 bg-linear-to-t from-black/40 via-transparent to-transparent" />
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
                            {(p.description || p.city || p.country) && (
                              <Text style={{ color: 'var(--text-muted)', fontSize: 13 }} className="line-clamp-2 block">
                                {p.description || `Cultural place in ${p.city || p.country || 'this destination'}.`}
                              </Text>
                            )}

                            {/* Location + Rating */}
                            <div className="flex items-center justify-between">
                              <span className="flex items-center gap-1 text-sm min-w-0" style={{ color: 'var(--text-secondary)' }}>
                                <EnvironmentOutlined style={{ color: 'var(--primary)' }} />
                                <span className="truncate">{p.city || p.country || 'Location available in details'}{p.country && p.city ? `, ${p.country}` : ''}</span>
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

                    {hasMore && !loadingMore && (
                      <div className="flex justify-center py-4">
                        <button
                          onClick={() => fetchPlaces(page + 1, true)}
                          className="px-6 py-2.5 text-sm font-medium bg-[var(--primary)] text-white rounded-xl hover:opacity-90 transition-opacity shadow-md"
                        >
                          Load More Places
                        </button>
                      </div>
                    )}

            {!hasMore && places.length > 0 && (
                      <p className="text-center text-sm text-[var(--text-muted)] py-4">You've reached the end — {total} places total</p>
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
                    {trendingLabel ? `Trending in ${trendingLabel}` : 'Trending Places'}
                  </h3>
                </div>
                {trendingSidebarLoading ? (
                  <div className="flex justify-center py-6"><Spin /></div>
                ) : trendingSidebar.length > 0 ? (
                  <div className="space-y-1">
                    {trendingSidebar.map((p, idx) => (
                      <TrendingSidebarCard key={p._id} place={p} idx={idx} onClick={() => navigate(`/places/${p._id}`)} />
                    ))}
                  </div>
                ) : (
                  <Text type="secondary" className="text-xs block text-center py-4">No trending places found{trendingLabel ? ` for "${trendingLabel}"` : ''}</Text>
                )}
              </div>
            </div>
          </aside>

        </div>{/* end flex row */}
      </div>{/* end max-w wrapper */}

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
