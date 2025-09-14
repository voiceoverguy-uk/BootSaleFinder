import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, AlertCircle, Car } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CarBootSale } from '@shared/schema';

interface SearchResultsMapProps {
  searchLocation: string;
  searchRadius: number;
  results: CarBootSale[];
  className?: string;
  height?: string;
}

declare global {
  interface Window {
    google: any;
    initMapCallback: () => void;
  }
}

export function SearchResultsMap({ 
  searchLocation, 
  searchRadius, 
  results = [], 
  className = '', 
  height = '400px' 
}: SearchResultsMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapInstance, setMapInstance] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [markers, setMarkers] = useState<any[]>([]);
  const [infoWindow, setInfoWindow] = useState<any>(null);
  const [radiusCircle, setRadiusCircle] = useState<any>(null);

  // Helper to determine if we have location data
  const hasLocationData = !!searchLocation;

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
    let loadingTimeout: NodeJS.Timeout;
    
    if (!mapLoaded || !mapRef.current || !hasLocationData) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    
    // Add a timeout to prevent infinite loading
    loadingTimeout = setTimeout(() => {
      console.warn('Map initialization timeout after 10 seconds');
      setIsLoading(false);
      setMapError('Map initialization timed out. Please try refreshing the page.');
    }, 10000);

    // Initialize map
    const map = new window.google.maps.Map(mapRef.current, {
      center: { lat: 54.7023545, lng: -3.2765753 }, // Default to center of UK
      zoom: 11,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      zoomControl: true,
    });

    setMapInstance(map);

    // Create info window
    const infoWin = new window.google.maps.InfoWindow();
    setInfoWindow(infoWin);

    // Geocode the search location
    if (searchLocation) {
      console.log('Attempting to geocode search location:', searchLocation);
      
      try {
        const geocoder = new window.google.maps.Geocoder();
        
        // For UK addresses, append "UK" if it's not already included
        let searchAddress = searchLocation;
        if (!searchAddress.toLowerCase().includes('uk') && 
            !searchAddress.toLowerCase().includes('united kingdom')) {
          searchAddress = `${searchAddress}, UK`;
        }
        
        console.log('Using geocoder with search address:', searchAddress);
        
        geocoder.geocode({ address: searchAddress }, (results: any, status: any) => {
          console.log('Geocoder response for search location:', status, results && results.length ? 'with results' : 'no results');
          if (loadingTimeout) clearTimeout(loadingTimeout);
          
          if (status === 'OK' && results && results.length > 0) {
            const location = results[0].geometry.location;
            console.log('Found search location:', location.lat(), location.lng());
            
            // Center map on search location
            map.setCenter(location);
            
            // Add search location marker
            new window.google.maps.Marker({
              map,
              position: location,
              title: `Search Center: ${searchLocation}`,
              icon: {
                url: 'data:image/svg+xml;base64,' + btoa(`
                  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#1e40af" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                    <circle cx="12" cy="10" r="3"/>
                  </svg>
                `),
                scaledSize: new window.google.maps.Size(32, 32),
                anchor: new window.google.maps.Point(16, 32)
              }
            });

            // Add radius circle
            const circle = new window.google.maps.Circle({
              strokeColor: '#dc2626',
              strokeOpacity: 0.9,
              strokeWeight: 4,
              fillColor: '#dc2626',
              fillOpacity: 0.15,
              map,
              center: location,
              radius: searchRadius * 1609.344, // Convert miles to meters
            });
            setRadiusCircle(circle);

            // Adjust zoom to fit the circle
            const bounds = new window.google.maps.LatLngBounds();
            bounds.extend(location);
            
            // Add points around the circle to the bounds
            const earthRadius = 6371000; // Earth's radius in meters
            const radiusInMeters = searchRadius * 1609.344;
            const lat = location.lat() * Math.PI / 180;
            const lng = location.lng() * Math.PI / 180;
            
            for (let i = 0; i < 8; i++) {
              const angle = (i * 45) * Math.PI / 180;
              const deltaLat = radiusInMeters * Math.cos(angle) / earthRadius;
              const deltaLng = radiusInMeters * Math.sin(angle) / (earthRadius * Math.cos(lat));
              
              const pointLat = lat + deltaLat;
              const pointLng = lng + deltaLng;
              
              bounds.extend(new window.google.maps.LatLng(
                pointLat * 180 / Math.PI,
                pointLng * 180 / Math.PI
              ));
            }
            
            map.fitBounds(bounds);
            
            // Set zoom to show the full radius area based on search radius
            setTimeout(() => {
              let zoomLevel;
              if (searchRadius <= 1) {
                zoomLevel = 14; // Close zoom for 1 mile
              } else if (searchRadius <= 5) {
                zoomLevel = 12; // Medium zoom for 5 miles
              } else if (searchRadius <= 10) {
                zoomLevel = 11; // Good zoom for 10 miles
              } else if (searchRadius <= 25) {
                zoomLevel = 9; // Wider zoom for 25 miles
              } else {
                zoomLevel = 8; // Very wide zoom for 50+ miles
              }
              map.setZoom(zoomLevel);
            }, 100);
            
            // Add markers for car boot sales
            addCarBootSaleMarkers(map, infoWin);
            
          } else {
            console.error('Geocoding failed for search location:', status);
            
            // Try a more generic geocoding with just the city/town name
            const simplifiedAddress = searchLocation.split(',')[0];
            console.log('Trying simplified search address:', simplifiedAddress);
            
            geocoder.geocode({ address: `${simplifiedAddress}, UK` }, (simpleResults: any, simpleStatus: any) => {
              if (loadingTimeout) clearTimeout(loadingTimeout);
              if (simpleStatus === 'OK' && simpleResults && simpleResults.length > 0) {
                const location = simpleResults[0].geometry.location;
                console.log('Found location with simplified search address:', location.lat(), location.lng());
                
                map.setCenter(location);
                
                // Add search location marker
                new window.google.maps.Marker({
                  map,
                  position: location,
                  title: `Search Center: ${searchLocation}`,
                  icon: {
                    url: 'data:image/svg+xml;base64,' + btoa(`
                      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#1e40af" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                        <circle cx="12" cy="10" r="3"/>
                      </svg>
                    `),
                    scaledSize: new window.google.maps.Size(32, 32),
                    anchor: new window.google.maps.Point(16, 32)
                  }
                });

                // Add radius circle
                const circle = new window.google.maps.Circle({
                  strokeColor: '#dc2626',
                  strokeOpacity: 0.9,
                  strokeWeight: 4,
                  fillColor: '#dc2626',
                  fillOpacity: 0.15,
                  map,
                  center: location,
                  radius: searchRadius * 1609.344, // Convert miles to meters
                });
                setRadiusCircle(circle);

                // Set zoom to show the full radius area based on search radius
                let zoomLevel;
                if (searchRadius <= 1) {
                  zoomLevel = 14; // Close zoom for 1 mile
                } else if (searchRadius <= 5) {
                  zoomLevel = 12; // Medium zoom for 5 miles
                } else if (searchRadius <= 10) {
                  zoomLevel = 11; // Good zoom for 10 miles
                } else if (searchRadius <= 25) {
                  zoomLevel = 9; // Wider zoom for 25 miles
                } else {
                  zoomLevel = 8; // Very wide zoom for 50+ miles
                }
                map.setZoom(zoomLevel);

                // Add markers for car boot sales
                addCarBootSaleMarkers(map, infoWin);
                
              } else {
                console.error('Simplified geocoding failed for search location:', simpleStatus);
                setMapError('Could not find the search location on the map. Please check the location.');
                setIsLoading(false);
              }
            });
          }
        });
      } catch (error) {
        console.error('Error during geocoding search location:', error);
        if (loadingTimeout) clearTimeout(loadingTimeout);
        setMapError('Error processing the search location');
        setIsLoading(false);
      }
    } else {
      setIsLoading(false);
    }
    
    // Cleanup function
    return () => {
      if (loadingTimeout) {
        clearTimeout(loadingTimeout);
      }
    };
  }, [mapLoaded, searchLocation, searchRadius, results]);

  // Function to add car boot sale markers
  const addCarBootSaleMarkers = (map: any, infoWin: any) => {
    // Clear existing markers
    markers.forEach(marker => marker.setMap(null));
    
    const newMarkers: any[] = [];
    
    results.forEach((sale, index) => {
      // Try to geocode each car boot sale location
      if (sale.address) {
        const geocoder = new window.google.maps.Geocoder();
        
        let saleAddress = sale.address;
        if (!saleAddress.toLowerCase().includes('uk') && 
            !saleAddress.toLowerCase().includes('united kingdom')) {
          saleAddress = `${saleAddress}, UK`;
        }
        
        geocoder.geocode({ address: saleAddress }, (results: any, status: any) => {
          if (status === 'OK' && results && results.length > 0) {
            const location = results[0].geometry.location;
            
            // Create marker for car boot sale
            const marker = new window.google.maps.Marker({
              map,
              position: location,
              title: sale.name,
              icon: {
                url: 'data:image/svg+xml;base64,' + btoa(`
                  <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                    <path d="M8 11h.01M16 11h.01M12 7c1.1 0 2 .9 2 2v2c0 1.1-.9 2-2 2s-2-.9-2-2V9c0-1.1.9-2 2-2z"/>
                  </svg>
                `),
                scaledSize: new window.google.maps.Size(28, 28),
                anchor: new window.google.maps.Point(14, 28)
              }
            });

            // Add click listener for info window
            marker.addListener('click', () => {
              const content = `
                <div class="p-3 max-w-sm">
                  <h3 class="font-bold text-lg mb-2">${sale.name}</h3>
                  <p class="text-sm text-gray-600 mb-2">📍 ${sale.address}</p>
                  <p class="text-sm mb-2"><strong>Day:</strong> ${sale.dayOfWeek.charAt(0).toUpperCase() + sale.dayOfWeek.slice(1)}</p>
                  <p class="text-sm mb-2"><strong>Time:</strong> ${sale.startTime} - ${sale.endTime}</p>
                  <p class="text-sm mb-2"><strong>Car:</strong> £${sale.carPrice} | <strong>Van:</strong> £${sale.vanPrice}</p>
                  ${sale.freeParking ? '<p class="text-sm text-green-600 mb-2">✅ Free parking</p>' : ''}
                  ${sale.hasCatering ? '<p class="text-sm text-blue-600 mb-2">🍕 Catering available</p>' : ''}
                  <div class="mt-3">
                    <a href="/listing/${sale.id}" class="inline-block px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600 text-decoration-none">
                      View Details
                    </a>
                  </div>
                </div>
              `;
              
              infoWin.setContent(content);
              infoWin.open(map, marker);
            });

            newMarkers.push(marker);
          }
        });
      }
    });
    
    setMarkers(newMarkers);
  };

  // Show loading state
  if (isLoading && hasLocationData) {
    return (
      <div 
        className={`flex items-center justify-center bg-gray-100 rounded-lg ${className}`} 
        style={{ height }}
      >
        <div className="text-center p-4">
          <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto mb-2" />
          <p className="text-gray-600">Loading search map...</p>
          <div className="mt-3 text-xs text-gray-500">
            <p>Location: {searchLocation}</p>
            <p>Radius: {searchRadius} miles</p>
            <p>Results: {results.length} {results.length === 1 ? 'sale' : 'sales'}</p>
          </div>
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
          
          <div className="mt-2 space-y-3">
            {/* Show Get Directions with Google Maps anyway */}
            {searchLocation && (
              <div>
                <a 
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(searchLocation)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block"
                >
                  <Button className="bg-blue-500 hover:bg-blue-600">
                    <MapPin className="h-4 w-4 mr-2" />
                    Open in Google Maps
                  </Button>
                </a>
              </div>
            )}
          </div>
          
          <div className="mt-4 text-xs text-gray-500">
            <p>Search Location: {searchLocation}</p>
            <p>Radius: {searchRadius} miles</p>
            <p>Results: {results.length} {results.length === 1 ? 'sale' : 'sales'}</p>
          </div>
        </div>
      </div>
    );
  }

  // Show empty state when no search location
  if (!hasLocationData) {
    return (
      <div 
        className={`flex items-center justify-center bg-gray-50 border border-gray-200 rounded-lg ${className}`} 
        style={{ height }}
      >
        <div className="text-center p-4">
          <MapPin className="h-8 w-8 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-600">Enter a search location to view the map</p>
        </div>
      </div>
    );
  }

  // Show map
  return (
    <div className={`relative rounded-lg overflow-hidden border border-gray-200 ${className}`}>
      <div 
        ref={mapRef} 
        className="w-full" 
        style={{ height }}
        data-testid="search-results-map"
      />
      
      {/* Map legend */}
      <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm rounded-lg p-3 shadow-md">
        <h4 className="font-semibold text-sm mb-2">Map Legend</h4>
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
            <span>Search Center</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-red-500 rounded-full"></div>
            <span>Car Boot Sales</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-1 bg-blue-400 opacity-30"></div>
            <span>{searchRadius} mile radius</span>
          </div>
        </div>
      </div>

      {/* Results summary */}
      <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm rounded-lg p-3 shadow-md">
        <div className="text-sm font-medium text-gray-700">
          {results.length} {results.length === 1 ? 'sale' : 'sales'} found
        </div>
        <div className="text-xs text-gray-500">
          within {searchRadius} miles
        </div>
      </div>
    </div>
  );
}