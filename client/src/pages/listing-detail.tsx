import { useQuery } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { 
  Loader2, MapPin, Car, Truck, ParkingMeter, Clock, Phone, Mail,
  Coffee, Dog, Building, Info, Facebook, Instagram, AlertCircle, Megaphone,
  ChefHat, Table, Heart, Accessibility, Trash2, Shield, Baby, Droplets, WashingMachine
} from "lucide-react";
import { PhotoGallery } from "@/components/photo-gallery";
import { ComprehensiveWeatherForecast } from "@/components/comprehensive-weather-forecast";
import { AddToCalendar } from "@/components/add-to-calendar";
import { GoogleMap } from "@/components/google-map";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CarBootSale } from "@shared/schema";
import Layout from "@/components/layout";
import { capitalizeFirstLetter, getWeekendStatus } from "@/lib/utils";

export default function ListingDetail() {
  // Get the sale ID from the URL
  const [match, params] = useRoute('/sale/:id');
  const id = params?.id;
  
  console.log('ListingDetail component - Route match:', match);
  console.log('ListingDetail component - Route params:', params);
  console.log('ListingDetail component - Current location:', window.location.pathname);
  
  // Fetch the car boot sale details
  const { data: sale, isLoading, error } = useQuery<CarBootSale>({
    queryKey: [`/api/car-boot-sales/${id}`],
    enabled: !!id
  });
  
  if (!match) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-12">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-2xl mx-auto">
            <AlertCircle className="h-8 w-8 text-red-500 mb-4" />
            <h1 className="text-2xl font-bold text-red-800 mb-2">Listing Not Found</h1>
            <p className="text-red-700 mb-4">
              The URL doesn't match any listing. Current URL: {window.location.pathname}
            </p>
            <Link href="/">
              <Button className="mt-2">Return to Home</Button>
            </Link>
          </div>
        </div>
      </Layout>
    );
  }
  
  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
            <p>Loading car boot sale details...</p>
          </div>
        ) : error ? (
          <div className="max-w-4xl mx-auto bg-red-50 border border-red-200 text-red-800 rounded-lg p-4">
            <h2 className="font-bold text-lg mb-2">Error Loading Listing</h2>
            <p>There was a problem loading this car boot sale. Please try again later.</p>
            <Link href="/">
              <Button variant="outline" className="mt-4">
                Return to Home
              </Button>
            </Link>
          </div>
        ) : sale ? (
          <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-lg shadow-lg overflow-hidden">
              {/* Header with photo gallery and map side by side */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-0">
                {/* Photo Gallery */}
                <div className="md:col-span-3 relative">
                  <PhotoGallery
                    images={sale.images && sale.images.length > 0 
                      ? sale.images 
                      : ["/car-boot-sale.jpg"]}
                    alt={sale.name}
                    className="h-[400px] md:h-[500px]"
                    showThumbnails={!!(sale.images && sale.images.length > 1)}
                    showCounter={!!(sale.images && sale.images.length > 1)}
                    enableLightbox={true}
                    aspectRatio="auto"
                  />
                  <div className="absolute top-4 left-4 flex flex-col gap-2 z-10 pointer-events-none">
                    <Badge className="bg-primary text-white text-sm px-3 py-1 pointer-events-auto">
                      {sale.daysOfWeek && sale.daysOfWeek.length > 0 ? capitalizeFirstLetter(sale.daysOfWeek[0]) : 'Daily'}
                    </Badge>
                    {sale.isPremium && (
                      <Badge className="bg-amber-500 text-white text-sm px-3 py-1 pointer-events-auto">
                        Premium
                      </Badge>
                    )}
                    {(() => {
                      const weekendStatus = getWeekendStatus(sale.daysOfWeek && sale.daysOfWeek.length > 0 ? sale.daysOfWeek[0] : '');
                      if (weekendStatus.status === 'happening-this-weekend') {
                        return (
                          <Badge className="bg-green-600 text-white text-sm px-3 py-1 font-medium pointer-events-auto" data-testid="badge-weekend-status">
                            {weekendStatus.emoji} {weekendStatus.message}
                          </Badge>
                        );
                      } else if (weekendStatus.status === 'next-weekend') {
                        return (
                          <Badge className="bg-gray-500 text-white text-sm px-3 py-1 pointer-events-auto" data-testid="badge-weekend-status">
                            {weekendStatus.emoji} {weekendStatus.message}
                          </Badge>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </div>
                
                {/* Map next to main image */}
                <div className="md:col-span-2 flex flex-col md:pl-4">
                  <h3 className="text-lg font-semibold px-4 pt-4 pb-2">Location</h3>
                  <div className="flex-grow px-4 pb-4">
                    {/* Interactive Google Map */}
                    <div className="rounded-lg border border-gray-100 shadow-sm overflow-hidden h-[240px] relative">
                      <GoogleMap 
                        address={sale.address ? `${sale.address}, ${sale.location}, UK` : `${sale.location}, UK`}
                        latitude={sale.latitude ?? undefined}
                        longitude={sale.longitude ?? undefined}
                        what3words={sale.what3words}
                        className="w-full h-full"
                      />
                      
                      {/* Get Directions button overlay */}
                      <div className="absolute bottom-4 left-0 right-0 flex justify-center">
                        <a 
                          href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(sale.address ? `${sale.address}, ${sale.location}, UK` : `${sale.location}, UK`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-full text-sm font-medium shadow-md transition-colors"
                          data-testid="button-get-directions"
                        >
                          Get Directions
                        </a>
                      </div>
                    </div>
                    <div className="mt-2 text-sm">
                      <div className="flex items-center text-gray-600">
                        <MapPin className="h-4 w-4 mr-2 text-gray-400" />
                        <a 
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sale.address || sale.location)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-primary hover:underline cursor-pointer transition-colors"
                        >
                          {sale.address || sale.location}
                        </a>
                      </div>
                      {sale.what3words && (
                        <div className="flex items-center text-gray-600 mt-1">
                          <span className="font-medium mr-1">What3Words:</span> 
                          <a 
                            href={`https://what3words.com/${sale.what3words.replace(/^\/+/, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                          >
                            {sale.what3words}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Sale Name - Right up against photo/map */}
              <div className="px-6 md:px-8 pt-4">
                <h1 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 mb-2">
                  {sale.name}
                </h1>
                
                <div className="flex items-center text-gray-600 mb-4">
                  <MapPin className="h-5 w-5 mr-2 text-gray-400" />
                  <a 
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sale.address || sale.location)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-primary hover:underline cursor-pointer transition-colors"
                  >
                    {sale.address || sale.location}
                  </a>
                </div>
              </div>
              
              {/* Content */}
              <div className="px-6 md:px-8 pb-6 md:pb-8">
                
                {/* Event Announcement from Organiser */}
                {sale.eventAnnouncement && sale.eventAnnouncement.trim() && (
                  <div className="mb-6 bg-amber-50 border-l-4 border-amber-500 rounded-r-lg shadow-sm overflow-hidden">
                    <div className="p-6">
                      <div className="flex items-start">
                        <div className="flex-shrink-0">
                          <Megaphone className="h-6 w-6 text-amber-600" data-testid="icon-announcement" />
                        </div>
                        <div className="ml-4 flex-1">
                          <div className="flex items-center mb-2">
                            <h3 className="text-lg font-semibold text-amber-800">Notice from Organiser</h3>
                          </div>
                          <div className="text-amber-700 leading-relaxed whitespace-pre-wrap" data-testid="text-announcement-content">
                            {sale.eventAnnouncement}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Comprehensive Weather Forecast */}
                {sale.location && sale.daysOfWeek && sale.daysOfWeek.length > 0 && (
                  <div className="mb-6">
                    <ComprehensiveWeatherForecast
                      location={sale.location}
                      dayOfWeek={sale.daysOfWeek && sale.daysOfWeek.length > 0 ? sale.daysOfWeek[0] : ''}
                      latitude={sale.latitude}
                      longitude={sale.longitude}
                    />
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  <div>
                    <h2 className="font-heading text-lg font-semibold mb-3">Event Details</h2>
                    <ul className="space-y-2">
                      <li className="flex items-center">
                        <Clock className="h-5 w-5 mr-3 text-primary" />
                        <span>
                          {sale.startTime} - {sale.endTime} every {sale.daysOfWeek && sale.daysOfWeek.length > 0 ? capitalizeFirstLetter(sale.daysOfWeek[0]) : 'day'}
                        </span>
                      </li>
                      <li className="flex items-center">
                        <Car className="h-5 w-5 mr-3 text-primary" />
                        <span>£{sale.carPrice.toFixed(2)} per car</span>
                      </li>
                      <li className="flex items-center">
                        <Truck className="h-5 w-5 mr-3 text-primary" />
                        <span>£{sale.vanPrice.toFixed(2)} per van</span>
                      </li>
                      <li className="flex items-center">
                        <ParkingMeter className="h-5 w-5 mr-3 text-primary" />
                        <span>
                          {sale.freeParking 
                            ? "Free parking for visitors" 
                            : `Parking fee: £${sale.parkingFee?.toFixed(2)} per vehicle`
                          }
                        </span>
                      </li>
                    </ul>
                  </div>
                  
                  <div>
                    <h2 className="font-heading text-lg font-semibold mb-3">Contact Information</h2>
                    <ul className="space-y-2">
                      {sale.showEmail !== false ? (
                        <li className="flex items-center">
                          <Mail className="h-5 w-5 mr-3 text-primary" />
                          <a href={`mailto:${sale.organiserEmail}`} className="text-primary hover:underline">
                            {sale.organiserEmail}
                          </a>
                        </li>
                      ) : (
                        <li className="flex items-center text-gray-500">
                          <Mail className="h-5 w-5 mr-3 text-gray-400" />
                          <span>Email not displayed (contact via other methods)</span>
                        </li>
                      )}
                      
                      {sale.showPhone !== false ? (
                        <li className="flex items-center">
                          <Phone className="h-5 w-5 mr-3 text-primary" />
                          <a href={`tel:${sale.organiserPhone}`} className="text-primary hover:underline">
                            {sale.organiserPhone}
                          </a>
                        </li>
                      ) : (
                        <li className="flex items-center text-gray-500">
                          <Phone className="h-5 w-5 mr-3 text-gray-400" />
                          <span>Phone not displayed (contact via other methods)</span>
                        </li>
                      )}
                      {sale.socialLink && (
                        <li className="flex items-center">
                          <Facebook className="h-5 w-5 mr-3 text-primary" />
                          <a href={sale.socialLink} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                            Visit Social Page
                          </a>
                        </li>
                      )}
                    </ul>
                  </div>
                </div>

                {/* Weather Forecast is now displayed next to the image */}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  <div>
                    <h2 className="font-heading text-lg font-semibold mb-3">Venue Details</h2>
                    <ul className="space-y-2">
                      <li className="flex items-center">
                        <Building className="h-5 w-5 mr-3 text-primary" />
                        <span>
                          {sale.venueType === 'indoor' ? 'Indoor Venue' : 
                           sale.venueType === 'outdoor' ? 'Outdoor Venue' : 
                           'Indoor & Outdoor Venue'}
                        </span>
                      </li>
                      {sale.hasCatering && (
                        <li className="flex items-center">
                          <Coffee className="h-5 w-5 mr-3 text-primary" />
                          <span>Food and drinks available</span>
                        </li>
                      )}
                      {sale.hasToilets && (
                        <li className="flex items-center">
                          <MapPin className="h-5 w-5 mr-3 text-primary" />
                          <span>Toilet facilities on site</span>
                        </li>
                      )}
                      {sale.petsAllowed && (
                        <li className="flex items-center">
                          <Dog className="h-5 w-5 mr-3 text-primary" />
                          <span>Pets allowed</span>
                        </li>
                      )}
                    </ul>
                  </div>
                  
                  <div>
                    {sale.otherInfo && (
                      <div className="mb-6 bg-gray-50 p-4 rounded-lg">
                        <div className="flex items-start">
                          <Info className="h-5 w-5 mr-2 text-gray-500 flex-shrink-0 mt-0.5" />
                          <div>
                            <h3 className="font-heading text-lg font-semibold mb-1">Car Boot Sale Description</h3>
                            <p className="text-gray-700">{sale.otherInfo}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Facilities Checklist Display */}
                {(() => {
                  // Check if any facilities are available - all 10 facilities
                  const facilities = [
                    { key: 'hasToilets', label: 'Toilets', icon: WashingMachine, color: 'text-blue-500' },
                    { key: 'hasHotFood', label: 'Hot Food', icon: ChefHat, color: 'text-orange-500' },
                    { key: 'hasColdDrinks', label: 'Cold Drinks', icon: Droplets, color: 'text-cyan-500' },
                    { key: 'hasPicnicTables', label: 'Picnic Tables', icon: Table, color: 'text-green-500' },
                    { key: 'hasIndoorStalls', label: 'Indoor Stalls', icon: Building, color: 'text-purple-500' },
                    { key: 'petsAllowed', label: 'Dogs Allowed', icon: Dog, color: 'text-pink-500' },
                    { key: 'hasDisabledAccess', label: 'Disabled Access', icon: Accessibility, color: 'text-indigo-600' },
                    { key: 'hasRubbishBins', label: 'Rubbish Bins', icon: Trash2, color: 'text-gray-500' },
                    { key: 'hasFirstAid', label: 'First Aid', icon: Shield, color: 'text-red-500' },
                    { key: 'hasKidsActivities', label: 'Kids Activities', icon: Baby, color: 'text-yellow-500' }
                  ];
                  
                  const availableFacilities = facilities.filter(facility => 
                    sale[facility.key as keyof typeof sale] === true
                  );
                  
                  if (availableFacilities.length === 0) return null;
                  
                  return (
                    <div className="mb-8">
                      <h2 className="font-heading text-lg font-semibold mb-4">Available Facilities</h2>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        {availableFacilities.map(facility => {
                          const IconComponent = facility.icon;
                          return (
                            <div 
                              key={facility.key}
                              className="flex flex-col items-center justify-center p-3 bg-gray-50 rounded-lg border hover:bg-gray-100 transition-colors"
                              data-testid={`facility-${facility.key}`}
                            >
                              <IconComponent className={`h-6 w-6 mb-2 ${facility.color}`} />
                              <span className="text-xs text-center text-gray-700 font-medium">
                                {facility.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
                
                {/* Add to Calendar Component - Moved to bottom */}
                <div className="mb-8">
                  <AddToCalendar sale={sale} />
                </div>
                
                {/* Additional Info is now in the grid above */}
                
                <Separator className="my-6" />
                
                <div className="flex flex-col md:flex-row justify-between items-center">
                  <p className="text-sm text-gray-500 mb-4 md:mb-0">
                    <span className="font-semibold">Location:</span> {sale.location}
                  </p>
                  
                  <div className="flex space-x-3">
                    <Link href="/search">
                      <Button variant="outline">
                        Back to Search
                      </Button>
                    </Link>
                    
                    <a 
                      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(sale.address ? `${sale.address}, ${sale.location}, UK` : `${sale.location}, UK`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button className="bg-primary hover:bg-primary/90" data-testid="button-get-directions-footer">
                        Get Directions
                      </Button>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-lg p-4">
            <h2 className="font-bold text-lg mb-2">Listing Not Found</h2>
            <p>The car boot sale you're looking for doesn't exist or has been removed.</p>
            <Link href="/">
              <Button variant="outline" className="mt-4">
                Return to Home
              </Button>
            </Link>
          </div>
        )}
      </div>
    </Layout>
  );
}
