import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Mail, CheckCircle, ArrowLeft } from "lucide-react";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Link } from "wouter";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Form schema for validation
const registerSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email("Please enter a valid email address"),
  phone: z.string().regex(/^(\+44|0)\d{9,10}$/, "Please enter a valid UK phone number"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string(),
  terms: z.boolean().refine(val => val === true, {
    message: "You must accept the terms and conditions"
  }),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type RegisterFormData = z.infer<typeof registerSchema>;

export default function Register() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  
  // Registration success state
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [showResendForm, setShowResendForm] = useState(false);
  
  // Check for resend query parameter
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('resend') === 'true') {
      setShowResendForm(true);
    }
  }, []);
  
  // Initialize form with react-hook-form
  const form = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      terms: false,
    },
  });
  
  // Register mutation
  const mutation = useMutation({
    mutationFn: async (data: Omit<RegisterFormData, "confirmPassword" | "terms">) => {
      return apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    onSuccess: (response) => {
      setUserEmail(response.email);
      setRegistrationSuccess(true);
      toast({
        title: "Registration successful",
        description: "Please check your email to confirm your account.",
      });
    },
    onError: (error: any) => {
      console.error("Registration error:", error);
      toast({
        title: "Registration failed",
        description: error.message || "An error occurred during registration",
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
        description: "If an account with this email exists, a confirmation email has been sent.",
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
  const onSubmit = (data: RegisterFormData) => {
    const { confirmPassword, terms, ...userData } = data;
    mutation.mutate(userData);
  };
  
  // Handle resend confirmation
  const handleResendConfirmation = () => {
    if (userEmail) {
      resendMutation.mutate(userEmail);
    }
  };
  
  // Handle resend for unknown email
  const handleResendForEmail = (email: string) => {
    resendMutation.mutate(email);
  };
  
  // Render success state after registration
  if (registrationSuccess) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-md">
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-12 h-12 flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-green-500" />
              </div>
              <CardTitle className="text-green-700">Registration Successful!</CardTitle>
              <CardDescription>
                We've sent a confirmation email to {userEmail}
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center space-y-4">
              <p className="text-sm text-gray-600">
                Please check your email and click the confirmation link to activate your account.
              </p>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <p className="text-sm text-yellow-800">
                  💡 <strong>Tip:</strong> Check your spam folder if you don't see the email within a few minutes.
                </p>
              </div>
              <div className="space-y-2">
                <Button 
                  onClick={handleResendConfirmation}
                  disabled={resendMutation.isPending}
                  className="w-full"
                  variant="outline"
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
                <Button 
                  onClick={() => navigate("/login")} 
                  variant="ghost" 
                  className="w-full"
                  data-testid="button-go-login"
                >
                  Go to Login
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }
  
  // Render resend form when accessed via ?resend=true
  if (showResendForm) {
    const [resendEmail, setResendEmail] = useState("");
    
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-md">
          <Card>
            <CardHeader>
              <Button 
                onClick={() => setShowResendForm(false)} 
                variant="ghost" 
                size="sm" 
                className="w-fit mb-2"
                data-testid="button-back"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <CardTitle>Resend Confirmation Email</CardTitle>
              <CardDescription>
                Enter your email address to receive a new confirmation link
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="resend-email" className="text-sm font-medium">
                  Email Address
                </label>
                <Input 
                  id="resend-email"
                  type="email"
                  placeholder="Your email address"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  data-testid="input-resend-email"
                />
              </div>
              <Button 
                onClick={() => handleResendForEmail(resendEmail)}
                disabled={!resendEmail || resendMutation.isPending}
                className="w-full"
                data-testid="button-send-confirmation"
              >
                {resendMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Mail className="h-4 w-4 mr-2" />
                    Send Confirmation Email
                  </>
                )}
              </Button>
              <p className="text-xs text-gray-500 text-center">
                We'll send a confirmation email if an account with this address exists.
              </p>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }
  
  // Render registration form (default)
  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-md">
        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          <div className="p-6 md:p-8">
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 mb-4">
              Create Your Account
            </h1>
            <p className="text-gray-600 mb-6">
              Join CarBootSale.com to list your car boot sales and find events in your area.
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
                          placeholder="Choose a username" 
                          {...field}
                          data-testid="input-username"
                        />
                      </FormControl>
                      <FormDescription>
                        This will be used to log in to your account
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address</FormLabel>
                      <FormControl>
                        <Input 
                          type="email"
                          placeholder="Your email address" 
                          {...field}
                          data-testid="input-email"
                        />
                      </FormControl>
                      <FormDescription>
                        We'll never share your email with anyone else
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Your UK phone number" 
                          {...field}
                          data-testid="input-phone"
                        />
                      </FormControl>
                      <FormDescription>
                        For event confirmations and updates
                      </FormDescription>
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
                          placeholder="Create a password" 
                          {...field}
                          data-testid="input-password"
                        />
                      </FormControl>
                      <FormDescription>
                        Must be at least 6 characters
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirm Password</FormLabel>
                      <FormControl>
                        <Input 
                          type="password" 
                          placeholder="Confirm your password" 
                          {...field}
                          data-testid="input-confirm-password"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="terms"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 py-2">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="checkbox-terms"
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>
                          I agree to the <a href="/terms" className="text-primary hover:underline">Terms of Service</a> and <a href="/privacy" className="text-primary hover:underline">Privacy Policy</a>
                        </FormLabel>
                        <FormMessage />
                      </div>
                    </FormItem>
                  )}
                />
                
                <Button 
                  type="submit" 
                  className="w-full bg-primary hover:bg-primary/90"
                  disabled={mutation.isPending}
                  data-testid="button-register"
                >
                  {mutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating Account...
                    </>
                  ) : (
                    "Create Account"
                  )}
                </Button>
              </form>
            </Form>
            
            <div className="mt-6 text-center">
              <p className="text-sm text-gray-600">
                Already have an account?{" "}
                <Link href="/login" className="text-primary hover:underline">
                  Sign in here
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}