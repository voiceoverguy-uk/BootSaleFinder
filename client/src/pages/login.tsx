import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Mail, AlertCircle, ArrowLeft } from "lucide-react";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Form schema for validation
const loginSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function Login() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  
  // Email confirmation state
  const [showEmailNotConfirmed, setShowEmailNotConfirmed] = useState(false);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState("");
  
  // Initialize form with react-hook-form
  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });
  
  // Login mutation
  const mutation = useMutation({
    mutationFn: async (data: LoginFormData) => {
      return apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      toast({
        title: "Login successful",
        description: "Welcome back!",
      });
      navigate("/dashboard");
    },
    onError: (error: any) => {
      console.error("Login error:", error);
      
      // Handle email not confirmed error specifically
      if (error.emailNotConfirmed && error.email) {
        setUnconfirmedEmail(error.email);
        setShowEmailNotConfirmed(true);
        return;
      }
      
      // Handle other errors
      toast({
        title: "Login failed",
        description: error.message || "Please check your credentials and try again",
        variant: "destructive",
      });
    }
  });
  
  // Resend confirmation mutation
  const resendMutation = useMutation({
    mutationFn: async (email: string) => {
      return apiRequest("/api/auth/resend-confirmation", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
    },
    onSuccess: () => {
      toast({
        title: "Confirmation email sent",
        description: "Please check your email for a new confirmation link.",
      });
    },
    onError: (error: any) => {
      console.error("Resend confirmation error:", error);
      toast({
        title: "Error",
        description: "Failed to resend confirmation email. Please try again.",
        variant: "destructive",
      });
    }
  });
  
  // Handle form submission
  const onSubmit = (data: LoginFormData) => {
    mutation.mutate(data);
  };
  
  // Handle resend confirmation
  const handleResendConfirmation = () => {
    if (unconfirmedEmail) {
      resendMutation.mutate(unconfirmedEmail);
    }
  };
  
  // Handle back to login from email confirmation view
  const handleBackToLogin = () => {
    setShowEmailNotConfirmed(false);
    setUnconfirmedEmail("");
  };
  
  // Render email not confirmed state
  if (showEmailNotConfirmed) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-md">
          <Card>
            <CardHeader>
              <Button 
                onClick={handleBackToLogin} 
                variant="ghost" 
                size="sm" 
                className="w-fit mb-2"
                data-testid="button-back-login"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Login
              </Button>
              <CardTitle className="text-orange-700">Email Confirmation Required</CardTitle>
              <CardDescription>
                Your account needs to be activated before you can log in
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Account Not Activated</AlertTitle>
                <AlertDescription>
                  We sent a confirmation email to {unconfirmedEmail} when you registered. 
                  Please check your email and click the confirmation link to activate your account.
                </AlertDescription>
              </Alert>
              
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <p className="text-sm text-yellow-800">
                  💡 <strong>Tip:</strong> Check your spam folder if you don't see the email.
                </p>
              </div>
              
              <div className="space-y-2">
                <Button 
                  onClick={handleResendConfirmation}
                  disabled={resendMutation.isPending}
                  className="w-full"
                  data-testid="button-resend-confirmation"
                >
                  {resendMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Mail className="h-4 w-4 mr-2" />
                      Resend Confirmation Email
                    </>
                  )}
                </Button>
                
                <p className="text-xs text-gray-500 text-center">
                  Don't have access to this email? <Link href="/register" className="text-primary hover:underline">Create a new account</Link>
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }
  
  // Render login form (default)
  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-md">
        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          <div className="p-6 md:p-8">
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 mb-4">
              Login to Your Account
            </h1>
            <p className="text-gray-600 mb-6">
              Sign in to manage your car boot sale listings and account settings.
            </p>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Enter your username" 
                          {...field}
                          data-testid="input-username"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input 
                          type="password" 
                          placeholder="Enter your password" 
                          {...field}
                          data-testid="input-password"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="text-right text-sm">
                  <Link href="/forgot-password" className="text-primary hover:underline">
                    Forgot password?
                  </Link>
                </div>
                
                <Button 
                  type="submit" 
                  className="w-full bg-primary hover:bg-primary/90"
                  disabled={mutation.isPending}
                  data-testid="button-login"
                >
                  {mutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Logging in...
                    </>
                  ) : (
                    "Login"
                  )}
                </Button>
                
                <div className="text-center mt-4">
                  <p className="text-gray-600 text-sm">
                    Don't have an account?{" "}
                    <Link href="/register" className="text-primary hover:underline">
                      Register here
                    </Link>
                  </p>
                </div>
              </form>
            </Form>
          </div>
        </div>
      </div>
    </Layout>
  );
}