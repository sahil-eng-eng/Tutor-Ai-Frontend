import {
  LayoutDashboard,
  Play,
  BookOpen,
  Library,
  FileText,
  Upload,
  HelpCircle,
  BarChart3,
  Flame,
  TrendingUp,
  User,
  Settings,
  Palette,
  ChevronDown,
  Sparkles,
  CheckCircle2,
  ListMusic,
  LogOut,
  LifeBuoy,
  Info,
  Layers,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useLocation, useNavigate } from "react-router-dom";
import { useTheme } from "@/components/ThemeProvider";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { useLogoutMutation } from "@/lib/api/endpoints/auth";
import { ROUTES } from "@/lib/constants";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

interface NavItemGroup {
  label: string;
  items: {
    title: string;
    url: string;
    icon: React.ElementType;
    children?: { title: string; url: string; icon: React.ElementType }[];
  }[];
}

const navGroups: NavItemGroup[] = [
  {
    label: "Main",
    items: [
      { title: "Dashboard", url: "/", icon: LayoutDashboard },
      { title: "Start New Session", url: "/create-session", icon: Sparkles },
    ],
  },
  {
    label: "Sessions",
    items: [
      {
        title: "My Sessions",
        url: "/sessions",
        icon: BookOpen,
        children: [
          { title: "Active Sessions", url: "/sessions/active", icon: Play },
          { title: "Completed", url: "/sessions/completed", icon: CheckCircle2 },
          { title: "Playlists", url: "/sessions/playlists", icon: ListMusic },
        ],
      },
    ],
  },
  {
    label: "Resources",
    items: [
      {
        title: "My Library",
        url: "/library",
        icon: Library,
        children: [
          { title: "My Notes", url: "/library/notes", icon: FileText },
          { title: "Uploads", url: "/library/uploads", icon: Upload },
          { title: "Question Banks", url: "/library/questions", icon: HelpCircle },
        ],
      },
    ],
  },
  {
    label: "Insights",
    items: [
      {
        title: "Progress",
        url: "/progress",
        icon: TrendingUp,
        children: [
          { title: "Attention Reports", url: "/progress/attention", icon: BarChart3 },
          { title: "Study Streaks", url: "/progress/streaks", icon: Flame },
          { title: "Performance", url: "/progress/performance", icon: TrendingUp },
        ],
      },
    ],
  },
  {
    label: "Account",
    items: [
      {
        title: "Settings",
        url: "/settings",
        icon: Settings,
        children: [
          { title: "Account", url: "/settings/account", icon: User },
          { title: "Preferences", url: "/settings/preferences", icon: Palette },
        ],
      },
      { title: "Support", url: "/support", icon: LifeBuoy },
      { title: "About Us", url: "/about", icon: Info },
      { title: "Platform", url: "/platform", icon: Layers },
    ],
  },
];

function CollapsibleNavItem({
  item,
  collapsed,
  currentPath,
}: {
  item: NavItemGroup["items"][0];
  collapsed: boolean;
  currentPath: string;
}) {
  const hasChildren = item.children && item.children.length > 0;
  const isChildActive = hasChildren && item.children!.some((c) => currentPath === c.url);
  const [open, setOpen] = useState(isChildActive);

  if (!hasChildren) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton asChild>
          <NavLink
            to={item.url}
            end
            className="flex items-center gap-3 rounded-sm px-3 py-1.5 text-[13px] text-sidebar-foreground transition-all duration-200 hover:text-foreground"
            activeClassName="text-primary font-semibold"
          >
            <item.icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{item.title}</span>}
          </NavLink>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        onClick={() => setOpen(!open)}
        className={cn(
          "flex w-full items-center gap-3 rounded-sm px-3 py-1.5 text-[13px] transition-all duration-200 hover:text-foreground cursor-pointer",
          isChildActive && "text-primary font-semibold"
        )}
      >
        <item.icon className="h-4 w-4 shrink-0" />
        {!collapsed && (
          <>
            <span className="flex-1 text-left">{item.title}</span>
            <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
              <ChevronDown className="h-3 w-3 opacity-50" />
            </motion.div>
          </>
        )}
      </SidebarMenuButton>
      <AnimatePresence>
        {open && !collapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="ml-4 border-l border-border/40 pl-3 mt-1 space-y-0.5">
              {item.children!.map((child) => (
                <NavLink
                  key={child.url}
                  to={child.url}
                  end
                  className="flex items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-sidebar-foreground transition-all duration-200 hover:text-foreground"
                  activeClassName="text-primary font-semibold"
                >
                  <child.icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{child.title}</span>
                </NavLink>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </SidebarMenuItem>
  );
}

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const currentPath = location.pathname;
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const logoutMutation = useLogoutMutation();

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        navigate(ROUTES.LOGIN);
      },
      onError: () => {
        // Even on error, clear local state and redirect
        navigate(ROUTES.LOGIN);
      },
    });
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-primary text-primary-foreground">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          {!collapsed && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="font-display text-base font-bold text-foreground"
            >
              Cognito
            </motion.span>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2">
        {navGroups.map((group) => (
          <SidebarGroup key={group.label}>
            {!collapsed && (
              <SidebarGroupLabel className="px-3 text-[10px] uppercase tracking-wider text-muted-foreground/50 font-medium">
                {group.label}
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <CollapsibleNavItem
                    key={item.title}
                    item={item}
                    collapsed={collapsed}
                    currentPath={currentPath}
                  />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="p-3 space-y-1">
        <button
          onClick={toggleTheme}
          className="flex w-full items-center gap-3 rounded-sm px-3 py-1.5 text-[13px] text-sidebar-foreground transition-all duration-200 hover:text-foreground"
        >
          <motion.div
            animate={{ rotate: theme === "dark" ? 180 : 0 }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
          >
            {theme === "dark" ? (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            ) : (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </motion.div>
          {!collapsed && <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>}
        </button>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-sm px-3 py-1.5 text-[13px] text-sidebar-foreground transition-all duration-200 hover:text-destructive"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </SidebarFooter>
    </Sidebar>
  );
}
