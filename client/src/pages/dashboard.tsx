import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { Loader2, PlusCircle, Edit, Trash2, CheckCircle, ShieldAlert, Clock } from "lucide-react";
import { format } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CarBootSale } from "@shared/schema";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardWeatherForecast } from "@/components/dashboard-weather-forecast";

export default function Dashboard() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [deleteId, setDeleteId] = useState<number | null>(null);
  
  // Fetch user's listings
  const { data: listings, isLoading, error } = useQuery<CarBootSale[]>({
    queryKey: ["/api/car-boot-sales/user"],
    retry: false
  });
  
  // Delete listing mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest(`/api/car-boot-sales/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      toast({
        title: "Listing deleted",
        description: "Your car boot sale listing has been deleted",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/car-boot-sales/user"] });
      setDeleteId(null);
    },
    onError: (error: any) => {
      console.error("Delete error:", error);
      toast({
        title: "Delete failed",
        description: error.message || "An error occurred while deleting the listing",
        variant: "destructive",
      });
    }
  });
  
  // Confirm listing mutation
  const confirmMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest(`/api/car-boot-sales/${id}/confirm`, {
        method: "POST",
      });
    },
    onSuccess: () => {
      toast({
        title: "Listing confirmed",
        description: "Your car boot sale listing has been confirmed for this weekend",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/car-boot-sales/user"] });
    },
    onError: (error: any) => {
      console.error("Confirmation error:", error);
      toast({
        title: "Confirmation failed",
        description: error.message || "An error occurred while confirming the listing",
        variant: "destructive",
      });
    }
  });
  
  // Handle listing deletion
  const handleDelete = (id: number) => {
    deleteMutation.mutate(id);
  };
  
  // Handle listing confirmation
  const handleConfirm = (id: number) => {
    confirmMutation.mutate(id);
  };
  
  // Filter listings by status
  const activeListings = listings?.filter(listing => !listing.isConfirmed && new Date(listing.createdAt) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) || [];
  const pendingConfirmation = listings?.filter(listing => !listing.isConfirmed && listing.confirmationSent) || [];
  const confirmedListings = listings?.filter(listing => listing.isConfirmed) || [];
  const pastListings = listings?.filter(listing => new Date(listing.createdAt) <= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) || [];
  
  // Determine user's preferred location from their listings
  const userLocation = useMemo(() => {
    if (!listings || listings.length === 0) {
      return "Leeds, UK"; // Default fallback location
    }
    
    // Find the most common location from user's listings
    const locationCounts = new Map<string, number>();
    listings.forEach(listing => {
      const location = listing.location;
      locationCounts.set(location, (locationCounts.get(location) || 0) + 1);
    });
    
    // Get the most frequent location
    let mostCommon = "Leeds, UK";
    let maxCount = 0;
    for (const [location, count] of locationCounts) {
      if (count > maxCount) {
        maxCount = count;
        mostCommon = location;
      }
    }
    
    return mostCommon;
  }, [listings]);
  
  // When handling unauthorized access
  if (error && (error as any).status === 401) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-lg p-4 max-w-2xl mx-auto">
            <h2 className="font-bold text-lg mb-2">Login Required</h2>
            <p className="mb-4">Please log in to view your dashboard and manage your listings.</p>
            <div className="flex space-x-3">
              <Link href="/login">
                <Button className="bg-primary hover:bg-primary/90">
                  Login
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="outline">
                  Register
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </Layout>
    );
  }
  
  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-gray-900">
              My Dashboard
            </h1>
            <p className="text-gray-600">
              Manage your car boot sale listings
            </p>
          </div>
          
          <Link href="/list-sale">
            <Button className="mt-4 md:mt-0 bg-primary hover:bg-primary/90">
              <PlusCircle className="mr-2 h-4 w-4" />
              Create New Listing
            </Button>
          </Link>
        </div>
        
        {/* Weather Forecast Section */}
        <div className="mb-8">
          <DashboardWeatherForecast 
            userLocation={userLocation}
            className="w-full"
          />
        </div>
        
        <Tabs defaultValue="active" className="w-full">
          <TabsList className="grid grid-cols-4 mb-6">
            <TabsTrigger value="active">
              Active ({activeListings.length})
            </TabsTrigger>
            <TabsTrigger value="pending">
              Awaiting Confirmation ({pendingConfirmation.length})
            </TabsTrigger>
            <TabsTrigger value="confirmed">
              Confirmed ({confirmedListings.length})
            </TabsTrigger>
            <TabsTrigger value="past">
              Past Listings ({pastListings.length})
            </TabsTrigger>
          </TabsList>
          
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
              <p>Loading your listings...</p>
            </div>
          ) : (
            <>
              <TabsContent value="active" className="mt-0">
                <ListingTable 
                  listings={activeListings} 
                  onEdit={(id) => navigate(`/list-sale/edit/${id}`)} 
                  onDelete={(id) => setDeleteId(id)}
                  onConfirm={(id) => handleConfirm(id)}
                />
              </TabsContent>
              
              <TabsContent value="pending" className="mt-0">
                <ListingTable 
                  listings={pendingConfirmation} 
                  onEdit={(id) => navigate(`/list-sale/edit/${id}`)} 
                  onDelete={(id) => setDeleteId(id)}
                  onConfirm={(id) => handleConfirm(id)}
                  showConfirmButton
                />
              </TabsContent>
              
              <TabsContent value="confirmed" className="mt-0">
                <ListingTable 
                  listings={confirmedListings} 
                  onEdit={(id) => navigate(`/list-sale/edit/${id}`)} 
                  onDelete={(id) => setDeleteId(id)}
                  onConfirm={null}
                />
              </TabsContent>
              
              <TabsContent value="past" className="mt-0">
                <ListingTable 
                  listings={pastListings} 
                  onEdit={null}
                  onDelete={(id) => setDeleteId(id)}
                  onConfirm={null}
                  isPast
                />
              </TabsContent>
            </>
          )}
        </Tabs>
        
        {/* Delete Confirmation Dialog */}
        <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete this car boot sale listing. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={() => deleteId && handleDelete(deleteId)}
                className="bg-red-600 text-white hover:bg-red-700"
              >
                {deleteMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  "Delete Listing"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Layout>
  );
}

