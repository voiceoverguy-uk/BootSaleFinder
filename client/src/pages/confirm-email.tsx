import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { Loader2, CheckCircle, XCircle, Mail } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type ConfirmationState = 'loading' | 'success' | 'expired' | 'invalid' | 'error';

export default function ConfirmEmail() {
  const [, params] = useRoute("/confirm-email");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  
  const [state, setState] = useState<ConfirmationState>('loading');
  const [countdown, setCountdown] = useState(5);
  
  // Get token from URL query params
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get('token');
  
  useEffect(() => {
    if (!token) {
      setState('invalid');
      return;
    }
    
    confirmEmail(token);
  }, [token]);
  
  // Auto redirect after success
  useEffect(() => {
    if (state === 'success' && countdown > 0) {
      const timer = setTimeout(() => {
        setCountdown(countdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (state === 'success' && countdown === 0) {
      navigate("/login");
    }
  }, [state, countdown, navigate]);
  
  const confirmEmail = async (token: string) => {
    try {
      const response = await apiRequest(`/api/confirm-email?token=${encodeURIComponent(token)}`, {
        method: "GET",
      });
      
      setState('success');
      toast({
        title: "Email confirmed successfully!",
        description: "Your account is now active. You can log in.",
      });
    } catch (error: any) {
      console.error("Email confirmation error:", error);
      
      // Handle different error types
      if (error.message?.includes('expired')) {
        setState('expired');
      } else if (error.message?.includes('Invalid')) {
        setState('invalid');
      } else {
        setState('error');
      }
      
      toast({
        title: "Confirmation failed",
        description: error.message || "Failed to confirm email address",
        variant: "destructive",
      });
    }
  };
  
  const handleResendConfirmation = async () => {
    try {
      // We don't have the email here, so redirect to registration with resend option
      navigate("/register?resend=true");
    } catch (error) {
      toast({
        title: "Error",
        description: "Unable to redirect to resend page",
        variant: "destructive",
      });
    }
  };
  
  const renderContent = () => {
    switch (state) {
      case 'loading':
        return (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-12 h-12 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
              </div>
              <CardTitle>Confirming Your Email</CardTitle>
              <CardDescription>
                Please wait while we verify your email address...
              </CardDescription>
            </CardHeader>
          </Card>
        );
        
      case 'success':
        return (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-12 h-12 flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-green-500" />
              </div>
              <CardTitle className="text-green-700">Email Confirmed!</CardTitle>
              <CardDescription>
                Your account has been successfully activated.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center space-y-4">
              <p className="text-sm text-gray-600">
                You can now log in to your account and start using Car Boot Sales UK.
              </p>
              <p className="text-sm font-medium">
                Redirecting to login in {countdown} seconds...
              </p>
              <Button 
                onClick={() => navigate("/login")} 
                className="w-full"
                data-testid="button-login-now"
              >
                Log In Now
              </Button>
            </CardContent>
          </Card>
        );
        
      case 'expired':
        return (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-12 h-12 flex items-center justify-center">
                <XCircle className="h-8 w-8 text-orange-500" />
              </div>
              <CardTitle className="text-orange-700">Confirmation Link Expired</CardTitle>
              <CardDescription>
                This confirmation link has expired. Confirmation links are valid for 24 hours.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center space-y-4">
              <p className="text-sm text-gray-600">
                Don't worry! You can request a new confirmation email.
              </p>
              <div className="space-y-2">
                <Button 
                  onClick={handleResendConfirmation} 
                  className="w-full"
                  data-testid="button-resend-confirmation"
                >
                  <Mail className="h-4 w-4 mr-2" />
                  Request New Confirmation Email
                </Button>
                <Button 
                  onClick={() => navigate("/login")} 
                  variant="outline" 
                  className="w-full"
                  data-testid="button-back-login"
                >
                  Back to Login
                </Button>
              </div>
            </CardContent>
          </Card>
        );
        
      case 'invalid':
        return (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-12 h-12 flex items-center justify-center">
                <XCircle className="h-8 w-8 text-red-500" />
              </div>
              <CardTitle className="text-red-700">Invalid Confirmation Link</CardTitle>
              <CardDescription>
                This confirmation link is not valid or has already been used.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center space-y-4">
              <p className="text-sm text-gray-600">
                The link may be corrupted, already used, or from an old email.
              </p>
              <div className="space-y-2">
                <Button 
                  onClick={handleResendConfirmation} 
                  className="w-full"
                  data-testid="button-resend-confirmation"
                >
                  <Mail className="h-4 w-4 mr-2" />
                  Request New Confirmation Email
                </Button>
                <Button 
                  onClick={() => navigate("/login")} 
                  variant="outline" 
                  className="w-full"
                  data-testid="button-back-login"
                >
                  Back to Login
                </Button>
              </div>
            </CardContent>
          </Card>
        );
        
      case 'error':
      default:
        return (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-12 h-12 flex items-center justify-center">
                <XCircle className="h-8 w-8 text-red-500" />
              </div>
              <CardTitle className="text-red-700">Confirmation Failed</CardTitle>
              <CardDescription>
                We couldn't confirm your email address due to a technical error.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center space-y-4">
              <p className="text-sm text-gray-600">
                Please try again, or contact support if the problem persists.
              </p>
              <div className="space-y-2">
                <Button 
                  onClick={() => window.location.reload()} 
                  className="w-full"
                  data-testid="button-try-again"
                >
                  Try Again
                </Button>
                <Button 
                  onClick={handleResendConfirmation} 
                  variant="outline" 
                  className="w-full"
                  data-testid="button-resend-confirmation"
                >
                  <Mail className="h-4 w-4 mr-2" />
                  Request New Confirmation Email
                </Button>
              </div>
            </CardContent>
          </Card>
        );
    }
  };
  
  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="font-heading text-3xl font-bold text-gray-900 mb-2">
            Email Confirmation
          </h1>
          <p className="text-gray-600">
            Car Boot Sales UK
          </p>
        </div>
        
        {renderContent()}
      </div>
    </Layout>
  );
}