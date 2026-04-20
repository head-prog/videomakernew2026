import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Film, Clock, MoreVertical } from "lucide-react";
import type { Project } from "@/types";

export default async function ProjectsPage() {
  const supabase = await createClient();
  const { data: projects } = await supabase
    .from("projects")
    .select("*")
    .order("updated_at", { ascending: false });

  const projectList: Project[] = projects || [];

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto">
      <header className="mb-12">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-primary mb-3">
              — Your workspace
            </p>
            <h1 className="font-display text-5xl md:text-6xl leading-[0.95] tracking-tight">
              Projects
            </h1>
            <p className="text-muted-foreground mt-3">
              {projectList.length === 0
                ? "Ready to make your first video?"
                : `${projectList.length} ${projectList.length === 1 ? "project" : "projects"} in your reel`}
            </p>
          </div>

          <Link href="/projects/new">
            <Button size="lg">
              <Plus className="h-4 w-4" />
              New Project
            </Button>
          </Link>
        </div>
      </header>

      {projectList.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projectList.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="relative rounded-xl border-2 border-dashed border-border p-16 text-center">
      <div className="absolute top-6 left-6 w-8 h-8 border-l-2 border-t-2 border-primary/40" />
      <div className="absolute top-6 right-6 w-8 h-8 border-r-2 border-t-2 border-primary/40" />
      <div className="absolute bottom-6 left-6 w-8 h-8 border-l-2 border-b-2 border-primary/40" />
      <div className="absolute bottom-6 right-6 w-8 h-8 border-r-2 border-b-2 border-primary/40" />

      <div className="relative inline-block mb-6">
        <Film className="h-12 w-12 text-primary mx-auto" strokeWidth={1.25} />
        <div className="absolute inset-0 bg-primary/30 blur-2xl" />
      </div>

      <h2 className="font-display text-3xl md:text-4xl mb-3">
        Let's make your <span className="italic">first edit.</span>
      </h2>
      <p className="text-muted-foreground max-w-md mx-auto mb-8">
        Upload a few photos or clips, pick a style, and watch Reel turn them into
        a cinematic video.
      </p>

      <Link href="/projects/new">
        <Button size="lg">
          <Plus className="h-4 w-4" />
          Start a new project
        </Button>
      </Link>
    </div>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const statusVariant = {
    draft: "outline" as const,
    rendering: "default" as const,
    completed: "success" as const,
    failed: "destructive" as const,
  }[project.status];

  return (
    <Link
      href={`/projects/${project.id}`}
      className="group block rounded-lg overflow-hidden border border-border hover:border-primary/40 transition-all bg-card"
    >
      {/* Thumbnail */}
      <div className="aspect-video bg-gradient-to-br from-amber-900/40 to-background relative overflow-hidden">
        {project.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={project.thumbnail_url}
            alt={project.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center dot-grid">
            <Film className="h-10 w-10 text-primary/40" strokeWidth={1.25} />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute top-3 right-3">
          <Badge variant={statusVariant}>{project.status}</Badge>
        </div>
      </div>

      {/* Info */}
      <div className="p-4">
        <h3 className="font-display text-xl mb-1 truncate group-hover:text-primary transition-colors">
          {project.title}
        </h3>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="uppercase tracking-widest">{project.template}</span>
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            <span className="font-mono">
              {new Date(project.updated_at).toLocaleDateString()}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