interface ListingTableProps {
  listings: CarBootSale[];
  onEdit: ((id: number) => void) | null;
  onDelete: (id: number) => void;
  onConfirm: ((id: number) => void) | null;
  showConfirmButton?: boolean;
  isPast?: boolean;
}

function ListingTable({ 
  listings, 
  onEdit, 
  onDelete, 
  onConfirm, 
  showConfirmButton = false,
  isPast = false
}: ListingTableProps) {
  if (listings.length === 0) {
    return (
      <div className="bg-gray-50 rounded-lg p-8 text-center">
        <p className="text-gray-500 mb-4">You don't have any {isPast ? 'past' : ''} listings {isPast ? '' : 'yet'}.</p>
        {!isPast && (
          <Link href="/list-sale">
            <Button className="bg-primary hover:bg-primary/90">
              <PlusCircle className="mr-2 h-4 w-4" />
              Create Your First Listing
            </Button>
          </Link>
        )}
      </div>
    );
  }
  
  return (
    <div className="overflow-x-auto bg-white rounded-lg shadow">
      <table className="w-full">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Event</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Location</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Day & Time</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {listings.map(listing => (
            <tr key={listing.id} className="hover:bg-gray-50">
              <td className="px-4 py-4 whitespace-nowrap">
                <div className="flex items-center">
                  {listing.isPremium && (
                    <Badge variant="outline" className="border-amber-500 text-amber-600 mr-2">
                      Premium
                    </Badge>
                  )}
                  <div className="ml-0">
                    <Link href={`/sale/${listing.id}`}>
                      <div className="font-medium text-gray-900 hover:text-primary cursor-pointer">
                        {listing.name}
                      </div>
                    </Link>
                  </div>
                </div>
              </td>
              <td className="px-4 py-4 whitespace-nowrap">
                <div className="text-sm text-gray-900">{listing.location}</div>
              </td>
              <td className="px-4 py-4 whitespace-nowrap">
                <div className="text-sm text-gray-900">
                  {`${listing.dayOfWeek.charAt(0).toUpperCase() + listing.dayOfWeek.slice(1)}`}
                  <span className="text-gray-500 ml-1">
                    {`${listing.startTime} - ${listing.endTime}`}
                  </span>
                </div>
              </td>
              <td className="px-4 py-4 whitespace-nowrap">
                {listing.isConfirmed ? (
                  <Badge className="bg-green-100 text-green-800 border-green-400">
                    <CheckCircle className="h-3 w-3 mr-1" />
                    Confirmed
                  </Badge>
                ) : listing.confirmationSent ? (
                  <Badge className="bg-orange-100 text-orange-800 border-orange-400">
                    <Clock className="h-3 w-3 mr-1" />
                    Awaiting
                  </Badge>
                ) : (
                  <Badge className="bg-blue-100 text-blue-800 border-blue-400">
                    Active
                  </Badge>
                )}
              </td>
              <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                {new Date(listing.createdAt).toLocaleDateString()}
              </td>
              <td className="px-4 py-4 whitespace-nowrap text-right text-sm font-medium">
                <div className="flex space-x-2 justify-end">
                  {onEdit && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => onEdit(listing.id)}
                      className="flex items-center h-8"
                    >
                      <Edit className="h-3 w-3 mr-1" />
                      Edit
                    </Button>
                  )}
                  {onConfirm && showConfirmButton && !listing.isConfirmed && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => onConfirm(listing.id)}
                      className="flex items-center h-8 text-green-600 border-green-300 hover:bg-green-50 hover:text-green-700"
                    >
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Confirm
                    </Button>
                  )}
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => onDelete(listing.id)}
                    className="flex items-center h-8 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3 w-3 mr-1" />
                    Delete
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}