import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { Loader2, PlusCircle, Edit, Trash2, CheckCircle, ShieldAlert, Clock, Crown, Star, Zap } from "lucide-react";
import { format } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/auth-context";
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
  const { user } = useAuth();
  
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
  
  // Helper function to determine if a listing is "active" for free tier purposes
  // This matches the backend logic exactly
  const isListingActive = (listing: CarBootSale): boolean => {
    const now = new Date();
    const sixtyDaysAgo = new Date(now.getTime() - (60 * 24 * 60 * 60 * 1000)); // 60 days ago
    
    // A listing is considered "active" if:
    // 1. It was created within the last 60 days (ongoing regular events)
    // 2. OR it's confirmed for upcoming events (regardless of creation date)
    // 3. OR it's featured (premium boost)
    
    return (
      new Date(listing.createdAt) >= sixtyDaysAgo ||  // Created within last 60 days
      listing.isConfirmed ||                          // Confirmed for upcoming events
      listing.isFeatured                              // Featured listings are always active
    );
  };
  
  // Filter listings by status using consistent active definition
  const activeListings = listings?.filter(listing => isListingActive(listing)) || [];
  const pendingConfirmation = listings?.filter(listing => !listing.isConfirmed && listing.confirmationSent) || [];
  const confirmedListings = listings?.filter(listing => listing.isConfirmed) || [];
  const inactiveListings = listings?.filter(listing => !isListingActive(listing)) || [];
  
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
    for (const [location, count] of Array.from(locationCounts)) {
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
            <div className="flex flex-col md:flex-row md:items-center gap-3">
              <h1 className="font-heading text-2xl md:text-3xl font-bold text-gray-900">
                My Dashboard
              </h1>
              <div className="flex items-center gap-2">
                {user?.isPremium ? (
                  <div className="flex items-center gap-2">
                    <Badge className="bg-gradient-to-r from-yellow-400 to-orange-500 text-white shadow-lg">
                      <Crown className="w-3 h-3 mr-1" />
                      Premium Active
                    </Badge>
                    {user.subscriptionRenewsAt && (
                      <span className="text-sm text-gray-600 bg-gray-100 px-2 py-1 rounded">
                        Renews {format(new Date(user.subscriptionRenewsAt), "MMM d, yyyy")}
                      </span>
                    )}
                  </div>
                ) : (
                  <Badge variant="outline" className="text-gray-600">
                    Free Tier
                  </Badge>
                )}
              </div>
            </div>
            <div className="mt-2">
              <p className="text-gray-600">
                Manage your car boot sale listings
              </p>
              {user && !user.isPremium ? (
                <div className="mt-2 flex items-center gap-2 text-sm">
                  <span className="text-gray-500">
                    Active Listings: {activeListings.length}/1 (Free limit)
                  </span>
                  <Link href="/subscribe">
                    <Button variant="link" className="h-auto p-0 text-primary hover:text-primary/80">
                      Upgrade for unlimited
                    </Button>
                  </Link>
                </div>
              ) : user?.isPremium ? (
                <div className="mt-2 flex items-center gap-2 text-sm">
                  <span className="text-green-600 font-medium">
                    <Crown className="w-4 h-4 inline mr-1" />
                    Unlimited Listings • Premium Features Active
                  </span>
                </div>
              ) : null}
            </div>
          </div>
          
          <CreateListingButton 
            user={user} 
            currentActiveListingCount={activeListings.length} 
            onUpgradeClick={() => navigate("/subscribe")}
          />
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
            <TabsTrigger value="inactive">
              Inactive ({inactiveListings.length})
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
                  user={user}
                  currentActiveListingCount={activeListings.length}
                  onEdit={(id) => navigate(`/list-sale/edit/${id}`)} 
                  onDelete={(id) => setDeleteId(id)}
                  onConfirm={(id) => handleConfirm(id)}
                  onUpgradeClick={() => navigate("/subscribe")}
                />
              </TabsContent>
              
              <TabsContent value="pending" className="mt-0">
                <ListingTable 
                  listings={pendingConfirmation} 
                  user={user}
                  currentActiveListingCount={activeListings.length}
                  onEdit={(id) => navigate(`/list-sale/edit/${id}`)} 
                  onDelete={(id) => setDeleteId(id)}
                  onConfirm={(id) => handleConfirm(id)}
                  onUpgradeClick={() => navigate("/subscribe")}
                  showConfirmButton
                />
              </TabsContent>
              
              <TabsContent value="confirmed" className="mt-0">
                <ListingTable 
                  listings={confirmedListings} 
                  user={user}
                  currentActiveListingCount={activeListings.length}
                  onEdit={(id) => navigate(`/list-sale/edit/${id}`)} 
                  onDelete={(id) => setDeleteId(id)}
                  onConfirm={null}
                  onUpgradeClick={() => navigate("/subscribe")}
                />
              </TabsContent>
              
              <TabsContent value="inactive" className="mt-0">
                <ListingTable 
                  listings={inactiveListings} 
                  user={user}
                  currentActiveListingCount={activeListings.length}
                  onEdit={(id) => navigate(`/list-sale/edit/${id}`)}
                  onDelete={(id) => setDeleteId(id)}
                  onConfirm={null}
                  onUpgradeClick={() => navigate("/subscribe")}
                  isInactive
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
  user: any;
  currentActiveListingCount: number;
  onEdit: ((id: number) => void) | null;
  onDelete: (id: number) => void;
  onConfirm: ((id: number) => void) | null;
  onUpgradeClick: () => void;
  showConfirmButton?: boolean;
  isInactive?: boolean;
}

