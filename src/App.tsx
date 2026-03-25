import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/contexts/AuthContext";
import { PrivateRoute, PublicRoute } from "@/components/guards/RouteGuards";
import Dashboard from "./pages/Dashboard";
import CreateSession from "./pages/CreateSession";
import ActiveSession from "./pages/ActiveSession";
import PostSession from "./pages/PostSession";
import MySessions from "./pages/MySessions";
import AuthScreen from "./pages/AuthScreen";
import AccountSettings from "./pages/AccountSettings";
import SupportPage from "./pages/SupportPage";
import AboutUs from "./pages/AboutUs";
import PlatformPage from "./pages/PlatformPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<PublicRoute><AuthScreen /></PublicRoute>} />
              <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
              <Route path="/create-session" element={<PrivateRoute><CreateSession /></PrivateRoute>} />
              <Route path="/session/active" element={<PrivateRoute><ActiveSession /></PrivateRoute>} />
              <Route path="/session/complete" element={<PrivateRoute><PostSession /></PrivateRoute>} />
              <Route path="/sessions" element={<PrivateRoute><MySessions /></PrivateRoute>} />
              <Route path="/sessions/*" element={<PrivateRoute><MySessions /></PrivateRoute>} />
              <Route path="/library/*" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
              <Route path="/progress/*" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
              <Route path="/settings/account" element={<PrivateRoute><AccountSettings /></PrivateRoute>} />
              <Route path="/settings/*" element={<PrivateRoute><AccountSettings /></PrivateRoute>} />
              <Route path="/support" element={<PrivateRoute><SupportPage /></PrivateRoute>} />
              <Route path="/about" element={<PrivateRoute><AboutUs /></PrivateRoute>} />
              <Route path="/platform" element={<PrivateRoute><PlatformPage /></PrivateRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
