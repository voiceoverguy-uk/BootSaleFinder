import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface GoogleMapProps {
  address?: string;
  what3words?: string | null;
  className?: string;
  height?: string;
}

declare global {
  interface Window {
    google: any;
    initMapCallback: () => void;
  }
}

export function GoogleMap({ address, what3words, className = '', height = '300px' }: GoogleMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapInstance, setMapInstance] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Helper to determine if we have location data
  const hasLocationData = !!address || !!(what3words && what3words.length > 0);

  // Load Google Maps API
  useEffect(() => {
    if (window.google?.maps) {
      setMapLoaded(true);
      return;
    }

    const loadGoogleMapsAPI = async () => {
      try {
        // Get API key from server
        const response = await fetch('/api/config');
        const data = await response.json();
        const apiKey = data.googleApiKey;

        if (!apiKey) {
          setMapError('Google Maps API key is missing');
          setIsLoading(false);
          return;
        }

        // Define callback for when API loads
        window.initMapCallback = () => {
          setMapLoaded(true);
        };

        // Create script element
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&callback=initMapCallback`;
        script.async = true;
        script.onerror = () => {
          setMapError('Failed to load Google Maps API');
          setIsLoading(false);
        };

        // Add to document
        document.head.appendChild(script);
      } catch (error) {
        console.error('Error loading Google Maps API:', error);
        setMapError('Failed to load Google Maps API');
        setIsLoading(false);
      }
    };

    loadGoogleMapsAPI();

    return () => {
      window.initMapCallback = () => {};
    };
  }, []);

  // Initialize map when API is loaded
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || !hasLocationData) return;

    setIsLoading(true);

    // Initialize map
    const map = new window.google.maps.Map(mapRef.current, {
      center: { lat: 54.7023545, lng: -3.2765753 }, // Default to center of UK
      zoom: 14,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
    });

    setMapInstance(map);

    // If we have an address, geocode it
    if (address) {
      const geocoder = new window.google.maps.Geocoder();
      
      geocoder.geocode({ address }, (results: any, status: any) => {
        if (status === 'OK' && results[0]) {
          const location = results[0].geometry.location;
          
          map.setCenter(location);
          
          new window.google.maps.Marker({
            map,
            position: location,
            animation: window.google.maps.Animation.DROP,
          });
        } else {
          console.error('Geocoding failed:', status);
          if (what3words) {
            // We have a fallback to What3Words
            setMapError('Could not find location on Google Maps. Try the What3Words link below.');
          } else {
            setMapError('Could not find this location on the map');
          }
        }
        setIsLoading(false);
      });
    } else {
      // If we only have What3Words
      setMapError('Map view unavailable for What3Words location');
      setIsLoading(false);
    }
  }, [mapLoaded, address, what3words, hasLocationData]);

  // Show loading state
  if (isLoading && hasLocationData) {
    return (
      <div 
        className={`flex items-center justify-center bg-gray-100 rounded-lg ${className}`} 
        style={{ height }}
      >
        <div className="text-center p-4">
          <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto mb-2" />
          <p className="text-gray-600">Loading map...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (mapError) {
    return (
      <div 
        className={`flex items-center justify-center bg-gray-50 border border-gray-200 rounded-lg ${className}`} 
        style={{ height }}
      >
        <div className="text-center p-4 max-w-md">
          <AlertCircle className="h-8 w-8 text-amber-500 mx-auto mb-3" />
          <p className="text-gray-700 mb-3">{mapError}</p>
          
          {what3words && what3words.length > 0 && (
            <div className="mt-2">
              <a 
                href={`https://what3words.com/${what3words.replace(/^\/+/, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block"
              >
                <Button className="bg-primary hover:bg-primary/90">
                  <MapPin className="h-4 w-4 mr-2" />
                  Open What3Words Location
                </Button>
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Show map
  return (
    <div className={`relative rounded-lg overflow-hidden ${className}`}>
      <div 
        ref={mapRef} 
        className="w-full" 
        style={{ height }}
      />
      
      {what3words && what3words.length > 0 && (
        <div className="absolute bottom-4 right-4">
          <a 
            href={`https://what3words.com/${what3words.replace(/^\/+/, '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block"
          >
            <Button className="bg-white text-primary border border-primary hover:bg-gray-50 shadow-md">
              <MapPin className="h-4 w-4 mr-2" />
              View on What3Words
            </Button>
          </a>
        </div>
      )}
    </div>
  );
}