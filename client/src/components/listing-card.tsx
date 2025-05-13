import { CarBootSale } from "@shared/schema";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Car, Truck, ParkingMeter, Clock } from "lucide-react";
import { capitalizeFirstLetter } from "@/lib/utils";

interface ListingCardProps {
  sale: CarBootSale & { distance?: number };
}

export default function ListingCard({ sale }: ListingCardProps) {
  // Convert day name to proper case
  const dayName = capitalizeFirstLetter(sale.dayOfWeek);
  
  // Helper function to get an appropriate image for display
  const getImageUrl = (name: string) => {
    // For a real app, this would use actual images from the listing
    // But for now, we'll use placeholder images based on the name
    const imageUrls = [
      "https://pixabay.com/get/g99914916887558bab682f911cccf8c3ac17ff3b50ff1b93e7f70ed3f287982cbd0175cf190833734f5d8611489b6555f7be06b055ae2ee281fbd039878e1ac34_1280.jpg",
      "https://images.unsplash.com/photo-1490818387583-1baba5e638af?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&h=500&q=80",
      "https://images.unsplash.com/photo-1528698827591-e19ccd7bc23d?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&h=500&q=80"
    ];
    
    // Use a hash of the name to pick a consistent image
    const index = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0) % imageUrls.length;
    return imageUrls[index];
  };

  return (
    <Card className="h-full overflow-hidden border-0 hover:shadow-lg transition-all group rounded-xl">
      <div className="h-52 bg-gray-200 relative">
        <img 
          src={getImageUrl(sale.name)}
          alt={sale.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ease-in-out"
        />
        <div className="absolute top-3 right-3">
          <Badge className="bg-white text-primary px-3 py-1 font-medium shadow-sm">
            {dayName}
          </Badge>
        </div>
      </div>
      
      <CardContent className="p-5">
        <div className="flex justify-between items-start mb-2">
          <h3 className="font-heading font-semibold text-lg text-gray-900">{sale.name}</h3>
        </div>
        
        <div className="flex items-center text-gray-500 mb-4">
          <MapPin className="h-4 w-4 mr-2 flex-shrink-0" />
          <span className="text-sm truncate">{sale.address}</span>
        </div>
        
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="flex items-center text-sm">
            <Car className="h-4 w-4 mr-2 text-primary flex-shrink-0" />
            <span>£{sale.carPrice.toFixed(2)} per car</span>
          </div>
          <div className="flex items-center text-sm">
            <Truck className="h-4 w-4 mr-2 text-primary flex-shrink-0" />
            <span>£{sale.vanPrice.toFixed(2)} per van</span>
          </div>
          <div className="flex items-center text-sm">
            <ParkingMeter className="h-4 w-4 mr-2 text-primary flex-shrink-0" />
            <span>{sale.freeParking ? "Free parking" : "Paid parking"}</span>
          </div>
          <div className="flex items-center text-sm">
            <Clock className="h-4 w-4 mr-2 text-primary flex-shrink-0" />
            <span>{sale.startTime} - {sale.endTime}</span>
          </div>
        </div>
        
        <div className="flex justify-between items-center pt-3 border-t border-gray-100">
          {sale.distance !== undefined ? (
            <span className="text-sm text-gray-500">{sale.distance} miles away</span>
          ) : (
            <span className="text-sm text-gray-500">{sale.location}</span>
          )}
          
          <Link href={`/sale/${sale.id}`}>
            <Button variant="link" className="text-primary p-0 h-auto font-medium">
              View details
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
