import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';

/* ── Fix Leaflet default icon path (broken by bundlers) ────── */
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

/* ── Helper to auto-fit bounds when markers change ─────────── */
function FitBounds({ markers }) {
  const map = useMap();
  useEffect(() => {
    if (!markers || markers.length === 0) return;
    const bounds = L.latLngBounds(markers.map(m => [m.lat, m.lng]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
  }, [markers, map]);
  return null;
}

/**
 * Reusable Leaflet map component.
 *
 * @param {Object}   props
 * @param {number}   [props.lat=20.5937]      Centre latitude  (default: India)
 * @param {number}   [props.lng=78.9629]      Centre longitude
 * @param {number}   [props.zoom=5]           Initial zoom
 * @param {{lat:number,lng:number,title?:string,popup?:React.ReactNode}[]} [props.markers]
 * @param {boolean}  [props.fitMarkers=true]  Auto-fit bounds to markers
 * @param {string}   [props.className]        Extra CSS classes for wrapper
 * @param {string}   [props.height='300px']   Map height
 * @param {Function} [props.onMarkerClick]    (marker, index) => void
 */
export default function MapView({
  lat = 20.5937,
  lng = 78.9629,
  zoom = 5,
  markers = [],
  fitMarkers = true,
  className = '',
  height = '300px',
  onMarkerClick,
}) {
  return (
    <div className={`rounded-xl overflow-hidden border border-[var(--glass-border)] ${className}`} style={{ height }}>
      <MapContainer
        center={[lat, lng]}
        zoom={zoom}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {fitMarkers && markers.length > 0 && <FitBounds markers={markers} />}

        {markers.map((m, i) => (
          <Marker
            key={`${m.lat}-${m.lng}-${i}`}
            position={[m.lat, m.lng]}
            eventHandlers={onMarkerClick ? { click: () => onMarkerClick(m, i) } : undefined}
          >
            {(m.title || m.popup) && (
              <Popup>
                {m.popup || (
                  <div className="text-sm font-medium">{m.title}</div>
                )}
              </Popup>
            )}
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
