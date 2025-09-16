import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, AlertCircle, Car } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CarBootSale } from '@shared/schema';
import { useLocation } from 'wouter';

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
  const [, setLocation] = useLocation();
  
  // State management
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Refs for map instances to avoid re-initialization
  const mapInstanceRef = useRef<any>(null);
  const geocoderRef = useRef<any>(null);
  const infoWindowRef = useRef<any>(null);
  const centerMarkerRef = useRef<any>(null);
  const radiusCircleRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  
  // Concurrency control refs
  const geocodeRequestIdRef = useRef<number>(0);
  const markerRequestIdRef = useRef<number>(0);
  
  // Helper to determine if we have location data
  const hasLocationData = !!searchLocation;

  // Load Google Maps API only once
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

  // Initialize map only once when API is loaded and ref is available
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || mapInstanceRef.current) {
      return;
    }

    try {
      console.log('Initializing Google Map instance');
      
      // Initialize map
      const map = new window.google.maps.Map(mapRef.current, {
        center: { lat: 54.7023545, lng: -3.2765753 }, // Default to center of UK
        zoom: 6, // Start with a wide view
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        zoomControl: true,
        clickableIcons: false, // Disable clicks on POI markers
        styles: [
          // Hide or minimize POI labels and markers
          {
            featureType: 'poi',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'poi.business',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'poi.attraction',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'poi.government',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'poi.medical',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'poi.park',
            stylers: [{ visibility: 'simplified' }] // Keep parks visible but simplified
          },
          {
            featureType: 'poi.place_of_worship',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'poi.school',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'poi.sports_complex',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'transit',
            stylers: [{ visibility: 'simplified' }] // Keep transit visible but simplified
          },
          {
            featureType: 'transit.station',
            stylers: [{ visibility: 'off' }]
          }
        ]
      });

      // Store map instance and other tools in refs
      mapInstanceRef.current = map;
      geocoderRef.current = new window.google.maps.Geocoder();
      infoWindowRef.current = new window.google.maps.InfoWindow();

      // Add map click listener to auto-close popups when clicking outside
      map.addListener('click', () => {
        if (infoWindowRef.current) {
          infoWindowRef.current.close();
        }
      });

      console.log('Google Map initialized successfully');
      
    } catch (error) {
      console.error('Error initializing Google Map:', error);
      setMapError('Failed to initialize map');
    }
  }, [mapLoaded]);

  // Handle search location updates - now also depends on mapLoaded to ensure proper timing
  useEffect(() => {
    if (!mapLoaded || !mapInstanceRef.current || !geocoderRef.current || !searchLocation) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    
    // Increment request ID for concurrency control
    const requestId = ++geocodeRequestIdRef.current;
    
    console.log(`Starting geocode request ${requestId} for location:`, searchLocation);

    // Clear previous center marker if it exists
    if (centerMarkerRef.current) {
      centerMarkerRef.current.setMap(null);
      centerMarkerRef.current = null;
    }

    // For UK addresses, append "UK" if it's not already included
    let searchAddress = searchLocation;
    if (!searchAddress.toLowerCase().includes('uk') && 
        !searchAddress.toLowerCase().includes('united kingdom')) {
      searchAddress = `${searchAddress}, UK`;
    }

    const handleGeocodeSuccess = (location: any) => {
      if (geocodeRequestIdRef.current !== requestId) {
        console.log(`Ignoring stale geocode response ${requestId}`);
        return;
      }

      console.log(`Geocode request ${requestId} successful:`, location.lat(), location.lng());
      
      // Center map on search location
      mapInstanceRef.current.setCenter(location);
      
      // Add search location marker
      centerMarkerRef.current = new window.google.maps.Marker({
        map: mapInstanceRef.current,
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

      // Create radius circle immediately after center marker
      if (searchRadius && searchRadius > 0) {
        console.log('Creating radius circle for', searchRadius, 'miles');
        
        // Clear previous radius circle if it exists
        if (radiusCircleRef.current) {
          radiusCircleRef.current.setMap(null);
          radiusCircleRef.current = null;
        }

        // Add radius circle with clean, professional appearance
        radiusCircleRef.current = new window.google.maps.Circle({
          strokeColor: '#dc2626',  // Red color that's proven to work
          strokeOpacity: 0.8,      // Slightly transparent for professional look
          strokeWeight: 3,         // Thinner, cleaner stroke
          fillColor: '#dc2626',    // Matching fill color
          fillOpacity: 0.1,        // Very light fill
          map: mapInstanceRef.current,
          center: location,
          radius: searchRadius * 1609.344, // Convert miles to meters
          clickable: false,        // Ensure it doesn't interfere with map
        });
        
        console.log('Radius circle created for', searchRadius, 'miles');

        // Ensure the entire circle is visible
        const circleBounds = radiusCircleRef.current.getBounds();
        if (circleBounds) {
          // Fit the map to circle bounds with generous padding to ensure visibility
          mapInstanceRef.current.fitBounds(circleBounds, {
            padding: {
              top: 50,
              right: 50,
              bottom: 50,
              left: 50
            }
          });

          // Ensure reasonable zoom limits and add zoom centering
          const listener = window.google.maps.event.addListenerOnce(mapInstanceRef.current, 'bounds_changed', () => {
            const zoom = mapInstanceRef.current.getZoom();
            console.log('Map zoom after fitting circle bounds:', zoom);
            if (zoom > 13) {  // Lower max zoom to ensure circle visibility
              mapInstanceRef.current.setZoom(13);
              console.log('Adjusted zoom to 13 to show full circle');
            } else if (zoom < 6) {
              mapInstanceRef.current.setZoom(6);
            }
            // Keep center marker centered
            mapInstanceRef.current.setCenter(location);
          });

          // Add zoom event listener to keep center marker centered during zoom
          window.google.maps.event.addListener(mapInstanceRef.current, 'zoom_changed', () => {
            if (centerMarkerRef.current) {
              const centerPos = centerMarkerRef.current.getPosition();
              mapInstanceRef.current.setCenter(centerPos);
              console.log('Recentered map on zoom change');
            }
          });
        } else {
          console.warn('Circle bounds not available, using fallback zoom');
          // Fallback: zoom out to ensure circle is visible
          mapInstanceRef.current.setZoom(10);
        }
      }

      setIsLoading(false);
    };

    const handleGeocodeError = (status: any) => {
      if (geocodeRequestIdRef.current !== requestId) {
        console.log(`Ignoring stale geocode error ${requestId}`);
        return;
      }

      console.error(`Geocode request ${requestId} failed:`, status);
      
      // Try a simplified address as fallback
      const simplifiedAddress = searchLocation.split(',')[0];
      console.log(`Trying simplified search address: ${simplifiedAddress}, UK`);
      
      geocoderRef.current.geocode({ address: `${simplifiedAddress}, UK` }, (simpleResults: any, simpleStatus: any) => {
        if (geocodeRequestIdRef.current !== requestId) {
          console.log(`Ignoring stale simplified geocode response ${requestId}`);
          return;
        }

        if (simpleStatus === 'OK' && simpleResults && simpleResults.length > 0) {
          handleGeocodeSuccess(simpleResults[0].geometry.location);
        } else {
          console.error(`Simplified geocode request ${requestId} failed:`, simpleStatus);
          setMapError('Could not find the search location on the map. Please check the location.');
          setIsLoading(false);
        }
      });
    };

    // Start geocoding
    geocoderRef.current.geocode({ address: searchAddress }, (results: any, status: any) => {
      if (status === 'OK' && results && results.length > 0) {
        handleGeocodeSuccess(results[0].geometry.location);
      } else {
        handleGeocodeError(status);
      }
    });

  }, [searchLocation, mapLoaded, searchRadius]); // Added mapLoaded and searchRadius dependencies


  // Handle marker updates
  useEffect(() => {
    if (!mapInstanceRef.current || !infoWindowRef.current || !results) {
      return;
    }

    console.log('Updating car boot sale markers for', results.length, 'results');

    // Increment request ID for concurrency control
    const requestId = ++markerRequestIdRef.current;

    // Clear existing markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    if (results.length === 0) {
      return;
    }

    let processedCount = 0;
    const totalResults = results.length;

    results.forEach((sale, index) => {
      if (!sale.address) {
        processedCount++;
        return;
      }

      let saleAddress = sale.address;
      if (!saleAddress.toLowerCase().includes('uk') && 
          !saleAddress.toLowerCase().includes('united kingdom')) {
        saleAddress = `${saleAddress}, UK`;
      }

      geocoderRef.current.geocode({ address: saleAddress }, (geocodeResults: any, status: any) => {
        processedCount++;
        
        // Check if this is a stale request
        if (markerRequestIdRef.current !== requestId) {
          console.log(`Ignoring stale marker geocode response for ${sale.name}`);
          return;
        }

        if (status === 'OK' && geocodeResults && geocodeResults.length > 0) {
          const location = geocodeResults[0].geometry.location;
          
          // Create marker for car boot sale
          const marker = new window.google.maps.Marker({
            map: mapInstanceRef.current,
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
            // Create enhanced clickable popup content
            const content = `
              <div class="popup-content-wrapper" style="cursor: pointer; transition: all 0.2s ease;">
                <div class="p-3 max-w-sm hover:bg-gray-50 rounded-lg" data-listing-id="${sale.id}">
                  <div class="popup-header mb-2">
                    <h3 class="font-bold text-lg text-blue-600 hover:text-blue-800">${sale.name}</h3>
                    <p class="text-xs text-gray-500">Click anywhere to view details</p>
                  </div>
                  <p class="text-sm text-gray-600 mb-2">📍 ${sale.address}</p>
                  <p class="text-sm mb-2"><strong>Day:</strong> ${sale.daysOfWeek && sale.daysOfWeek.length > 0 ? sale.daysOfWeek[0].charAt(0).toUpperCase() + sale.daysOfWeek[0].slice(1) : 'Daily'}</p>
                  <p class="text-sm mb-2"><strong>Time:</strong> ${sale.startTime} - ${sale.endTime}</p>
                  <p class="text-sm mb-2"><strong>Car:</strong> £${sale.carPrice} | <strong>Van:</strong> £${sale.vanPrice}</p>
                  ${sale.freeParking ? '<p class="text-sm text-green-600 mb-2">✅ Free parking</p>' : ''}
                  ${sale.hasCatering ? '<p class="text-sm text-blue-600 mb-2">🍕 Catering available</p>' : ''}
                  <div class="mt-3 flex justify-between items-center">
                    <button class="view-details-btn px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600 transition-colors">
                      View Full Details →
                    </button>
                    <span class="text-xs text-gray-400">Click to open</span>
                  </div>
                </div>
              </div>
            `;
            
            infoWindowRef.current.setContent(content);
            infoWindowRef.current.open(mapInstanceRef.current, marker);

            // Add click listener to the InfoWindow content after it's added to DOM
            const addClickListeners = () => {
              // Wait for content to be added to DOM
              setTimeout(() => {
                const popupWrapper = document.querySelector('.popup-content-wrapper');
                const viewDetailsBtn = document.querySelector('.view-details-btn');
                
                if (popupWrapper) {
                  // Make entire popup clickable
                  popupWrapper.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    console.log(`Navigating to listing ${sale.id} from popup click`);
                    setLocation(`/listing/${sale.id}`);
                  });

                  // Add hover effects
                  popupWrapper.addEventListener('mouseenter', () => {
                    popupWrapper.style.transform = 'scale(1.02)';
                    popupWrapper.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
                  });

                  popupWrapper.addEventListener('mouseleave', () => {
                    popupWrapper.style.transform = 'scale(1)';
                    popupWrapper.style.boxShadow = 'none';
                  });
                }

                if (viewDetailsBtn) {
                  // Ensure button click also works
                  viewDetailsBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    console.log(`Navigating to listing ${sale.id} from button click`);
                    setLocation(`/listing/${sale.id}`);
                  });
                }
              }, 100);
            };

            addClickListeners();
          });

          // Store the marker immediately after creation
          markersRef.current.push(marker);
          
          console.log(`Created marker ${markersRef.current.length} for ${sale.name} at`, location.lat(), location.lng());
        } else {
          console.warn(`Failed to geocode ${sale.name} at ${sale.address}:`, status);
        }
      });
    });

  }, [results]);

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