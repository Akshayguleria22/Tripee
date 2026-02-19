import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Card, Tag, Button, Descriptions, Spin, Skeleton, Divider, Rate,
  Typography, Space, Image, Tooltip,
} from 'antd';
import {
  ArrowLeftOutlined, EnvironmentOutlined, LinkOutlined, CompassOutlined,
  CalendarOutlined, InfoCircleOutlined, CloudOutlined,
} from '@ant-design/icons';
import { artifactAPI, externalAPI, reviewAPI } from '../services/api';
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

const formatDimensions = (dimensions) => {
  if (!dimensions) return null;
  if (typeof dimensions === 'string') return dimensions;

  const { height, width, depth, unit = 'cm' } = dimensions;
  const h = Number(height);
  const w = Number(width);
  const d = Number(depth);

  const hasH = Number.isFinite(h) && h > 0;
  const hasW = Number.isFinite(w) && w > 0;
  const hasD = Number.isFinite(d) && d > 0;

  if (hasH && hasW && hasD) return `${h} × ${w} × ${d} ${unit}`;
  if (hasH && hasW) return `${h} × ${w} ${unit}`;
  if (hasH) return `${h} ${unit}`;
  if (hasW) return `${w} ${unit}`;
  if (hasD) return `${d} ${unit}`;

  return null;
};

const safeArtifactImage = (...sources) => sources.find((source) => typeof source === 'string' && source.trim()) || null;

const onImageError = (event) => {
  event.currentTarget.onerror = null;
  event.currentTarget.style.display = 'none';
  const placeholder = event.currentTarget.parentElement?.querySelector('.detail-placeholder');
  if (placeholder) placeholder.style.display = 'flex';
};

const ArtifactDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [artifact, setArtifact]   = useState(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [weather, setWeather]     = useState(null);
  const [wiki, setWiki]           = useState(null);
  const [reviews, setReviews]     = useState([]);
  const [related, setRelated]     = useState([]);
  const [directionsUrl, setDirectionsUrl] = useState('');

  /* ── Fetch artifact ──────────────────────────────────── */
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await artifactAPI.getById(id);
        const data = res.data?.data || res.data;
        setArtifact(data);

        // fire side-loads in parallel
        const coords = data.place?.location?.coordinates; // [lon, lat]
        const promises = [];

        // Weather at artifact location
        if (coords) {
          promises.push(
            externalAPI.getWeather({ lat: coords[1], lon: coords[0] })
              .then(r => setWeather(r.data?.data || r.data))
              .catch(() => {})
          );
        } else if (data.place?.city || data.originCountry) {
          promises.push(
            externalAPI.getWeather({ city: data.place?.city || data.originCountry })
              .then(r => setWeather(r.data?.data || r.data))
              .catch(() => {})
          );
        }

        // Wikipedia summary
        if (data.title) {
          promises.push(
            externalAPI.getWikiSummary(data.title)
              .then(r => setWiki(r.data?.data || r.data))
              .catch(() => {})
          );
        }

        // Reviews
        promises.push(
          reviewAPI.getByArtifact(id)
            .then(r => setReviews((r.data?.data || r.data)?.reviews || []))
            .catch(() => {})
        );

        // Related artifacts
        promises.push(
          artifactAPI.getRelated(id)
            .then(r => setRelated((r.data?.data || r.data) || []))
            .catch(() => {})
        );

        // Directions URL
        if (coords) {
          promises.push(
            externalAPI.getDirections({ to_lat: coords[1], to_lon: coords[0], to_name: data.title })
              .then(r => setDirectionsUrl((r.data?.data || r.data)?.url || ''))
              .catch(() => {})
          );
        }

        await Promise.allSettled(promises);
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to load artifact');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  /* ── Loading / Error states ─────────────────────────── */
  if (loading) {
    return (
      <PageTransition>
        <div className="max-w-5xl mx-auto px-6 py-12">
          <Skeleton active paragraph={{ rows: 8 }} />
        </div>
      </PageTransition>
    );
  }

  if (error || !artifact) {
    return (
      <PageTransition>
        <div className="max-w-5xl mx-auto px-6 py-12 text-center">
          <Title level={3} style={{ color: 'var(--text)' }}>
            {error || 'Artifact not found'}
          </Title>
          <Button type="primary" icon={<ArrowLeftOutlined />} onClick={() => navigate('/explore')}>
            Back to Explore
          </Button>
        </div>
      </PageTransition>
    );
  }

  const coords = artifact.place?.location?.coordinates;
  const mapMarkers = coords
    ? [{ lat: coords[1], lng: coords[0], title: artifact.title }]
    : [];

  const heroImage = artifact.imageUrl
    || artifact.images?.[0]?.url
    || artifact.images?.[0]?.thumbnailUrl
    || null;

  return (
    <PageTransition>
      {/* Hero image */}
      <section className="relative -mt-20 h-80 sm:h-96 overflow-hidden">
        {heroImage ? (
          <img
            src={heroImage}
            onError={onImageError}
            alt={artifact.title}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : null}
        <div className={`detail-placeholder absolute inset-0 bg-gradient-to-br from-[var(--primary)]/30 via-[var(--surface)] to-[var(--accent)]/20 ${heroImage ? 'hidden' : 'flex'} items-center justify-center`}>
          <div className="w-20 h-20 rounded-full bg-[var(--primary)]/10 flex items-center justify-center">
            <InfoCircleOutlined style={{ fontSize: 32, color: 'var(--primary)' }} />
          </div>
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/50 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-6 max-w-5xl mx-auto">
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/explore')}
            style={{ color: '#fff', marginBottom: 8 }}
          >
            Back
          </Button>
          <div>
            <Title level={1} style={{ color: '#fff', marginBottom: 4 }}>
              {artifact.title}
            </Title>
            <Space size="middle" wrap>
              {artifact.category && <Tag color="blue">{artifact.category}</Tag>}
              {artifact.era && <Tag icon={<CalendarOutlined />}>{artifact.era}</Tag>}
              {artifact.place?.name && (
                <Tag icon={<EnvironmentOutlined />} color="green">
                  {artifact.place.name}
                </Tag>
              )}
            </Space>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* ── Main content (2 cols) ─────────────────────── */}
          <div className="lg:col-span-2 space-y-6">
            {/* Description */}
            <Card
              style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
              styles={{ body: { color: 'var(--text)' } }}
            >
              <Title level={4} style={{ color: 'var(--text)' }}>About</Title>
              <Paragraph style={{ color: 'var(--text-secondary)', fontSize: 15 }}>
                {artifact.description || 'No description available.'}
              </Paragraph>

              {/* Wikipedia excerpt */}
              {wiki?.extract && (
                <>
                  <Divider />
                  <div>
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
                  </div>
                </>
              )}
            </Card>

            {/* Details table */}
            <Card
              style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
              styles={{ body: { color: 'var(--text)' } }}
            >
              <Title level={4} style={{ color: 'var(--text)' }}>Details</Title>
              <Descriptions
                column={1}
                size="small"
                styles={{
                  label: { color: 'var(--text-muted)' },
                  content: { color: 'var(--text)' },
                }}
              >
                {artifact.yearCreated && (
                  <Descriptions.Item label="Year Created">{artifact.yearCreated}</Descriptions.Item>
                )}
                {artifact.era && (
                  <Descriptions.Item label="Era / Period">{artifact.era}</Descriptions.Item>
                )}
                {artifact.medium && (
                  <Descriptions.Item label="Medium">{artifact.medium}</Descriptions.Item>
                )}
                {artifact.dimensions && (
                  <Descriptions.Item label="Dimensions">{formatDimensions(artifact.dimensions) || '—'}</Descriptions.Item>
                )}
                {artifact.originCountry && (
                  <Descriptions.Item label="Origin">{artifact.originCountry}</Descriptions.Item>
                )}
                {artifact.place?.name && (
                  <Descriptions.Item label="Currently At">
                    <Link to={`/places/${artifact.place._id || artifact.place}`} className="text-[var(--primary)] hover:underline">
                      {artifact.place.name}
                    </Link>
                  </Descriptions.Item>
                )}
              </Descriptions>
            </Card>

            {/* Images gallery */}
            {artifact.images?.length > 0 && (
              <Card
                style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
                styles={{ body: { color: 'var(--text)' } }}
              >
                <Title level={4} style={{ color: 'var(--text)' }}>Gallery</Title>
                <Image.PreviewGroup>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {artifact.images.map((img, i) => (
                      <Image
                        key={i}
                        src={img.url || img.thumbnailUrl}
                        fallback="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='160' fill='%23334155'%3E%3Crect width='200' height='160' rx='8'/%3E%3Ctext x='50%25' y='50%25' text-anchor='middle' dy='.3em' fill='%2394a3b8' font-size='14'%3ENo image%3C/text%3E%3C/svg%3E"
                        alt={img.caption || artifact.title}
                        className="rounded-lg object-cover"
                        height={160}
                        width="100%"
                        style={{ objectFit: 'cover' }}
                      />
                    ))}
                  </div>
                </Image.PreviewGroup>
              </Card>
            )}

            {/* Reviews */}
            {reviews.length > 0 && (
              <Card
                style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
                styles={{ body: { color: 'var(--text)' } }}
              >
                <Title level={4} style={{ color: 'var(--text)' }}>
                  Reviews ({reviews.length})
                </Title>
                <div className="space-y-4">
                  {reviews.slice(0, 5).map((r) => (
                    <div
                      key={r._id}
                      className="p-3 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)]"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Text strong style={{ color: 'var(--text)' }}>
                          {r.user?.name || 'Anonymous'}
                        </Text>
                        <Rate disabled defaultValue={r.rating} style={{ fontSize: 14 }} />
                      </div>
                      {r.text && (
                        <Paragraph style={{ color: 'var(--text-secondary)', marginBottom: 0, fontSize: 13 }}>
                          {r.text}
                        </Paragraph>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>

          {/* ── Sidebar (1 col) ───────────────────────────── */}
          <div className="space-y-6">
            {/* Map */}
            {coords && (
              <Card
                title={<span style={{ color: 'var(--text)' }}><EnvironmentOutlined /> Location</span>}
                style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
                styles={{ header: { borderColor: 'var(--glass-border)' }, body: { padding: 0 } }}
              >
                <MapView
                  lat={coords[1]}
                  lng={coords[0]}
                  zoom={13}
                  markers={mapMarkers}
                  height="220px"
                  className="rounded-b-xl"
                  fitMarkers={false}
                />
                {directionsUrl && (
                  <div className="p-3">
                    <a href={directionsUrl} target="_blank" rel="noreferrer">
                      <Button type="primary" icon={<CompassOutlined />} block>
                        Get Directions
                      </Button>
                    </a>
                  </div>
                )}
              </Card>
            )}

            {/* Weather */}
            {weather?.current && (
              <Card
                title={<span style={{ color: 'var(--text)' }}><CloudOutlined /> Weather Now</span>}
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
                {weather.current.humidity && (
                  <Text style={{ color: 'var(--text-muted)', fontSize: 12, display: 'block', marginTop: 4 }}>
                    Humidity: {safeRound(weather.current.humidity)}% &nbsp;|&nbsp; Wind: {Number(weather.current.windSpeed ?? weather.current.wind?.speed ?? 0).toFixed(1)} m/s
                  </Text>
                )}
              </Card>
            )}

            {/* External links */}
            <Card
              title={<span style={{ color: 'var(--text)' }}><LinkOutlined /> Links</span>}
              style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
              styles={{ header: { borderColor: 'var(--glass-border)' } }}
            >
              <Space orientation="vertical" className="w-full">
                {artifact.sourceUrl && (
                  <a href={artifact.sourceUrl} target="_blank" rel="noreferrer">
                    <Button block>Wikipedia Article</Button>
                  </a>
                )}
                {wiki?.url && !artifact.sourceUrl && (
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

            {/* Rating */}
            {artifact.averageRating > 0 && (
              <Card
                style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
              >
                <div className="flex items-center gap-3">
                  <Rate disabled defaultValue={artifact.averageRating} allowHalf />
                  <Text style={{ color: 'var(--text)', fontWeight: 600 }}>
                    {Number(artifact.averageRating).toFixed(1)}
                  </Text>
                  <Text style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                    ({artifact.totalReviews || reviews.length} reviews)
                  </Text>
                </div>
              </Card>
            )}
          </div>
        </div>

        {/* ── Related artifacts ────────────────────────────── */}
        {related.length > 0 && (
          <div>
            <Title level={4} style={{ color: 'var(--text)', marginBottom: 16 }}>
              Related Artifacts
            </Title>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {related.slice(0, 4).map((r) => (
                <Card
                  key={r._id}
                  hoverable
                  onClick={() => navigate(`/explore/${r._id}`)}
                  cover={
                    safeArtifactImage(r.imageUrl, r.images?.[0]?.thumbnailUrl, r.images?.[0]?.url) ? (
                      <img
                        alt={r.title}
                        src={safeArtifactImage(r.imageUrl, r.images?.[0]?.thumbnailUrl, r.images?.[0]?.url)}
                        onError={onImageError}
                        className="h-36 object-cover"
                      />
                    ) : (
                      <div className="h-36 bg-gradient-to-br from-[var(--primary)]/20 via-[var(--surface)] to-[var(--accent)]/20 flex items-center justify-center">
                        <span className="text-xs text-[var(--text-muted)] px-3 text-center line-clamp-2">{r.title}</span>
                      </div>
                    )
                  }
                  style={{ background: 'var(--card)', borderColor: 'var(--glass-border)' }}
                >
                  <Card.Meta
                    title={<span style={{ color: 'var(--text)' }}>{r.title}</span>}
                    description={
                      <span style={{ color: 'var(--text-muted)' }}>
                        {r.place?.name || r.originCountry || ''}
                      </span>
                    }
                  />
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
};

export default ArtifactDetail;
