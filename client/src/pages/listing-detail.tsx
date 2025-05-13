import { useQuery } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { Loader2, MapPin, Car, Truck, ParkingMeter, Clock, Phone, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CarBootSale } from "@shared/schema";
import Layout from "@/components/layout";
import { capitalizeFirstLetter } from "@/lib/utils";

export default function ListingDetail() {
  // Get the sale ID from the URL
  const [match, params] = useRoute('/sale/:id');
  const id = params?.id;
  
  // Fetch the car boot sale details
  const { data: sale, isLoading, error } = useQuery<CarBootSale>({
    queryKey: [`/api/car-boot-sales/${id}`],
    enabled: !!id
  });
  
  if (!match) {
    return <div>Listing not found</div>;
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
              {/* Header image - in a real app, we'd use the sale's image */}
              <div className="h-64 bg-gray-300 relative">
                <img 
                  src="https://images.unsplash.com/photo-1490818387583-1baba5e638af?ixlib=rb-4.0.3&auto=format&fit=crop&w=1400&h=500&q=80" 
                  alt={sale.name} 
                  className="w-full h-full object-cover" 
                />
                <div className="absolute top-4 right-4">
                  <Badge className="bg-primary text-white text-sm px-3 py-1">
                    {capitalizeFirstLetter(sale.dayOfWeek)}
                  </Badge>
                </div>
              </div>
              
              {/* Content */}
              <div className="p-6 md:p-8">
                <h1 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 mb-3">
                  {sale.name}
                </h1>
                
                <div className="flex items-center text-gray-600 mb-6">
                  <MapPin className="h-5 w-5 mr-2 text-gray-400" />
                  <span>{sale.address}</span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  <div>
                    <h2 className="font-heading text-lg font-semibold mb-3">Event Details</h2>
                    <ul className="space-y-2">
                      <li className="flex items-center">
                        <Clock className="h-5 w-5 mr-3 text-primary" />
                        <span>
                          {sale.startTime} - {sale.endTime} every {capitalizeFirstLetter(sale.dayOfWeek)}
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
                            : `ParkingMeter fee: £${sale.parkingFee?.toFixed(2)} per vehicle`
                          }
                        </span>
                      </li>
                    </ul>
                  </div>
                  
                  <div>
                    <h2 className="font-heading text-lg font-semibold mb-3">Contact Information</h2>
                    <ul className="space-y-2">
                      <li className="flex items-center">
                        <Mail className="h-5 w-5 mr-3 text-primary" />
                        <a href={`mailto:${sale.organiserEmail}`} className="text-primary hover:underline">
                          {sale.organiserEmail}
                        </a>
                      </li>
                      <li className="flex items-center">
                        <Phone className="h-5 w-5 mr-3 text-primary" />
                        <a href={`tel:${sale.organiserPhone}`} className="text-primary hover:underline">
                          {sale.organiserPhone}
                        </a>
                      </li>
                    </ul>
                  </div>
                </div>
                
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
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sale.address)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button className="bg-primary hover:bg-primary/90">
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
