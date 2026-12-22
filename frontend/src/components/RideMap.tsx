import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapRider } from '../hooks/useRiderSearch';

interface Point {
  latitude: number;
  longitude: number;
}

interface RideMapProps {
  pickup: Point;
  destination?: Point | null;
  path?: Array<[number, number]> | null;
  riders?: MapRider[];
  scanning?: boolean;
  /** keep rider and route in view while the rider is moving */
  following?: boolean;
  radiusMeters?: number;
  riderEmoji?: string;
  height?: number;
}

const dotIcon = (cls: string) =>
  L.divIcon({ className: '', html: `<div class="qk-map-pin ${cls}"></div>`, iconSize: [22, 22], iconAnchor: [11, 11] });

export const RideMap: React.FC<RideMapProps> = ({
  pickup,
  destination,
  path,
  riders = [],
  scanning = false,
  following = false,
  radiusMeters = 400,
  riderEmoji = '🚕',
  height = 280
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<{ route?: L.Layer; pickup?: L.Marker; dest?: L.Marker; radar?: L.Marker; ring?: L.Circle; riders: L.LayerGroup } | null>(null);

  // create the map once
  useEffect(() => {
    if (!hostRef.current || mapRef.current) return;
    const map = L.map(hostRef.current, { zoomControl: false, attributionControl: true }).setView(
      [pickup.latitude, pickup.longitude],
      14
    );
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    mapRef.current = map;
    layersRef.current = { riders: L.layerGroup().addTo(map) };
    const fix = window.setTimeout(() => map.invalidateSize(), 150);
    return () => {
      window.clearTimeout(fix);
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // pickup / destination / route
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;

    layers.pickup?.remove();
    layers.dest?.remove();
    layers.route?.remove();

    layers.pickup = L.marker([pickup.latitude, pickup.longitude], { icon: dotIcon('qk-map-pin-pickup') }).addTo(map);
    const bounds = L.latLngBounds([[pickup.latitude, pickup.longitude]]);

    if (destination) {
      layers.dest = L.marker([destination.latitude, destination.longitude], { icon: dotIcon('qk-map-pin-dest') }).addTo(map);
      bounds.extend([destination.latitude, destination.longitude]);
      const line: Array<[number, number]> =
        path && path.length > 1
          ? path
          : [
              [pickup.latitude, pickup.longitude],
              [destination.latitude, destination.longitude]
            ];
      layers.route = L.polyline(line, { color: '#111111', weight: 5, opacity: 0.9, dashArray: path && path.length > 1 ? undefined : '8 8' }).addTo(map);
      line.forEach((p) => bounds.extend(p));
    }

    if (!scanning) map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
  }, [pickup.latitude, pickup.longitude, destination?.latitude, destination?.longitude, path, scanning]);

  // radar scan
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;
    layers.radar?.remove();
    layers.ring?.remove();
    if (scanning) {
      layers.radar = L.marker([pickup.latitude, pickup.longitude], {
        icon: L.divIcon({
          className: '',
          html: '<div class="qk-radar"><span></span><span></span><span></span></div>',
          iconSize: [240, 240],
          iconAnchor: [120, 120]
        }),
        interactive: false,
        zIndexOffset: -500
      }).addTo(map);
      map.setView([pickup.latitude, pickup.longitude], 15, { animate: true });
    }
  }, [scanning, pickup.latitude, pickup.longitude]);

  // search radius ring grows while scanning
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;
    if (scanning) {
      if (!layers.ring) {
        layers.ring = L.circle([pickup.latitude, pickup.longitude], {
          radius: radiusMeters,
          color: '#111111',
          weight: 1.5,
          fillColor: '#111111',
          fillOpacity: 0.07
        }).addTo(map);
      } else {
        layers.ring.setRadius(radiusMeters);
      }
    }
  }, [scanning, radiusMeters, pickup.latitude, pickup.longitude]);

  // keep the moving rider and pickup/destination in view
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !following || riders.length === 0) return;
    const b = L.latLngBounds([[pickup.latitude, pickup.longitude]]);
    if (destination) b.extend([destination.latitude, destination.longitude]);
    riders.forEach((r) => b.extend([r.lat, r.lng]));
    map.fitBounds(b, { padding: [40, 40], maxZoom: 16, animate: true });
  }, [following, riders, pickup.latitude, pickup.longitude, destination?.latitude, destination?.longitude]);

  // rider markers
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;
    layers.riders.clearLayers();
    riders.forEach((r) => {
      L.marker([r.lat, r.lng], {
        icon: L.divIcon({
          className: '',
          html: `<div class="qk-map-rider">${riderEmoji}</div>`,
          iconSize: [34, 34],
          iconAnchor: [17, 17]
        }),
        interactive: false
      }).addTo(layers.riders);
    });
  }, [riders, riderEmoji]);

  return <div ref={hostRef} className="qk-map" style={{ height }} role="img" aria-label="Ride map" />;
};
