import { useStripe, Elements, PaymentElement, useElements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/auth-context';
import Layout from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  Loader2, 
  CreditCard, 
  Check, 
  Star, 
  Images, 
  Megaphone, 
  Crown, 
  Calendar,
  ArrowLeft,
  Shield,
  Clock
} from 'lucide-react';

// Load Stripe with proper error handling for missing key
let stripePromise: Promise<any> | null = null;
if (import.meta.env.VITE_STRIPE_PUBLIC_KEY) {
  stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY);
}

const SubscribeForm = () => {
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true);

    try {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/dashboard?payment=success`,
        },
      });

      if (error) {
        console.error('Payment confirmation error:', error);
        toast({
          title: "Payment Failed",
          description: error.message || "There was a problem processing your payment. Please try again.",
          variant: "destructive",
        });
      } else {
        // Payment succeeded - user will be redirected to return_url
        toast({
          title: "Payment Successful! 🎉",
          description: "Welcome to Premium! Your account has been upgraded.",
          variant: "default",
        });
        
        // Invalidate auth and listings cache
        queryClient.invalidateQueries({ queryKey: ['/api/auth/me'] });
        queryClient.invalidateQueries({ queryKey: ['/api/car-boot-sales'] });
      }
    } catch (error) {
      console.error('Payment error:', error);
      toast({
        title: "Payment Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="p-4 border border-gray-200 rounded-lg bg-gray-50">
        <PaymentElement
          options={{
            layout: "tabs",
            paymentMethodOrder: ['card']
          }}
        />
      </div>
      
      <div className="flex gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => setLocation('/dashboard')}
          className="flex-1"
          disabled={isProcessing}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Cancel
        </Button>
        
        <Button
          type="submit"
          disabled={!stripe || isProcessing}
          className="flex-1 bg-blue-600 hover:bg-blue-700"
          data-testid="button-complete-payment"
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <CreditCard className="h-4 w-4 mr-2" />
              Complete Payment - £25/year
            </>
          )}
        </Button>
      </div>
    </form>
  );
};

export default function Subscribe() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const [clientSecret, setClientSecret] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [hasStripeError, setHasStripeError] = useState(false);
  const { toast } = useToast();

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      toast({
        title: "Login Required",
        description: "You need to be logged in to upgrade to Premium.",
        variant: "default",
      });
      setLocation("/login");
    }
  }, [authLoading, isAuthenticated, setLocation, toast]);

  // Redirect if already premium
  useEffect(() => {
    if (user?.isPremium) {
      toast({
        title: "Already Premium! ⭐",
        description: "Your account is already upgraded to Premium.",
        variant: "default",
      });
      setLocation("/dashboard");
    }
  }, [user, setLocation, toast]);

  // Create subscription when component mounts
  useEffect(() => {
    if (!isAuthenticated || !user || user.isPremium) {
      return;
    }

    const createSubscription = async () => {
      try {
        setIsLoading(true);
        
        const response = await apiRequest('/api/create-subscription', {
          method: 'POST',
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => null);
          
          if (response.status === 500 && errorData?.error?.includes('Stripe')) {
            setHasStripeError(true);
            toast({
              title: "Stripe Configuration Required",
              description: "Stripe payment processing is not yet configured. Please contact support.",
              variant: "destructive",
            });
            return;
          }
          
          throw new Error(errorData?.message || 'Failed to create subscription');
        }

        const data = await response.json();
        
        if (data.clientSecret) {
          setClientSecret(data.clientSecret);
        } else {
          throw new Error('No client secret returned');
        }
      } catch (error) {
        console.error('Failed to create subscription:', error);
        toast({
          title: "Subscription Error",
          description: error instanceof Error ? error.message : "Failed to set up payment. Please try again.",
          variant: "destructive",
        });
        setLocation('/dashboard');
      } finally {
        setIsLoading(false);
      }
    };

    createSubscription();
  }, [isAuthenticated, user, toast, setLocation]);

  // Show loading state
  if (authLoading || isLoading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <Card>
            <CardContent className="p-8 text-center">
              <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
              <h2 className="font-heading text-xl font-semibold text-gray-900 mb-2">
                Setting up payment...
              </h2>
              <p className="text-gray-600">
                Please wait while we prepare your Premium upgrade
              </p>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  // Show Stripe configuration error
  if (hasStripeError) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <Card>
            <CardContent className="p-8 text-center">
              <Shield className="h-16 w-16 mx-auto mb-4 text-yellow-500" />
              <h2 className="font-heading text-xl font-semibold text-gray-900 mb-2">
                Payment System Unavailable
              </h2>
              <p className="text-gray-600 mb-6">
                The payment system is currently being configured. Please try again later or contact support.
              </p>
              <Button onClick={() => setLocation('/dashboard')} variant="outline">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Return to Dashboard
              </Button>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  // Don't render if not authenticated or already premium (handled by redirects above)
  if (!isAuthenticated || !user || user.isPremium) {
    return null;
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="text-center mb-8">
          <Badge variant="secondary" className="mb-4">
            <Crown className="h-4 w-4 mr-2" />
            Premium Upgrade
          </Badge>
          <h1 className="font-heading text-3xl md:text-4xl font-bold text-gray-900 mb-4">
            Upgrade to Premium
          </h1>
          <p className="text-xl text-gray-600">
            Unlock advanced features for your car boot sale listings
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Premium Features */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Star className="h-5 w-5 mr-2 text-yellow-500" />
                Premium Features
              </CardTitle>
              <CardDescription>
                Everything you need for professional car boot sale listings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start space-x-3">
                <Check className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium">Unlimited Description Length</p>
                  <p className="text-sm text-gray-600">Write detailed descriptions without the 100-word limit</p>
                </div>
              </div>
              
              <div className="flex items-start space-x-3">
                <Check className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium">Multiple Images</p>
                  <p className="text-sm text-gray-600">Upload up to 10 high-quality images per listing</p>
                </div>
              </div>
              
              <div className="flex items-start space-x-3">
                <Check className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium">Featured Listings</p>
                  <p className="text-sm text-gray-600">Get priority placement in search results</p>
                </div>
              </div>
              
              <div className="flex items-start space-x-3">
                <Check className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium">Event Announcements</p>
                  <p className="text-sm text-gray-600">Send updates and announcements to interested buyers</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <Check className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium">Priority Support</p>
                  <p className="text-sm text-gray-600">Get faster response times for help and support</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Form */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <CreditCard className="h-5 w-5 mr-2" />
                Complete Your Upgrade
              </CardTitle>
              <CardDescription>
                Secure payment processed by Stripe
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Pricing Display */}
              <div className="bg-blue-50 p-6 rounded-lg mb-6 text-center">
                <div className="text-3xl font-bold text-blue-900 mb-2">£25</div>
                <div className="text-blue-700 font-medium mb-1">per year</div>
                <div className="text-sm text-blue-600">
                  <Clock className="h-4 w-4 inline mr-1" />
                  Just £2.08 per month
                </div>
              </div>

              <Separator className="mb-6" />

              {/* Payment Form */}
              {clientSecret && stripePromise ? (
                <Elements stripe={stripePromise} options={{ 
                  clientSecret,
                  appearance: {
                    theme: 'stripe',
                    variables: {
                      colorPrimary: '#2563eb',
                    },
                  },
                }}>
                  <SubscribeForm />
                </Elements>
              ) : (
                <div className="text-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto mb-4" />
                  <p className="text-gray-600">Loading payment form...</p>
                </div>
              )}

              {/* Security Notice */}
              <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-600 text-center">
                  <Shield className="h-4 w-4 inline mr-1" />
                  Payments are processed securely by Stripe. Your card details are never stored on our servers.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* FAQ Section */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Frequently Asked Questions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Can I cancel anytime?</h4>
              <p className="text-gray-600 text-sm">Yes, you can cancel your subscription at any time from your dashboard. You'll continue to have Premium features until your current billing period ends.</p>
            </div>
            
            <Separator />
            
            <div>
              <h4 className="font-medium text-gray-900 mb-2">What happens to my existing listings?</h4>
              <p className="text-gray-600 text-sm">All your existing listings remain active. Premium features will be applied to new listings and you can edit existing ones to take advantage of the new capabilities.</p>
            </div>
            
            <Separator />
            
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Is this a recurring payment?</h4>
              <p className="text-gray-600 text-sm">Yes, this is an annual subscription that will automatically renew each year. You'll receive an email reminder before each renewal.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}