# Reel — Cinematic Video Maker

A Next.js + Supabase application for creating beautiful videos from photos and clips. Features drag-and-drop uploads, template-based styling, background music library, and cinematic transitions.

## Tech Stack

- **Next.js 15** (App Router, React 19)
- **TypeScript**
- **Tailwind CSS** + custom cinematic theme
- **Shadcn/ui** primitives (hand-built, no CLI needed)
- **Supabase** — Auth, Database, Storage
- **dnd-kit** — drag-and-drop reordering
- **react-dropzone** — file uploads
- **Framer Motion** — animations
- **Zustand** — editor state
- **Sonner** — toasts

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** and run the full `supabase/schema.sql` file
3. Go to **Storage** and create these buckets:
   - `uploads` — **Private** (user media)
   - `outputs` — **Public** (rendered videos)
   - `music` — **Public** (music library)
   - `thumbnails` — **Public** (project thumbnails)
4. After creating buckets, uncomment and run the storage policies at the bottom of `schema.sql`
5. Go to **Authentication > Providers** and enable Email + Google (optional)

### 3. Configure environment

Copy `.env.example` to `.env.local` and fill in values from Supabase Dashboard > Project Settings > API:

```bash
NEXT_PUBLIC_SUPABASE_URL=your_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Project Structure

```
video-maker-frontend/
├── app/
│   ├── (auth)/           # Login, signup
│   ├── (dashboard)/      # Protected app routes
│   │   ├── projects/
│   │   │   ├── page.tsx         # Projects list
│   │   │   ├── new/page.tsx     # Create project
│   │   │   └── [id]/page.tsx    # Editor
│   │   └── layout.tsx    # Sidebar layout
│   ├── auth/callback/    # OAuth callback
│   ├── layout.tsx        # Root layout
│   ├── page.tsx          # Landing page
│   └── globals.css       # Theme + custom effects
├── components/
│   ├── ui/               # Shadcn primitives
│   ├── landing/          # Landing page sections
│   ├── dashboard/        # Sidebar, mobile header
│   └── editor/           # Upload, grid, picker, render
├── lib/
│   ├── supabase/         # Client & server setup
│   ├── editor-store.ts   # Zustand store
│   └── utils.ts
├── types/
│   └── index.ts          # Shared types + templates
├── middleware.ts         # Auth route protection
└── supabase/
    └── schema.sql        # Database schema
```

## Design System

**Aesthetic**: Editorial cinematic — warm dark theme, amber accents, Instrument Serif display type, film grain overlay, vignette. Think Criterion Collection meets modern SaaS.

**Color palette** (in `globals.css`):
- Background: `hsl(24 10% 6%)` — warm black
- Primary: `hsl(38 92% 55%)` — amber glow
- Accent animations: film grain, shimmer, glow-pulse

**Typography**:
- Display: Instrument Serif (with italic variant)
- Sans: Geist
- Mono: Geist Mono

## Integrating 21st.dev MCP

The frontend is structured so you can enhance specific sections with components from [21st.dev](https://21st.dev) via their MCP server. Suggested swaps:

1. **Landing Hero** (`components/landing/hero.tsx`) — Browse hero sections
2. **Features grid** (`components/landing/features.tsx`) — Bento layouts
3. **Upload zone** (`components/editor/upload-zone.tsx`) — File upload widgets
4. **Music picker dialog** — Command palette / audio picker patterns
5. **Project cards** — Dashboard card patterns

When pulling 21st.dev components, adapt them to use our custom CSS variables (`hsl(var(--primary))` etc.) so the cinematic theme stays consistent.

## Next Steps — Backend Integration

The frontend is fully built but needs the actual video rendering backend. You chose **Next.js API routes with FFmpeg** — here's what to build next:

### Required API Routes

1. **`/api/upload`** — Get signed Supabase Storage URLs for client-side upload
2. **`/api/projects/[id]/media`** — Save media order and metadata
3. **`/api/render`** — Trigger render (calls FFmpeg)
4. **`/api/render/[id]/status`** — Poll render progress (or use Supabase Realtime)

### FFmpeg Setup

You'll need FFmpeg installed on your server. For Vercel, note the **60-second timeout** — you have a few options:

- **Small videos only** (< 60s render time) → Vercel API routes work
- **Longer renders** → Use Vercel Fluid Compute (800s) or deploy to a VPS
- **Production** → Run a separate worker (Railway, Render, Fly.io)

### Recommended libraries
- `fluent-ffmpeg` — Node.js FFmpeg wrapper
- `@ffmpeg-installer/ffmpeg` — bundled FFmpeg binary

## Deployment

**Vercel** (easiest):
1. Push to GitHub
2. Import project in Vercel
3. Add env variables
4. Deploy

**Don't forget** to update Supabase's Authentication > URL Configuration > Site URL and Redirect URLs to match your production domain.

## Features Checklist

- [x] Landing page with hero, features, templates, CTA
- [x] Email + Google OAuth signup/login
- [x] Protected dashboard with sidebar nav
- [x] Projects list with thumbnails and status
- [x] New project wizard with template picker
- [x] Drag-and-drop file upload (react-dropzone)
- [x] Sortable media grid (dnd-kit)
- [x] 6 pre-built templates (Cinematic, Travel, Wedding, etc.)
- [x] Music library picker dialog
- [x] Render button with progress states
- [x] Supabase schema with RLS
- [ ] Backend video rendering (FFmpeg)
- [ ] Supabase Realtime progress updates
- [ ] Video preview before export
- [ ] Per-clip duration adjustment
- [ ] Export format options (1080p / 4K / vertical)

## License

MIT
# videomakernew2026
