import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { Loader2 } from "lucide-react";
import Layout from "@/components/layout";
import SearchForm from "@/components/search-form";
import ListingCard from "@/components/listing-card";
import { SearchResultsMap } from "@/components/search-results-map";
import { CompactWeekendWeather } from "@/components/weekend-weather";
import { CarBootSale } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function SearchResults() {
  const [location, setLocation] = useLocation();
  const query = new URLSearchParams(useSearch());
  
  const searchLocation = query.get("location") || "";
  const searchRadius = query.get("radius") || "10";
  const searchDay = query.get("dayOfWeek") || "";
  const searchDate = query.get("date") || "";
  
  // Clean up location display by removing ", UK" suffix
  const displayLocation = searchLocation.replace(/, UK$/i, '').replace(/, United Kingdom$/i, '');
  
  // Query for search results
  const { data: results, isLoading, error } = useQuery<CarBootSale[]>({
    queryKey: ['/api/search', searchLocation, searchRadius, searchDay, searchDate],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (searchLocation) searchParams.append("location", searchLocation);
      if (searchRadius) searchParams.append("radius", searchRadius);
      if (searchDay) searchParams.append("dayOfWeek", searchDay);
      if (searchDate) searchParams.append("date", searchDate);
      
      const response = await fetch(`/api/search?${searchParams.toString()}`);
      if (!response.ok) {
        throw new Error("Failed to fetch search results");
      }
      return response.json();
    },
    enabled: !!searchLocation, // Only search if location is provided
  });

  const clearFilters = () => {
    setLocation("/search");
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="grid md:grid-cols-4 gap-6">
          {/* Search filters sidebar */}
          <div className="md:col-span-1">
            <Card className="sticky top-24">
              <CardContent className="p-4">
                <h2 className="font-heading text-xl font-bold mb-4">Search Filters</h2>
                <SearchForm compact initialValues={{
                  location: searchLocation,
                  radius: parseInt(searchRadius),
                  dayOfWeek: searchDay,
                  date: searchDate
                }} />
                
                {(searchLocation || searchDay || searchDate) && (
                  <Button 
                    variant="outline" 
                    className="w-full mt-4"
                    onClick={clearFilters}
                  >
                    Clear Filters
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
          
          {/* Search results */}
          <div className="md:col-span-3">
            <div className="mb-6">
              <h1 className="font-heading text-2xl md:text-3xl font-bold mb-2">
                {searchLocation 
                  ? `Car Boot Sales near ${displayLocation}`
                  : "All Car Boot Sales"
                }
              </h1>
              
              {/* Active filters */}
              {(searchLocation || searchDay || searchDate) && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {searchLocation && (
                    <Badge variant="secondary" className="text-sm">
                      Location: {displayLocation}
                    </Badge>
                  )}
                  {searchRadius && (
                    <span className="font-bold text-gray-900 px-3 py-1 border border-red-400 rounded-md bg-white shadow-sm text-sm">
                      Within {searchRadius} miles
                    </span>
                  )}
                  {searchDay && (
                    <Badge variant="secondary" className="text-sm">
                      Day: {searchDay.charAt(0).toUpperCase() + searchDay.slice(1)}
                    </Badge>
                  )}
                  {searchDate && (
                    <Badge variant="secondary" className="text-sm">
                      Date: {new Date(searchDate).toLocaleDateString()}
                    </Badge>
                  )}
                </div>
              )}
              
              {/* Weekend Weather */}
              {searchLocation && (
                <div className="mb-4">
                  <CompactWeekendWeather location={searchLocation} />
                </div>
              )}
              
              {/* Results count */}
              {results && (
                <p className="text-gray-500">
                  Found {results.length} {results.length === 1 ? "sale" : "sales"}
                </p>
              )}
            </div>

            {/* Search Results Map */}
            {searchLocation && (
              <div className="mb-6">
                <SearchResultsMap
                  searchLocation={searchLocation}
                  searchRadius={parseInt(searchRadius)}
                  results={results || []}
                  height="600px"
                  className="w-full max-w-none"
                />
              </div>
            )}
            
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
                <p>Searching for car boot sales...</p>
              </div>
            ) : error ? (
              <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-4">
                <p>An error occurred while searching. Please try again.</p>
              </div>
            ) : !searchLocation ? (
              <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-lg p-4">
                <p>Please enter a location to search for car boot sales.</p>
              </div>
            ) : results && results.length > 0 ? (
              <div className="grid md:grid-cols-2 gap-6">
                {results.map((sale) => (
                  <ListingCard key={sale.id} sale={sale} />
                ))}
              </div>
            ) : (
              <div className="bg-gray-50 border border-gray-200 text-gray-800 rounded-lg p-8 text-center">
                <h3 className="font-heading text-lg font-bold mb-2">No car boot sales found</h3>
                <p className="mb-4">Try adjusting your search filters or search in a different location.</p>
                <Button variant="outline" onClick={clearFilters}>
                  Clear Filters
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
