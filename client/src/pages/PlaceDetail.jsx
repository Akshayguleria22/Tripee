import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Card, Tag, Button, Descriptions, Skeleton, Divider, Rate,
  Typography, Space, Tabs, Image, Tooltip,
} from 'antd';
import {
  ArrowLeftOutlined, EnvironmentOutlined, LinkOutlined, CompassOutlined,
  CalendarOutlined, InfoCircleOutlined, CloudOutlined, GlobalOutlined,
  PhoneOutlined, ClockCircleOutlined, DollarOutlined, StarFilled,
} from '@ant-design/icons';
import { placeAPI, artifactAPI, externalAPI } from '../services/api';
import MapView from '../components/map/MapView';
import PageTransition from '../components/layout/PageTransition';

const { Title, Text, Paragraph } = Typography;

const weatherIconUrl = (value) => {
  if (!value) return null;
  if (String(value).startsWith('http')) return value;
  return `https://openweathermap.org/img/wn/${value}@2x.png`;
};

const safeRound = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed) : fallback;
};

const PlaceDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [place, setPlace]             = useState(null);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);
  const [weather, setWeather]         = useState(null);
  const [wiki, setWiki]               = useState(null);
  const [nearbyAttractions, setNearby] = useState([]);
  const [directionsUrl, setDirectionsUrl] = useState('');
  const [placeArtifacts, setPlaceArtifacts] = useState([]);
  const [nearbyServices, setNearbyServices] = useState({ hotels: [], restaurants: [] });

  /* ── Fetch place + side-loads ────────────────────────── */
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await placeAPI.getById(id);
        const data = res.data?.data || res.data;
        setPlace(data);

        const coords = data.location?.coordinates; // [lon, lat]
        const promises = [];

        // Weather
        if (data.city) {
          promises.push(
            externalAPI.getWeather({ city: data.city })
              .then(r => setWeather(r.data?.data || r.data))
              .catch(() => {})
          );
        } else if (coords) {
          promises.push(
            externalAPI.getWeather({ lat: coords[1], lon: coords[0] })
              .then(r => setWeather(r.data?.data || r.data))
              .catch(() => {})
          );
        }

        // Wikipedia
        if (data.name) {
          promises.push(
            externalAPI.getWikiSummary(data.name)
              .then(r => setWiki(r.data?.data || r.data))
              .catch(() => {})
          );
        }

        // Nearby attractions
        if (coords) {
          promises.push(
            externalAPI.getNearbyAttractions({ lat: coords[1], lon: coords[0], radius: 3000, limit: 6 })
              .then(r => setNearby((r.data?.data || r.data)?.attractions || []))
              .catch(() => {})
          );
        }

        // Directions
        if (coords) {
          promises.push(
            externalAPI.getDirections({ to_lat: coords[1], to_lon: coords[0], to_name: data.name })
              .then(r => setDirectionsUrl((r.data?.data || r.data)?.url || ''))
              .catch(() => {})
          );
        }

        // Nearby hotels & restaurants
        if (coords) {
          promises.push(
            externalAPI.getNearbyServices({ lat: coords[1], lon: coords[0], destination: data.name, radius: 3000, allowAiFallback: false })
              .then(r => {
                const d = r.data?.data || r.data;
                setNearbyServices({ hotels: d?.hotels || [], restaurants: d?.restaurants || [] });
              })
              .catch(() => { })
          );
        }

        // Artifacts at this place  
        if (data.artifacts?.length) {
          setPlaceArtifacts(data.artifacts);
        } else {
          promises.push(
            artifactAPI.getAll({ place: id, limit: 20 })
              .then(r => {
                const arts = (r.data?.data || r.data)?.artifacts || [];
                setPlaceArtifacts(arts);
              })
              .catch(() => {})
          );
        }

        await Promise.allSettled(promises);
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to load place');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  /* ── Loading / Error ────────────────────────────────── */
  if (loading) {
    return (
      <PageTransition>
        <div className="max-w-5xl mx-auto px-6 py-12">
          <Skeleton active paragraph={{ rows: 8 }} />
        </div>
      </PageTransition>
    );
  }

  if (error || !place) {
    return (
      <PageTransition>
        <div className="max-w-5xl mx-auto px-6 py-12 text-center">
          <Title level={3} style={{ color: 'var(--text)' }}>
            {error || 'Place not found'}
          </Title>
          <Button type="primary" icon={<ArrowLeftOutlined />} onClick={() => navigate('/places')}>
            Back to Places
          </Button>
        </div>
      </PageTransition>
    );
  }

  const coords = place.location?.coordinates;
  const mapMarkers = coords
    ? [{ lat: coords[1], lng: coords[0], title: place.name }]
    : [];

  // Also add nearby attractions on map
  const allMapMarkers = [
    ...mapMarkers,
    ...nearbyAttractions
      .filter(a => a.lat && a.lon)
      .map(a => ({ lat: a.lat, lng: a.lon, title: a.name })),
  ];

  const heroImage =
    place.imageUrl ||
    place.images?.[0] ||
    wiki?.thumbnail?.source ||
    null;

  return (
    <PageTransition>
      {/* Hero */}
      <section className="relative -mt-20 h-80 sm:h-96 overflow-hidden">
        {heroImage ? (
          <img
            src={heroImage}
            alt={place.name}
            className="absolute inset-0 w-full h-full object-cover"
            onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling?.classList.remove('hidden'); }}
          />
        ) : null}
        <div className={`absolute inset-0 bg-gradient-to-br from-[var(--primary)]/30 via-[var(--surface)] to-[var(--accent)]/20 ${heroImage ? 'hidden' : ''} flex items-center justify-center`}>
          <div className="w-20 h-20 rounded-full bg-[var(--primary)]/10 flex items-center justify-center">
            <EnvironmentOutlined style={{ fontSize: 32, color: 'var(--primary)' }} />
          </div>
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/50 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-6 max-w-5xl mx-auto">
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/places')}
            style={{ color: '#fff', marginBottom: 8 }}
          >
            Back
          </Button>
          <div>
            <Title level={1} style={{ color: '#fff', marginBottom: 4 }}>
              {place.name}
            </Title>
            <Space size="middle" wrap>
              {place.type && (
                <Tag color="blue" className="capitalize">
                  {place.type.replaceAll('_', ' ')}
                </Tag>
              )}
              {place.city && (
                <Tag icon={<EnvironmentOutlined />} color="green">
                  {place.city}{place.country ? `, ${place.country}` : ''}
                </Tag>
              )}
              {place.rating?.average > 0 && (
                <Tag icon={<StarFilled />} color="gold">
                  {Number(place.rating.average).toFixed(1)} ({place.rating.count})
                </Tag>
              )}
            </Space>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* ── Main (2 cols) ─────────────────────────────── */}
          <div className="lg:col-span-2 space-y-6">
            {/* Description */}
            <Card
              style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
              styles={{ body: { color: 'var(--text)' } }}
            >
              <Title level={4} style={{ color: 'var(--text)' }}>About</Title>
              <Paragraph style={{ color: 'var(--text-secondary)', fontSize: 15 }}>
                {place.description || 'No description available.'}
              </Paragraph>

              {wiki?.extract && (
                <>
                  <Divider />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    <InfoCircleOutlined /> From Wikipedia
                  </Text>
                  <Paragraph style={{ color: 'var(--text-secondary)', marginTop: 4, fontSize: 14 }}>
                    {wiki.extract}
                  </Paragraph>
                  {wiki.url && (
                    <a href={wiki.url} target="_blank" rel="noreferrer" className="text-[var(--primary)] text-sm hover:underline">
                      Read more on Wikipedia →
                    </a>
                  )}
                </>
              )}
            </Card>

            {/* Details table */}
            <Card
              style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
              styles={{ body: { color: 'var(--text)' } }}
            >
              <Title level={4} style={{ color: 'var(--text)' }}>Visitor Information</Title>
              <Descriptions
                column={1}
                size="small"
                styles={{
                  label: { color: 'var(--text-muted)' },
                  content: { color: 'var(--text)' },
                }}
              >
                {place.contact?.phone && (
                  <Descriptions.Item label="Phone">{place.contact.phone}</Descriptions.Item>
                )}
                {place.contact?.email && (
                  <Descriptions.Item label="Email">{place.contact.email}</Descriptions.Item>
                )}
                {place.contact?.website && (
                  <Descriptions.Item label="Website">
                    <a href={place.contact.website} target="_blank" rel="noreferrer" className="text-[var(--primary)] hover:underline">
                      Visit website
                    </a>
                  </Descriptions.Item>
                )}
                {place.openingHours?.monday && (
                  <Descriptions.Item label="Hours">
                    {place.openingHours.monday}
                  </Descriptions.Item>
                )}
                {place.admission && (
                  <Descriptions.Item label="Admission">
                    {place.admission.isFree
                      ? <Tag color="green">Free Entry</Tag>
                      : place.admission.fee
                        ? `₹${place.admission.fee}`
                        : '—'}
                  </Descriptions.Item>
                )}
                {place.address && (
                  <Descriptions.Item label="Address">{place.address}</Descriptions.Item>
                )}
              </Descriptions>

              {place.amenities?.length > 0 && (
                <div className="mt-3">
                  <Text style={{ color: 'var(--text-muted)', fontSize: 13 }}>Amenities:</Text>
                  <div className="flex gap-2 mt-1 flex-wrap">
                    {place.amenities.map(a => (
                      <Tag key={a} className="capitalize">{a.replaceAll('_', ' ')}</Tag>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {/* Map — full width on main content */}
            {coords && (
              <Card
                title={<span style={{ color: 'var(--text)' }}><EnvironmentOutlined /> Map & Nearby</span>}
                style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
                styles={{ header: { borderColor: 'var(--glass-border)' }, body: { padding: 0 } }}
              >
                <MapView
                  lat={coords[1]}
                  lng={coords[0]}
                  zoom={14}
                  markers={allMapMarkers}
                  height="350px"
                  fitMarkers={allMapMarkers.length > 1}
                />
                {directionsUrl && (
                  <div className="p-3">
                    <a href={directionsUrl} target="_blank" rel="noreferrer">
                      <Button type="primary" icon={<CompassOutlined />} block>
                        Get Directions on Google Maps
                      </Button>
                    </a>
                  </div>
                )}
              </Card>
            )}

            {/* Artifacts at this place */}
            {placeArtifacts.length > 0 && (
              <Card
                title={<span style={{ color: 'var(--text)' }}>Artifacts at {place.name}</span>}
                style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
                styles={{ header: { borderColor: 'var(--glass-border)' } }}
              >
                <div className="grid sm:grid-cols-2 gap-4">
                  {placeArtifacts.map(a => (
                    <Card
                      key={a._id}
                      hoverable
                      onClick={() => navigate(`/explore/${a._id}`)}
                      size="small"
                      cover={
                        (a.imageUrl || a.images?.[0]?.thumbnailUrl) && (
                          <img
                            alt={a.title}
                            src={a.imageUrl || a.images?.[0]?.thumbnailUrl}
                            className="h-28 object-cover"
                          />
                        )
                      }
                      style={{ background: 'var(--glass-bg)', borderColor: 'var(--glass-border)' }}
                    >
                      <Card.Meta
                        title={<span style={{ color: 'var(--text)', fontSize: 14 }}>{a.title}</span>}
                        description={
                          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                            {a.category || a.era || ''}
                          </span>
                        }
                      />
                    </Card>
                  ))}
                </div>
              </Card>
            )}

            {/* Nearby attractions from OpenTripMap */}
            {nearbyAttractions.length > 0 && (
              <Card
                title={<span style={{ color: 'var(--text)' }}><CompassOutlined /> Nearby Attractions</span>}
                style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
                styles={{ header: { borderColor: 'var(--glass-border)' } }}
              >
                <div className="space-y-2">
                  {nearbyAttractions.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)]">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[var(--text)] truncate">
                          {item.name || 'Unnamed attraction'}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] truncate">
                          {item.kinds?.split(',').slice(0, 3).join(', ') || ''}
                          {item.dist ? ` • ${Math.round(item.dist)}m away` : ''}
                        </p>
                      </div>
                      {item.directionsUrl && (
                        <a href={item.directionsUrl} target="_blank" rel="noreferrer">
                          <Button size="small" icon={<CompassOutlined />}>Directions</Button>
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Nearby Hotels & Restaurants */}
            {(nearbyServices.hotels.length > 0 || nearbyServices.restaurants.length > 0) && (
              <Card
                title={<span style={{ color: 'var(--text)' }}><EnvironmentOutlined /> Nearby Services</span>}
                style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
                styles={{ header: { borderColor: 'var(--glass-border)' } }}
              >
                {nearbyServices.hotels.length > 0 && (
                  <>
                    <Text strong style={{ color: 'var(--text)', display: 'block', marginBottom: 8 }}>Hotels & Stays</Text>
                    <div className="space-y-2 mb-4">
                      {nearbyServices.hotels.slice(0, 5).map((item, idx) => (
                        <div key={idx} className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)]">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[var(--text)] truncate">{item.name || 'Hotel'}</p>
                            <p className="text-xs text-[var(--text-muted)] truncate">{item.address || ''}{item.stars ? ` • ${item.stars}★` : ''}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {nearbyServices.restaurants.length > 0 && (
                  <>
                    <Text strong style={{ color: 'var(--text)', display: 'block', marginTop: 12, marginBottom: 8 }}>Restaurants & Cafes</Text>
                    <div className="space-y-2">
                      {nearbyServices.restaurants.slice(0, 5).map((item, idx) => (
                        <div key={idx} className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)]">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[var(--text)] truncate">{item.name || 'Restaurant'}</p>
                            <p className="text-xs text-[var(--text-muted)] truncate">{item.cuisine || ''}{item.address ? ` • ${item.address}` : ''}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </Card>
            )}
          </div>

          {/* ── Sidebar ───────────────────────────────────── */}
          <div className="space-y-6">
            {/* Weather */}
            {weather?.current && (
              <Card
                title={<span style={{ color: 'var(--text)' }}><CloudOutlined /> Weather</span>}
                style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
                styles={{ header: { borderColor: 'var(--glass-border)' } }}
              >
                <div className="flex items-center gap-3">
                  {weather.current.icon && (
                    <img
                      src={weather.current.iconUrl || weatherIconUrl(weather.current.icon)}
                      alt=""
                      className="w-14 h-14"
                    />
                  )}
                  <div>
                    <Text style={{ color: 'var(--text)', fontSize: 24, fontWeight: 700 }}>
                      {safeRound(weather.current.temp)}°C
                    </Text>
                    <br />
                    <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                      {weather.current.description || weather.current.weather?.description || 'Weather update'}
                    </Text>
                  </div>
                </div>
                <Text style={{ color: 'var(--text-muted)', fontSize: 12, display: 'block', marginTop: 8 }}>
                  Humidity: {safeRound(weather.current.humidity)}% &nbsp;|&nbsp; Wind: {Number(weather.current.windSpeed ?? weather.current.wind?.speed ?? 0).toFixed(1)} m/s
                </Text>

                {/* Forecast */}
                {weather.forecast?.length > 0 && (
                  <>
                    <Divider style={{ margin: '12px 0' }} />
                    <Text style={{ color: 'var(--text-muted)', fontSize: 12 }}>5-Day Forecast</Text>
                    <div className="grid grid-cols-5 gap-1 mt-2 text-center">
                      {weather.forecast.slice(0, 5).map((d, i) => (
                        <div key={i} className="text-xs">
                          <Text style={{ color: 'var(--text-muted)', display: 'block', fontSize: 10 }}>
                            {new Date(d.date).toLocaleDateString('en', { weekday: 'short' })}
                          </Text>
                          {d.icon && (
                            <img
                              src={d.iconUrl || weatherIconUrl(d.icon)}
                              alt=""
                              className="w-8 h-8 mx-auto"
                            />
                          )}
                          <Text style={{ color: 'var(--text)', fontSize: 11 }}>
                            {safeRound(d.tempMax ?? d.temp_max)}°
                          </Text>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </Card>
            )}

            {/* Quick links */}
            <Card
              title={<span style={{ color: 'var(--text)' }}><LinkOutlined /> Links</span>}
              style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
              styles={{ header: { borderColor: 'var(--glass-border)' } }}
            >
              <Space orientation="vertical" className="w-full">
                {place.contact?.website && (
                  <a href={place.contact.website} target="_blank" rel="noreferrer">
                    <Button block icon={<GlobalOutlined />}>Official Website</Button>
                  </a>
                )}
                {wiki?.url && (
                  <a href={wiki.url} target="_blank" rel="noreferrer">
                    <Button block>Wikipedia</Button>
                  </a>
                )}
                {directionsUrl && (
                  <a href={directionsUrl} target="_blank" rel="noreferrer">
                    <Button block icon={<CompassOutlined />}>Google Maps</Button>
                  </a>
                )}
              </Space>
            </Card>

            {/* Thumbnail from Wikipedia */}
            {wiki?.image?.source && (
              <Card
                style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
                styles={{ body: { padding: 0 } }}
              >
                <Image
                  src={wiki.image.source}
                  alt={place.name}
                  className="rounded-xl"
                  width="100%"
                  style={{ maxHeight: 280, objectFit: 'cover' }}
                />
              </Card>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

export default PlaceDetail;
