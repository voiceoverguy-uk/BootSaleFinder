import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import SearchForm from "@/components/search-form";
import ListingCard from "@/components/listing-card";
import Layout from "@/components/layout";
import { CarBootSale } from "@shared/schema";

export default function Home() {
  // Fetch featured car boot sales
  const { data: featuredSales, isLoading } = useQuery<CarBootSale[]>({
    queryKey: ['/api/car-boot-sales'],
  });

  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative text-white">
        <div className="absolute inset-0 bg-black/50 z-0"></div>
        <div 
          className="relative bg-gray-900 text-white bg-cover bg-center h-[600px]" 
          style={{ 
            backgroundImage: "url('https://images.unsplash.com/photo-1531256379416-9f000e90aacc?ixlib=rb-4.0.3&auto=format&fit=crop&w=1920&h=600&q=80')" 
          }}
        >
          <div className="container mx-auto px-4 py-16 md:py-24 relative z-1">
            <div className="max-w-2xl mx-auto text-center">
              <h1 className="font-heading text-3xl md:text-4xl lg:text-5xl font-bold mb-4">
                Find Car Boot Sales Near You
              </h1>
              <p className="text-lg md:text-xl mb-8">
                Discover the best car boot sales across the UK - whether you're hunting for bargains or looking to sell!
              </p>
              
              {/* Search Box */}
              <div className="bg-white rounded-lg shadow-lg p-4 md:p-6 text-left">
                <SearchForm />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Listings */}
      <section className="py-12 md:py-16 bg-white">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center mb-8">
            <h2 className="font-heading text-2xl md:text-3xl font-bold text-gray-900">
              Popular Car Boot Sales
            </h2>
            <Link href="/search" className="text-primary hover:text-primary/90 font-medium flex items-center gap-1">
              <span>View all</span>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {isLoading ? (
              // Loading skeletons
              Array.from({ length: 3 }).map((_, index) => (
                <Card key={index} className="overflow-hidden">
                  <div className="h-48 bg-gray-200 animate-pulse" />
                  <CardContent className="p-4">
                    <div className="h-6 bg-gray-200 rounded animate-pulse mb-2 w-3/4" />
                    <div className="h-4 bg-gray-200 rounded animate-pulse mb-3 w-full" />
                    <div className="grid grid-cols-2 gap-2 mb-4">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-4 bg-gray-200 rounded animate-pulse" />
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : featuredSales && featuredSales.length > 0 ? (
              // Render sales
              featuredSales.slice(0, 3).map((sale) => (
                <ListingCard key={sale.id} sale={sale} />
              ))
            ) : (
              <div className="col-span-3 text-center py-8">
                <h3 className="text-lg text-gray-500">No car boot sales found</h3>
                <p className="mt-2 mb-4">Be the first to list your car boot sale!</p>
                <Link href="/list-sale">
                  <Button className="bg-primary hover:bg-primary/90">
                    List Your Sale
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* List Your Sale Section */}
      <section className="py-12 md:py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="grid md:grid-cols-2">
              <div className="hidden md:block bg-cover bg-center" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1528698827591-e19ccd7bc23d?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&h=800&q=80')" }}></div>
              
              <div className="p-6 md:p-8">
                <h2 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 mb-4">List Your Car Boot Sale</h2>
                <p className="text-gray-600 mb-6">Create a free listing for your car boot sale in just a few minutes. Help buyers find you and increase your footfall!</p>
                
                <div className="space-y-4">
                  <div className="flex items-start">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary mt-1 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Free to create your first listing</span>
                  </div>
                  <div className="flex items-start">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary mt-1 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Reach thousands of potential visitors</span>
                  </div>
                  <div className="flex items-start">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary mt-1 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Automatic reminders before your event</span>
                  </div>
                  
                  <Link href="/list-sale">
                    <Button className="w-full mt-4 bg-primary hover:bg-primary/90">
                      Create Your Listing
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-12 md:py-16 bg-white">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 mb-4">How BootFinder UK Works</h2>
            <p className="text-gray-600 max-w-3xl mx-auto">
              Connect with car boot sales across the UK - whether you're searching for the perfect bargain or looking to attract more sellers and buyers to your event.
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <div className="text-center">
              <div className="w-16 h-16 mx-auto bg-primary/10 rounded-full flex items-center justify-center text-primary text-2xl mb-4">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <h3 className="font-heading font-bold text-xl mb-3">Find Local Sales</h3>
              <p className="text-gray-600">Search for car boot sales near you with our easy-to-use location search. Filter by day, distance, and amenities.</p>
            </div>
            
            {/* Step 2 */}
            <div className="text-center">
              <div className="w-16 h-16 mx-auto bg-primary/10 rounded-full flex items-center justify-center text-primary text-2xl mb-4">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <h3 className="font-heading font-bold text-xl mb-3">List Your Sale</h3>
              <p className="text-gray-600">Create your listing in minutes. Add all the important details like location, pricing, and amenities to attract visitors.</p>
            </div>
            
            {/* Step 3 */}
            <div className="text-center">
              <div className="w-16 h-16 mx-auto bg-primary/10 rounded-full flex items-center justify-center text-primary text-2xl mb-4">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <h3 className="font-heading font-bold text-xl mb-3">Get Reminders</h3>
              <p className="text-gray-600">We'll send you reminders before your event to confirm it's still going ahead, helping you keep your listing up to date.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Upgrade Callout */}
      <section className="py-12 md:py-16 bg-primary/10">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-2 gap-8 items-center">
            <div>
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 mb-4">Ready to grow your car boot sale?</h2>
              <p className="text-gray-600 mb-6">Upgrade to our premium plan and list multiple events, get priority placement in search results, and add photos to your listings.</p>
              
              <ul className="space-y-3 mb-8">
                <li className="flex items-start">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary mt-1 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>List unlimited car boot sales each week</span>
                </li>
                <li className="flex items-start">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary mt-1 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Add up to 5 photos to each listing</span>
                </li>
                <li className="flex items-start">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary mt-1 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Get featured placement in search results</span>
                </li>
                <li className="flex items-start">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary mt-1 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Access detailed visitor analytics</span>
                </li>
              </ul>
              
              <Button className="inline-block bg-primary hover:bg-primary/90 text-white font-medium px-6 py-3 rounded-lg transition-colors">
                Upgrade to Premium
              </Button>
            </div>
            
            <div className="rounded-lg overflow-hidden shadow-lg hidden md:block">
              <img 
                src="https://images.unsplash.com/photo-1531256379416-9f000e90aacc?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&h=600&q=80" 
                alt="Busy car boot sale with many visitors" 
                className="w-full h-auto" 
              />
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
}
