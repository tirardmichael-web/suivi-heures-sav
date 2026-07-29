
/**
 * Calcule la distance en mètres entre deux points GPS
 */
export const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371e3; // Rayon de la Terre en mètres
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

export const getCurrentPosition = (): Promise<GeolocationPosition> => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Géolocalisation non supportée"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 5000,
      maximumAge: 0
    });
  });
};

export const findNearestLocation = (
  lat: number,
  lng: number,
  locations: { lat: number; lng: number; name: string }[],
  threshold: number = 150
) => {
  if (locations.length === 0) return null;
  
  const nearest = locations
    .map(loc => ({ ...loc, distance: calculateDistance(lat, lng, loc.lat, loc.lng) }))
    .sort((a, b) => a.distance - b.distance)[0];
    
  return nearest.distance <= threshold ? nearest : null;
};
