import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "./contexts/auth-context";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import SearchResults from "@/pages/search";
import ListingForm from "@/pages/listing-form";
import ListingDetail from "@/pages/listing-detail";
import EditListing from "@/pages/edit-listing";
import Login from "@/pages/login";
import Register from "@/pages/register";
import Dashboard from "@/pages/dashboard";
import ConfirmEmail from "@/pages/confirm-email";
import Subscribe from "@/pages/subscribe";

function Router() {
  return (
    <Switch>
      {/* Main pages */}
      <Route path="/" component={Home} />
      <Route path="/search" component={SearchResults} />
      <Route path="/list-sale" component={ListingForm} />
      <Route path="/sale/:id" component={ListingDetail} />
      <Route path="/edit-listing/:id" component={EditListing} />
      
      {/* Auth pages */}
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/confirm-email" component={ConfirmEmail} />
      
      {/* Subscription pages */}
      <Route path="/subscribe" component={Subscribe} />
      
      {/* Fallback to 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
