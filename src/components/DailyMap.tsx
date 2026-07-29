import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { TracePoint, DetectedStop } from '../types';

interface DailyMapProps {
  path: TracePoint[];
  stops: DetectedStop[];
  onStopClick?: (stop: DetectedStop) => void;
}

const DailyMap: React.FC<DailyMapProps> = ({ path, stops, onStopClick }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);

  useEffect(() => {
    // On affiche la carte s'il y a au moins un point de tracé OU un arrêt
    const hasTrace = path && path.length > 0;
    const hasStops = stops && stops.length > 0;

    if (!mapContainerRef.current || mapRef.current || (!hasTrace && !hasStops)) return;

    // Initialisation
    mapRef.current = L.map(mapContainerRef.current, {
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
      dragging: true,
      touchZoom: true
    });

    // Ajout des boutons de zoom en haut à droite
    L.control.zoom({
      position: 'topright'
    }).addTo(mapRef.current);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png').addTo(mapRef.current);

    const bounds = L.latLngBounds([]);

    // Tracé
    if (hasTrace) {
      const latlngs: L.LatLngTuple[] = path.map(p => [p.lat, p.lng]);
      L.polyline(latlngs, {
        color: '#2563eb',
        weight: 3,
        opacity: 0.6
      }).addTo(mapRef.current);
      
      // On étend les limites avec tous les points du tracé
      latlngs.forEach(ll => bounds.extend(ll));
    }

    // Arrêts
    stops.forEach(stop => {
      const nameLower = stop.name?.toLowerCase() || "";
      const isLunch = nameLower.includes("déjeuner") || nameLower.includes("dejeuner") || nameLower.includes("lunch");
      
      let marker;
      if (isLunch) {
        const lunchIcon = L.divIcon({
          className: 'lunch-marker-static',
          html: '<div class="flex items-center justify-center bg-amber-400 border-2 border-white rounded-full w-5 h-5 shadow-sm text-[10px] cursor-pointer">🍴</div>',
          iconSize: [20, 20],
          iconAnchor: [10, 10]
        });
        marker = L.marker([stop.lat, stop.lng], { icon: lunchIcon }).addTo(mapRef.current);
      } else {
        const isNamed = !!stop.name;
        marker = L.circleMarker([stop.lat, stop.lng], {
          radius: isNamed ? 6 : 5,
          fillColor: isNamed ? '#10b981' : '#ef4444', 
          color: 'white',
          weight: 1.5,
          opacity: 1,
          fillOpacity: 0.9,
          className: 'cursor-pointer'
        }).addTo(mapRef.current);
        
        marker.bindTooltip(stop.name || "Arrêt détecté (> 5min)", { direction: 'top', className: 'text-[8px] font-bold' });
      }

      // Ajout de l'événement de clic pour modification
      marker.on('click', (e: any) => {
        L.DomEvent.stopPropagation(e);
        if (onStopClick) onStopClick(stop);
      });

      // On étend les limites avec la position de l'arrêt
      bounds.extend([stop.lat, stop.lng] as L.LatLngTuple);
    });

    // Ajustement de la vue pour tout voir
    if (bounds.isValid()) {
      mapRef.current.fitBounds(bounds, { padding: [30, 30] });
    } else if (hasTrace && path.length === 1) {
       // Cas spécial : un seul point de trace et pas d'arrêts
       mapRef.current.setView([path[0].lat, path[0].lng], 15);
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [path, stops, onStopClick]);

  return (
    <div className="w-full h-48 rounded-2xl overflow-hidden border border-gray-100 shadow-sm relative">
      <div ref={mapContainerRef} className="w-full h-full" />
      <div className="absolute bottom-2 right-2 bg-white/80 backdrop-blur-md px-2 py-0.5 rounded-lg border border-gray-200 pointer-events-none z-[1000]">
        <span className="text-[7px] font-black text-gray-400 uppercase">Historique Trajet</span>
      </div>
    </div>
  );
};

export default DailyMap;