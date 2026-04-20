"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import {
  Film, FolderOpen, Plus, Music, Settings, LogOut, User as UserIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { User } from "@supabase/supabase-js";

const nav = [
  { href: "/projects", label: "Projects", icon: FolderOpen },
  { href: "/projects/new", label: "New Project", icon: Plus },
  { href: "/music", label: "Music Library", icon: Music },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ user }: { user: User }) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  const displayName = user.user_metadata?.full_name || user.email?.split("@")[0];
  const initial = (displayName?.[0] || "R").toUpperCase();

  return (
    <aside className="hidden lg:flex lg:w-64 flex-col border-r border-border/40 bg-card/30 backdrop-blur-sm">
      <div className="p-6 border-b border-border/40">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="relative">
            <Film className="h-5 w-5 text-primary" strokeWidth={1.5} />
            <div className="absolute inset-0 bg-primary/30 blur-lg group-hover:blur-xl transition-all" />
          </div>
          <span className="font-display text-2xl tracking-tight">
            Reel<span className="text-primary">.</span>
          </span>
        </Link>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        <p className="text-xs uppercase tracking-widest text-muted-foreground px-3 pb-3">
          Workspace
        </p>
        {nav.map((item) => {
          const active = pathname === item.href ||
                         (item.href !== "/projects" && pathname.startsWith(item.href));
          const activeExact = item.href === "/projects" && pathname === "/projects";
          const isActive = activeExact || (item.href !== "/projects" && active);
          
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-all group relative",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
              )}
            >
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary rounded-r" />
              )}
              <item.icon className="h-4 w-4" strokeWidth={1.5} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-border/40">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-secondary/50 transition-colors">
              <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center text-sm font-medium text-primary shrink-0">
                {initial}
              </div>
              <div className="text-left min-w-0">
                <p className="text-sm font-medium truncate">{displayName}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" side="top" align="end">
            <DropdownMenuLabel>Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <UserIcon className="h-4 w-4 mr-2" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive">
              <LogOut className="h-4 w-4 mr-2" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}