function ListingTable({ 
  listings, 
  user,
  currentActiveListingCount,
  onEdit, 
  onDelete, 
  onConfirm,
  onUpgradeClick,
  showConfirmButton = false,
  isInactive = false
}: ListingTableProps) {
  if (listings.length === 0) {
    return (
      <div className="bg-gray-50 rounded-lg p-8 text-center">
        <p className="text-gray-500 mb-4">You don't have any {isInactive ? 'inactive' : ''} listings {isInactive ? '' : 'yet'}.</p>
        {!isInactive && (
          <CreateListingButton 
            user={user} 
            currentActiveListingCount={currentActiveListingCount} 
            onUpgradeClick={onUpgradeClick}
            text="Create Your First Listing"
          />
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
                  {listing.daysOfWeek.map(day => day.charAt(0).toUpperCase() + day.slice(1)).join(', ')}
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

// Component to handle create listing button with tier restrictions
interface CreateListingButtonProps {
  user: any;
  currentActiveListingCount: number;
  onUpgradeClick: () => void;
  text?: string;
}

function CreateListingButton({ user, currentActiveListingCount, onUpgradeClick, text }: CreateListingButtonProps) {
  // If user is premium or has no active listings yet, show regular create button
  if (!user || user.isPremium || currentActiveListingCount === 0) {
    return (
      <Link href="/list-sale">
        <Button className="mt-4 md:mt-0 bg-primary hover:bg-primary/90" data-testid="button-create-listing">
          <PlusCircle className="mr-2 h-4 w-4" />
          {text || "Create New Listing"}
        </Button>
      </Link>
    );
  }

  // For non-premium users at their limit, show upgrade prompt
  return (
    <div className="mt-4 md:mt-0 flex flex-col items-end gap-2">
      <Button 
        onClick={onUpgradeClick}
        className="bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-white" 
        data-testid="button-upgrade-to-create"
      >
        <Crown className="mr-2 h-4 w-4" />
        Upgrade to Create More
      </Button>
      <p className="text-xs text-gray-500 max-w-48 text-right">
        Free accounts are limited to 1 active listing. Upgrade to Premium for unlimited listings.
      </p>
    </div>
  );
}