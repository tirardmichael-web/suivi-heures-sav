
import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { TracePoint, DetectedStop } from '../types';

interface LiveRadarMapProps {
  userCoords: { lat: number; lng: number } | null;
  locations: { lat: number; lng: number; name: string; type: 'home' | 'client' }[];
  path: TracePoint[];
  stops: DetectedStop[];
  threshold: number;
  onStopClick?: (stop: DetectedStop) => void;
}

const LiveRadarMap: React.FC<LiveRadarMapProps> = ({ userCoords, locations, path, stops, threshold, onStopClick }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const userMarkerRef = useRef<any>(null);
  const pathLayerRef = useRef<any>(null);
  const stopMarkersRef = useRef<any[]>([]);
  const locationMarkersRef = useRef<any[]>([]);
  
  // État pour gérer le centrage automatique (comme Google Maps)
  const [autoCenter, setAutoCenter] = useState(true);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialLat = userCoords?.lat || 46.603354;
    const initialLng = userCoords?.lng || 1.888334;
    const zoom = userCoords ? 15 : 6;

    mapRef.current = L.map(mapContainerRef.current, {
      zoomControl: false,
      attributionControl: false
    }).setView([initialLat, initialLng], zoom);

    // Ajout des boutons de zoom en haut à droite
    L.control.zoom({
      position: 'topright'
    }).addTo(mapRef.current);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19
    }).addTo(mapRef.current);

    // Si l'utilisateur déplace la carte manuellement, on désactive le centrage auto
    mapRef.current.on('dragstart', () => {
      setAutoCenter(false);
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  const handleRecenter = () => {
    if (userCoords && mapRef.current) {
      setAutoCenter(true);
      mapRef.current.flyTo([userCoords.lat, userCoords.lng], 15, { duration: 0.5 });
    }
  };

  // Mise à jour du tracé et de la position
  useEffect(() => {
    if (!mapRef.current) return;

    // Position Utilisateur
    if (userCoords) {
      if (!userMarkerRef.current) {
        const userIcon = L.divIcon({
          className: 'user-marker',
          html: '<div class="user-location-pulse"></div>',
          iconSize: [14, 14],
          iconAnchor: [7, 7]
        });
        userMarkerRef.current = L.marker([userCoords.lat, userCoords.lng], { icon: userIcon, zIndexOffset: 1000 }).addTo(mapRef.current);
      } else {
        userMarkerRef.current.setLatLng([userCoords.lat, userCoords.lng]);
      }

      // On centre la carte uniquement si le mode auto est actif
      if (autoCenter) {
        mapRef.current.panTo([userCoords.lat, userCoords.lng], { animate: true, easeLinearity: 0.5 });
      }
    }

    // Polyline du parcours
    if (pathLayerRef.current) pathLayerRef.current.remove();
    if (path.length > 1) {
      const latlngs: L.LatLngTuple[] = path.map(p => [p.lat, p.lng]);
      pathLayerRef.current = L.polyline(latlngs, {
        color: '#2563eb',
        weight: 3,
        opacity: 0.5,
        dashArray: '5, 10'
      }).addTo(mapRef.current);
    }

    // Nettoyage des anciens marqueurs
    stopMarkersRef.current.forEach(m => m.remove());
    stopMarkersRef.current = [];
    locationMarkersRef.current.forEach(m => m.remove());
    locationMarkersRef.current = [];

    // Marqueurs de Lieux Enregistrés (Clients/Domicile)
    locations.forEach(loc => {
      const isHome = loc.type === 'home';
      const color = isHome ? '#2563eb' : '#f59e0b';
      
      const marker = L.circleMarker([loc.lat, loc.lng], {
        radius: 7,
        fillColor: color,
        color: 'white',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9
      }).addTo(mapRef.current);

      const zone = L.circle([loc.lat, loc.lng], {
        radius: threshold,
        color: color,
        fillColor: color,
        fillOpacity: 0.05,
        weight: 1,
        dashArray: '5, 5'
      }).addTo(mapRef.current);

      marker.bindTooltip(loc.name, { 
        permanent: false, 
        direction: 'top',
        className: 'font-black text-[9px] uppercase rounded-lg border-none shadow-lg px-2' 
      });

      locationMarkersRef.current.push(marker, zone);
    });

    // Marqueurs d'Arrêts Détectés
    stops.forEach(stop => {
      const nameLower = stop.name?.toLowerCase() || "";
      const isLunch = nameLower.includes("déjeuner") || nameLower.includes("dejeuner") || nameLower.includes("lunch");
      const isNamed = !!stop.name && !isLunch;
      
      let stopMarker;
      if (isLunch) {
        // Icône spéciale pour la pause déjeuner
        const lunchIcon = L.divIcon({
          className: 'lunch-marker',
          html: '<div class="flex items-center justify-center bg-amber-400 border-2 border-white rounded-full w-6 h-6 shadow-md text-[12px]">🍴</div>',
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        });
        stopMarker = L.marker([stop.lat, stop.lng], { icon: lunchIcon, zIndexOffset: 500 }).addTo(mapRef.current);
        
        // Clic aussi possible sur le déjeuner pour le renommer (ex: préciser le resto)
        stopMarker.on('click', (e: any) => {
           L.DomEvent.stopPropagation(e);
           if (onStopClick) onStopClick(stop);
        });
      } else {
        // STYLE DES ARRETS (> 5 MIN) : ROUGE VIF pour être bien visible
        stopMarker = L.circleMarker([stop.lat, stop.lng], {
          radius: isNamed ? 8 : 7, 
          fillColor: isNamed ? '#10b981' : '#ef4444', 
          color: 'white',
          weight: 2,
          opacity: 1,
          fillOpacity: 1
        }).addTo(mapRef.current);

        if (!isNamed) {
          stopMarker.bindTooltip("Arrêt détecté (> 5min)", { 
            direction: 'top',
            className: 'text-[9px] font-black text-red-500'
          });
          stopMarker.on('click', (e: any) => {
            L.DomEvent.stopPropagation(e);
            if (onStopClick) onStopClick(stop);
          });
        }
      }

      if (stop.name) {
         stopMarker.bindTooltip(stop.name, { direction: 'top', className: 'text-[8px] font-bold' });
      }

      stopMarkersRef.current.push(stopMarker);
    });

  }, [userCoords, locations, path, stops, threshold, autoCenter]);

  return (
    <div className="w-full h-64 rounded-[32px] overflow-hidden border-2 border-gray-100 shadow-inner relative group">
      <div ref={mapContainerRef} className="w-full h-full" />
      
      <div className="absolute top-4 left-4 z-[10] flex flex-col space-y-2 pointer-events-none">
        <div className="bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-2xl border border-white/50 shadow-sm">
          <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Radar Live</p>
          <div className="flex items-center space-x-2">
            <span className="w-1.5 h-1.5 bg-success rounded-full animate-pulse"></span>
            <span className="text-[10px] font-black text-gray-700">Tracking Actif</span>
          </div>
        </div>
      </div>

      {/* Bouton de Recentrage (Style Google Maps) */}
      <div className="absolute bottom-4 right-4 z-[20]">
        <button 
          onClick={handleRecenter}
          className={`w-10 h-10 rounded-full shadow-md flex items-center justify-center transition-all active:scale-90 ${
            autoCenter 
              ? 'bg-blue-500 text-white' 
              : 'bg-white text-gray-600 hover:text-blue-500'
          }`}
          aria-label="Recentrer"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default LiveRadarMap;
