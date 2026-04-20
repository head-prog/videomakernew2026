# PRD — Reel Video Creation Backend

**Document Type:** Product Requirements Document
**Target Reader:** Claude Code (AI coding assistant)
**Project:** Reel — AI-assisted video creation platform
**Frontend:** Already built (Next.js 15, Supabase, Shadcn UI)
**Status:** Ready for backend implementation

---

## Table of Contents

1. [Context & Goals](#1-context--goals)
2. [System Architecture](#2-system-architecture)
3. [Tech Stack Decision](#3-tech-stack-decision)
4. [Data Flow — End to End](#4-data-flow--end-to-end)
5. [Database Schema (Already Exists)](#5-database-schema-already-exists)
6. [Supabase Storage Structure](#6-supabase-storage-structure)
7. [API Endpoints](#7-api-endpoints)
8. [Video Rendering Engine](#8-video-rendering-engine)
9. [Template Specifications](#9-template-specifications)
10. [Real-time Progress Updates](#10-real-time-progress-updates)
11. [File Structure to Create](#11-file-structure-to-create)
12. [Environment Variables](#12-environment-variables)
13. [Implementation Phases](#13-implementation-phases)
14. [Acceptance Criteria](#14-acceptance-criteria)
15. [Deployment](#15-deployment)
16. [Edge Cases & Error Handling](#16-edge-cases--error-handling)
17. [Performance Targets](#17-performance-targets)
18. [Testing Plan](#18-testing-plan)

---

## 1. Context & Goals

### Product Context
Reel is a web app where users upload photos and video clips, arrange them in order, pick a template and background music, and the system generates a finished video with cinematic transitions.

### What's Already Built (Frontend)
- Next.js 15 App Router with TypeScript
- Supabase Auth (email + Google OAuth)
- Supabase Storage buckets configured
- Project editor with drag-drop upload and sortable media grid
- Template picker (6 presets)
- Music picker dialog
- Render button with progress UI
- Zustand store for editor state
- Full DB schema with RLS policies

### What This PRD Covers (Backend)
1. File upload flow (client → Supabase Storage via signed URLs)
2. Render job orchestration (Next.js API routes)
3. Video rendering engine (FFmpeg-based)
4. Real-time progress updates (Supabase Realtime)
5. Output delivery (Supabase Storage public URL)

### Primary Goals
- **Free to operate** — no paid services beyond Supabase free tier
- **Simple first, optimized later** — ship a working MVP before adding complexity
- **Server-side render** — no client-side WebAssembly FFmpeg (too slow, too limited)
- **Template-driven** — each template defines transitions, timing, and effects

### Non-Goals (for v1)
- Multi-user collaboration
- Real-time video preview/scrubbing before render
- AI-generated content (captions, music, etc.)
- Custom transition editor
- Cloud GPU rendering

---

## 2. System Architecture

```
┌──────────────────┐    ┌────────────────────────┐
│  Next.js Client  │    │  Supabase (Free Tier)  │
│  (already built) │◄──►│                        │
│                  │    │  • Auth                │
│  - Upload files  │    │  • Postgres            │
│  - Arrange       │    │  • Storage (1GB free)  │
│  - Trigger render│    │  • Realtime            │
└────────┬─────────┘    └────────────────────────┘
         │
         ▼
┌────────────────────────────────────────────────┐
│  Next.js API Routes                            │
│  (same deployment)                             │
│                                                │
│  POST /api/upload/sign     → signed URLs       │
│  POST /api/render          → create job        │
│  GET  /api/render/[id]     → poll status       │
└────────┬───────────────────────────────────────┘
         │
         ▼ (child process)
┌────────────────────────────────────────────────┐
│  Render Worker (Node.js)                       │
│                                                │
│  1. Download media from Supabase Storage       │
│  2. Build FFmpeg command from template         │
│  3. Execute FFmpeg                             │
│  4. Update progress in DB (Supabase Realtime)  │
│  5. Upload result to outputs bucket            │
│  6. Mark project completed                     │
└────────────────────────────────────────────────┘
```

### Deployment Model

**Option A (Recommended for MVP): Single VPS or Railway**
- Next.js app runs on a VPS (Oracle Free Tier / Railway / Fly.io)
- FFmpeg installed on same machine
- Render jobs run as child processes of the Next.js server
- Works because Node.js can spawn long-running processes without timeout

**Option B (Production): Separate Worker Service**
- Next.js frontend on Vercel (stays free)
- Separate Node.js worker on Railway/Fly.io with FFmpeg
- Trigger worker via HTTP webhook or message queue
- Required if you ever hit Vercel's 60-second API timeout

**DECISION: Build for Option A first. The worker code is structured so it can be extracted into its own service later with minimal changes.**

---

## 3. Tech Stack Decision

### Required Dependencies

```json
{
  "dependencies": {
    "fluent-ffmpeg": "^2.1.3",
    "@ffmpeg-installer/ffmpeg": "^1.1.0",
    "@ffprobe-installer/ffprobe": "^2.1.2",
    "sharp": "^0.33.5",
    "@supabase/supabase-js": "^2.46.1"
  },
  "devDependencies": {
    "@types/fluent-ffmpeg": "^2.1.27"
  }
}
```

### Why These Choices

- **fluent-ffmpeg** — Type-safe Node.js wrapper. Mature, well-documented.
- **@ffmpeg-installer/ffmpeg** — Bundles FFmpeg binary. No system install required. Works on any platform.
- **@ffprobe-installer/ffprobe** — For reading video metadata (duration, dimensions).
- **sharp** — Image processing. Used for generating thumbnails and pre-processing photos.

### What We're Explicitly Not Using
- ❌ `@ffmpeg/ffmpeg` (browser WASM version — too slow)
- ❌ Python / MoviePy — Node.js keeps the stack simple
- ❌ Redis/BullMQ for v1 — overkill for MVP (add later if needed)
- ❌ Cloud Functions — timeouts too short

---

## 4. Data Flow — End to End

### Scenario: User renders a video

```
1. USER ACTION: Clicks "Render Video" in editor
   Frontend state: Zustand store has:
   - projectId
   - items[] (each with File, type, duration)
   - template
   - musicId

2. FRONTEND: POST /api/upload/sign
   Request:  { projectId, files: [{name, size, type}, ...] }
   Response: { signedUrls: [{ url, path, token }, ...] }

3. FRONTEND: Upload each file directly to Supabase Storage
   - PUT to signed URL
   - Show per-file upload progress
   - On success, collect file paths

4. FRONTEND: POST /api/projects/{id}/media
   Request:  { media: [{ file_path, file_type, order_index, duration }, ...] }
   - Saves media order to project_media table

5. FRONTEND: POST /api/render
   Request:  { projectId }
   Response: { jobId, status: 'queued' }
   - Inserts row in render_jobs
   - Kicks off render worker (spawn child process OR await directly)

6. WORKER (async): Renders the video
   a. Fetch project + media from DB
   b. Download source files from Supabase Storage to /tmp
   c. Pre-process images (resize, apply Ken Burns frames)
   d. Build FFmpeg command from template config
   e. Execute FFmpeg (stream progress via stderr parsing)
   f. Every 2 seconds: UPDATE render_jobs SET progress=N
   g. Upload final MP4 to Supabase Storage (outputs bucket)
   h. UPDATE projects SET status='completed', output_url=...
   i. Clean up /tmp files

7. FRONTEND: Subscribed to render_jobs changes via Realtime
   - Receives progress updates in real time
   - When status='completed', shows download button

8. USER: Clicks download → gets public Supabase Storage URL
```

---

## 5. Database Schema (Already Exists)

Reference `supabase/schema.sql` from the frontend project. Key tables:

```sql
-- Simplified view - refer to schema.sql for complete DDL

projects (
  id, user_id, title, status, template, music_id,
  output_url, thumbnail_url, progress, created_at, updated_at
)

project_media (
  id, project_id, file_path, file_type, duration, order_index, created_at
)

render_jobs (
  id, project_id, status, progress, error_message,
  started_at, completed_at, created_at
)

music (
  id, title, artist, file_path, duration, mood, is_public
)
```

### Required DB Changes for Backend

Add this to your schema:

```sql
-- Function to enable realtime on render_jobs
alter publication supabase_realtime add table public.render_jobs;
alter publication supabase_realtime add table public.projects;

-- Index for faster render queue queries
create index if not exists render_jobs_status_created_idx
  on public.render_jobs(status, created_at)
  where status in ('queued', 'processing');
```

---

## 6. Supabase Storage Structure

### Bucket: `uploads` (private)

```
{user_id}/
  {project_id}/
    {uuid}.jpg
    {uuid}.mp4
    {uuid}.png
```

### Bucket: `outputs` (public)

```
{user_id}/
  {project_id}/
    video.mp4
    thumbnail.jpg
```

### Bucket: `music` (public)

```
{mood}/
  {slug}.mp3
```

### Bucket: `thumbnails` (public)

```
{user_id}/
  {project_id}/
    preview.jpg
```

### Storage Policies

User uploads — user can only access own folder:

```sql
create policy "Users upload to own folder" on storage.objects
  for insert with check (
    bucket_id = 'uploads'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users read own uploads" on storage.objects
  for select using (
    bucket_id = 'uploads'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users delete own uploads" on storage.objects
  for delete using (
    bucket_id = 'uploads'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Outputs, music, thumbnails — public read
create policy "Public read outputs" on storage.objects
  for select using (bucket_id = 'outputs');

create policy "Public read music" on storage.objects
  for select using (bucket_id = 'music');

create policy "Public read thumbnails" on storage.objects
  for select using (bucket_id = 'thumbnails');

-- Service role writes to outputs/thumbnails (for render worker)
-- (Service role bypasses RLS automatically)
```

---

## 7. API Endpoints

All endpoints are Next.js App Router Route Handlers under `app/api/`.

All endpoints verify user session via Supabase server client unless noted.

### 7.1 POST `/api/upload/sign`

**Purpose:** Generate signed upload URLs so client can PUT files directly to Supabase Storage.

**Request:**
```typescript
{
  projectId: string;
  files: Array<{
    name: string;       // "IMG_1234.jpg"
    size: number;       // bytes
    type: string;       // MIME type
  }>;
}
```

**Response:**
```typescript
{
  signedUrls: Array<{
    originalName: string;
    path: string;       // "{user_id}/{project_id}/{uuid}.jpg"
    signedUrl: string;  // full URL for PUT request
    token: string;      // upload token
  }>;
}
```

**Implementation notes:**
- Verify user owns projectId
- Generate UUID for each file to avoid collisions
- Use `supabase.storage.from('uploads').createSignedUploadUrl(path)`
- File size limit: 500MB per file (check before signing)
- Total project limit: 5GB (check DB for existing sum + new files)

**Error cases:**
- 401 if not authenticated
- 403 if user doesn't own project
- 413 if file too large
- 507 if storage quota exceeded

### 7.2 POST `/api/projects/[id]/media`

**Purpose:** Save the final ordered list of media after upload completes.

**Request:**
```typescript
{
  items: Array<{
    file_path: string;    // from signed URL response
    file_type: 'image' | 'video';
    duration: number;     // seconds
    order_index: number;  // 0-based
  }>;
}
```

**Response:**
```typescript
{ success: true, count: number }
```

**Implementation:**
- Delete existing project_media for this project (replacement, not merge)
- Insert new rows in a transaction
- Verify all file_paths exist in storage (optional but good)

### 7.3 POST `/api/render`

**Purpose:** Queue a render job and start rendering.

**Request:**
```typescript
{
  projectId: string;
}
```

**Response:**
```typescript
{
  jobId: string;
  status: 'queued';
}
```

**Implementation:**
1. Verify user owns project
2. Verify project has at least 2 media items
3. Verify no active render_job exists (status='queued' or 'processing')
4. Insert render_jobs row with status='queued'
5. Update projects.status = 'rendering', progress = 0
6. Trigger worker (see section 8):
   - **MVP approach:** `void renderVideo(jobId)` — fire and forget. Node keeps running.
   - Do NOT await — return immediately.
7. Return { jobId, status: 'queued' }

**Critical:** The worker must run in the background. If you `await` the render call, the HTTP response will time out. Use `setImmediate` or just call without `await`.

### 7.4 GET `/api/render/[jobId]`

**Purpose:** Poll render status (fallback for Realtime).

**Response:**
```typescript
{
  id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;      // 0-100
  error_message: string | null;
  output_url: string | null;  // joined from projects table when completed
  started_at: string | null;
  completed_at: string | null;
}
```

### 7.5 DELETE `/api/projects/[id]`

**Purpose:** Delete a project and all associated media + output.

**Implementation:**
- Verify ownership
- Delete from storage: `uploads/{userId}/{projectId}/**` and `outputs/{userId}/{projectId}/**`
- Delete DB row (cascades to project_media and render_jobs)

### 7.6 GET `/api/music`

**Purpose:** List available music tracks.

**Query params:**
- `mood?: string` — filter by mood

**Response:**
```typescript
{
  tracks: Array<{
    id: string;
    title: string;
    artist: string;
    duration: number;
    mood: string;
    previewUrl: string; // public storage URL
  }>;
}
```

---

## 8. Video Rendering Engine

This is the heart of the system. Build it in `lib/render/` as a standalone module.

### 8.1 Module Structure

```
lib/render/
├── index.ts            # Main renderVideo(jobId) function — entry point
├── downloader.ts       # Download files from Supabase Storage
├── preprocessor.ts     # Image resizing, format normalization
├── ffmpeg-builder.ts   # Build FFmpeg commands from template configs
├── progress-parser.ts  # Parse FFmpeg stderr for progress percentage
├── uploader.ts         # Upload result to Supabase outputs bucket
├── thumbnail.ts        # Generate project thumbnail
├── cleanup.ts          # Remove temp files
└── templates/
    ├── cinematic.ts
    ├── travel.ts
    ├── wedding.ts
    ├── birthday.ts
    ├── minimal.ts
    └── vibrant.ts
```

### 8.2 Main Entry Point — `lib/render/index.ts`

```typescript
export async function renderVideo(jobId: string): Promise<void> {
  const supabase = createServiceClient(); // uses SERVICE_ROLE_KEY
  const workDir = path.join(os.tmpdir(), `reel-${jobId}`);

  try {
    // 1. Mark as processing
    await supabase.from('render_jobs').update({
      status: 'processing',
      started_at: new Date().toISOString(),
    }).eq('id', jobId);

    // 2. Fetch job context (project + media + music)
    const context = await loadRenderContext(jobId, supabase);

    // 3. Create workspace
    await fs.mkdir(workDir, { recursive: true });

    // 4. Download all media files (5-25% progress)
    const localFiles = await downloadMedia(context, workDir, (p) =>
      updateProgress(supabase, jobId, 5 + p * 0.20)
    );

    // 5. Download music if present
    const musicFile = context.music
      ? await downloadMusic(context.music, workDir)
      : null;

    // 6. Preprocess images — resize, normalize (25-35%)
    const processedFiles = await preprocessMedia(localFiles, workDir, (p) =>
      updateProgress(supabase, jobId, 25 + p * 0.10)
    );

    // 7. Build FFmpeg command from template (35%)
    const template = getTemplate(context.project.template);
    const ffmpegPlan = template.build({
      items: processedFiles,
      musicPath: musicFile,
      output: path.join(workDir, 'output.mp4'),
      resolution: { width: 1920, height: 1080 },
      fps: 30,
    });
    await updateProgress(supabase, jobId, 35);

    // 8. Execute FFmpeg (35-85%)
    await executeFFmpeg(ffmpegPlan, (ffmpegPercent) => {
      const overallProgress = 35 + ffmpegPercent * 0.50;
      updateProgress(supabase, jobId, overallProgress);
    });

    // 9. Generate thumbnail (85-90%)
    const thumbPath = await generateThumbnail(
      path.join(workDir, 'output.mp4'),
      workDir
    );
    await updateProgress(supabase, jobId, 90);

    // 10. Upload video + thumbnail (90-99%)
    const outputUrl = await uploadOutput({
      videoPath: path.join(workDir, 'output.mp4'),
      thumbnailPath: thumbPath,
      userId: context.project.user_id,
      projectId: context.project.id,
      supabase,
    });
    await updateProgress(supabase, jobId, 99);

    // 11. Mark as complete
    await supabase.from('render_jobs').update({
      status: 'completed',
      progress: 100,
      completed_at: new Date().toISOString(),
    }).eq('id', jobId);

    await supabase.from('projects').update({
      status: 'completed',
      progress: 100,
      output_url: outputUrl.video,
      thumbnail_url: outputUrl.thumbnail,
    }).eq('id', context.project.id);

  } catch (error) {
    // Mark as failed
    const message = error instanceof Error ? error.message : 'Unknown error';
    await supabase.from('render_jobs').update({
      status: 'failed',
      error_message: message,
      completed_at: new Date().toISOString(),
    }).eq('id', jobId);

    await supabase.from('projects').update({
      status: 'failed',
    }).eq('id', context.project.id);

    console.error(`[render ${jobId}]`, error);
  } finally {
    // Always clean up temp files
    await cleanup(workDir);
  }
}
```

### 8.3 FFmpeg Command Construction

Each template produces an FFmpeg plan. The plan includes:
- Input files (images with duration, videos as-is)
- Filter graph (transitions between clips)
- Audio handling
- Output encoding params

**Simple example (minimal template, no transitions):**

```bash
ffmpeg \
  -loop 1 -t 3 -i image1.jpg \
  -loop 1 -t 3 -i image2.jpg \
  -loop 1 -t 3 -i image3.jpg \
  -i music.mp3 \
  -filter_complex "[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]" \
  -map "[v]" -map 3:a \
  -c:v libx264 -preset medium -crf 23 \
  -c:a aac -b:a 192k \
  -shortest \
  -pix_fmt yuv420p \
  output.mp4
```

**With xfade transitions:**

```bash
ffmpeg \
  -loop 1 -t 3 -i image1.jpg \
  -loop 1 -t 3 -i image2.jpg \
  -loop 1 -t 3 -i image3.jpg \
  -i music.mp3 \
  -filter_complex "
    [0:v]scale=1920:1080:force_original_aspect_ratio=decrease,
         pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30[v0];
    [1:v]scale=1920:1080:force_original_aspect_ratio=decrease,
         pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30[v1];
    [2:v]scale=1920:1080:force_original_aspect_ratio=decrease,
         pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30[v2];
    [v0][v1]xfade=transition=fade:duration=0.5:offset=2.5[x1];
    [x1][v2]xfade=transition=fade:duration=0.5:offset=5.0[v]
  " \
  -map "[v]" -map 3:a \
  -c:v libx264 -preset medium -crf 23 \
  -c:a aac -b:a 192k \
  -shortest \
  -pix_fmt yuv420p \
  output.mp4
```

### 8.4 Ken Burns Effect (Zoom/Pan for Photos)

For cinematic template, add zoom to each image:

```
[0:v]scale=-2:2160,zoompan=z='min(zoom+0.0015,1.5)':d=90:s=1920x1080[v0]
```

This zooms in slowly over 3 seconds at 30fps.

### 8.5 Progress Parsing

FFmpeg outputs to stderr continuously. Parse these lines:

```
frame=  120 fps= 30 q=28.0 size=    1024kB time=00:00:04.00 bitrate=...
```

Extract `time=HH:MM:SS.ms`, compare to known total duration.

```typescript
function parseProgress(line: string, totalDuration: number): number | null {
  const match = line.match(/time=(\d+):(\d+):(\d+\.\d+)/);
  if (!match) return null;
  const [, h, m, s] = match;
  const currentSeconds =
    parseInt(h) * 3600 + parseInt(m) * 60 + parseFloat(s);
  return Math.min(100, (currentSeconds / totalDuration) * 100);
}
```

Throttle progress updates to once every 2 seconds to avoid DB spam.

---

## 9. Template Specifications

Each template is a TypeScript module in `lib/render/templates/`.

### Template Interface

```typescript
export interface TemplateBuildInput {
  items: Array<{
    localPath: string;
    type: 'image' | 'video';
    duration: number;
    order: number;
  }>;
  musicPath: string | null;
  output: string;
  resolution: { width: number; height: number };
  fps: number;
}

export interface TemplateBuildOutput {
  inputArgs: string[][];        // each sub-array is args for one -i input
  filterGraph: string;          // the -filter_complex string
  outputArgs: string[];         // output encoding args
  totalDuration: number;        // for progress calculation
}

export interface Template {
  id: string;
  name: string;
  build: (input: TemplateBuildInput) => TemplateBuildOutput;
}
```

### 9.1 Cinematic Template

- Default duration: 4 seconds per image
- Transition: fade (0.6s cross-dissolve)
- Effect: Ken Burns slow zoom on images
- Audio: music at 30% volume
- Color: slight warm tint (`eq=gamma_r=1.02:gamma_g=1.0:gamma_b=0.98`)

### 9.2 Travel Diary Template

- Default duration: 3 seconds per image
- Transition: slide (left-to-right push)
- Effect: subtle zoom
- Audio: music at 40% volume

### 9.3 Wedding Template

- Default duration: 4 seconds per image
- Transition: fade (0.8s cross-dissolve, longer)
- Effect: gentle zoom, vignette
- Audio: music at 35% volume

### 9.4 Birthday / Celebration Template

- Default duration: 2.5 seconds per image
- Transition: zoom pop
- Effect: none (keep bright and crisp)
- Audio: music at 50% volume

### 9.5 Minimal Template

- Default duration: 3 seconds per image
- Transition: hard cut, no effect
- Effect: none
- Audio: music at 40% volume or none

### 9.6 Vibrant Template

- Default duration: 2 seconds per image
- Transition: zoom + fade combined
- Effect: slight saturation boost (`eq=saturation=1.2`)
- Audio: music at 50% volume

### FFmpeg xfade Transition Names (for reference)

- `fade` — standard cross-dissolve
- `slideleft`, `slideright`, `slideup`, `slidedown`
- `wipeleft`, `wiperight`, `wipeup`, `wipedown`
- `circlecrop`, `rectcrop`
- `distance`, `fadeblack`, `fadewhite`
- `radial`, `smoothleft`, `smoothright`
- `pixelize`, `dissolve`, `diagbl`, `diagbr`, `diagtl`, `diagtr`
- `zoomin`

---

## 10. Real-time Progress Updates

### Frontend Subscription Pattern

Frontend already has the render button. Update it to subscribe:

```typescript
// components/editor/render-button.tsx — update the handleRender function

async function handleRender() {
  const response = await fetch('/api/render', {
    method: 'POST',
    body: JSON.stringify({ projectId }),
    headers: { 'Content-Type': 'application/json' },
  });
  const { jobId } = await response.json();

  // Subscribe to render_jobs updates
  const supabase = createClient();
  const channel = supabase
    .channel(`render-${jobId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'render_jobs',
        filter: `id=eq.${jobId}`,
      },
      (payload) => {
        const job = payload.new;
        setProgress(job.progress);
        setStatus(job.status);

        if (job.status === 'completed') {
          // Fetch project for output_url
          fetchProjectOutput(projectId).then((url) => setDownloadUrl(url));
          supabase.removeChannel(channel);
        } else if (job.status === 'failed') {
          toast.error(job.error_message || 'Render failed');
          supabase.removeChannel(channel);
        }
      }
    )
    .subscribe();
}
```

### Worker Update Pattern

```typescript
async function updateProgress(
  supabase: SupabaseClient,
  jobId: string,
  progress: number
): Promise<void> {
  const rounded = Math.round(progress);
  await supabase
    .from('render_jobs')
    .update({ progress: rounded })
    .eq('id', jobId);
}
```

**Throttle:** Only call `updateProgress` at most once every 2 seconds using a last-update timestamp check.

---

## 11. File Structure to Create

Relative to the existing frontend project root:

```
├── app/
│   └── api/
│       ├── upload/
│       │   └── sign/
│       │       └── route.ts              # POST — signed upload URLs
│       ├── projects/
│       │   └── [id]/
│       │       ├── route.ts              # DELETE — delete project
│       │       └── media/
│       │           └── route.ts          # POST — save media order
│       ├── render/
│       │   ├── route.ts                  # POST — trigger render
│       │   └── [jobId]/
│       │       └── route.ts              # GET — poll status
│       └── music/
│           └── route.ts                  # GET — list music
│
├── lib/
│   ├── supabase/
│   │   └── service.ts                    # NEW — service role client
│   ├── render/
│   │   ├── index.ts                      # Main renderVideo function
│   │   ├── context.ts                    # Load project+media+music
│   │   ├── downloader.ts                 # Download from Supabase
│   │   ├── preprocessor.ts               # Sharp image resize
│   │   ├── ffmpeg-builder.ts             # FFmpeg command builder
│   │   ├── ffmpeg-executor.ts            # Spawn and monitor FFmpeg
│   │   ├── progress-parser.ts            # Parse FFmpeg stderr
│   │   ├── thumbnail.ts                  # Generate thumbnail
│   │   ├── uploader.ts                   # Upload to Supabase
│   │   ├── cleanup.ts                    # Remove temp files
│   │   └── templates/
│   │       ├── index.ts                  # Template registry
│   │       ├── types.ts                  # Template interfaces
│   │       ├── base.ts                   # Shared filter helpers
│   │       ├── cinematic.ts
│   │       ├── travel.ts
│   │       ├── wedding.ts
│   │       ├── birthday.ts
│   │       ├── minimal.ts
│   │       └── vibrant.ts
│   └── validation/
│       └── schemas.ts                    # Zod schemas for API requests
│
├── scripts/
│   └── seed-music.ts                     # Upload starter music tracks
│
└── .env.example                          # Add new vars
```

---

## 12. Environment Variables

Add to `.env.local`:

```bash
# Existing
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
NEXT_PUBLIC_APP_URL=http://localhost:3000

# NEW — for backend
RENDER_MAX_DURATION_SECONDS=300          # Max video length allowed
RENDER_MAX_FILE_SIZE_MB=500              # Per-file upload limit
RENDER_MAX_PROJECT_SIZE_MB=5000          # Total project limit
RENDER_TEMP_DIR=/tmp/reel                # Where work happens
RENDER_CONCURRENT_JOBS=2                 # How many renders run at once
FFMPEG_PRESET=medium                     # ultrafast|fast|medium|slow
FFMPEG_CRF=23                            # 18-28, lower = better quality
```

---

## 13. Implementation Phases

Build in this order so you have a working system at the end of each phase.

### Phase 1 — Foundation (Day 1)

- [ ] Install new dependencies (fluent-ffmpeg, sharp, etc.)
- [ ] Create `lib/supabase/service.ts` with service role client
- [ ] Set up `lib/render/` folder structure with empty files
- [ ] Add new env vars
- [ ] Add `alter publication` SQL for Realtime

**Exit criteria:** `npm run dev` works. Supabase service client can connect.

### Phase 2 — Upload Flow (Day 1-2)

- [ ] Implement `POST /api/upload/sign` — signed URL generator
- [ ] Implement `POST /api/projects/[id]/media` — save media order
- [ ] Update frontend editor to call these endpoints on "render"
- [ ] Verify files land in Supabase `uploads` bucket correctly

**Exit criteria:** User uploads files, files appear in Supabase Storage under `{userId}/{projectId}/`.

### Phase 3 — Minimal Render (Day 2-3)

- [ ] Implement `lib/render/downloader.ts` — download media to `/tmp`
- [ ] Implement `lib/render/ffmpeg-executor.ts` — run FFmpeg child process
- [ ] Implement minimal template (just concat, no transitions)
- [ ] Implement `lib/render/uploader.ts` — upload output to Supabase
- [ ] Wire up `lib/render/index.ts` main function
- [ ] Implement `POST /api/render` endpoint
- [ ] Test: render a 3-image video end to end

**Exit criteria:** User clicks render, waits, gets a playable MP4 back with no transitions.

### Phase 4 — Transitions & Templates (Day 3-4)

- [ ] Implement `lib/render/ffmpeg-builder.ts` with xfade support
- [ ] Implement all 6 templates (cinematic first, then copy pattern)
- [ ] Implement `lib/render/preprocessor.ts` — resize with Sharp
- [ ] Test each template

**Exit criteria:** All 6 templates produce different, visibly distinct videos.

### Phase 5 — Progress & Polish (Day 4-5)

- [ ] Implement `lib/render/progress-parser.ts`
- [ ] Wire up progress updates throughout `index.ts`
- [ ] Update frontend `render-button.tsx` to subscribe to Realtime
- [ ] Implement `lib/render/thumbnail.ts` — extract first frame
- [ ] Implement `lib/render/cleanup.ts` — always cleanup
- [ ] Implement `GET /api/render/[jobId]` — polling fallback

**Exit criteria:** Progress bar updates smoothly from 0-100%. Thumbnail appears on project card.

### Phase 6 — Music & Finalization (Day 5-6)

- [ ] Implement `GET /api/music` endpoint
- [ ] Seed music library with ~10 free tracks
- [ ] Update frontend `music-picker.tsx` to fetch real data
- [ ] Add music to FFmpeg filter graph in templates
- [ ] Test full flow with music

**Exit criteria:** User can pick music, rendered video has audio track.

### Phase 7 — Hardening (Day 6-7)

- [ ] Implement Zod validation on all endpoints
- [ ] Add all error handling paths from section 16
- [ ] Add `DELETE /api/projects/[id]` with storage cleanup
- [ ] Add retry logic for failed uploads
- [ ] Manual testing of edge cases
- [ ] Add logs throughout render pipeline

**Exit criteria:** System handles errors gracefully, user sees meaningful error messages.

---

## 14. Acceptance Criteria

### Must-Have (MVP)

| # | Criterion |
|---|-----------|
| 1 | User can upload 2-50 files (mix of photos and videos up to 2 min each) |
| 2 | Upload shows per-file progress |
| 3 | User can drag-reorder files and the order is preserved in the final video |
| 4 | Each of the 6 templates produces a visibly different output |
| 5 | Background music is mixed into the final video at appropriate volume |
| 6 | Rendered video plays in Chrome, Safari, and Firefox |
| 7 | Rendered video is 1920×1080 MP4, H.264 + AAC |
| 8 | Progress bar updates in real time (< 3s lag) |
| 9 | User can download the rendered video |
| 10 | Failed renders show clear error messages |
| 11 | Temp files are cleaned up after every render (success or failure) |
| 12 | User can only see/delete their own projects (RLS enforced) |

### Should-Have

| # | Criterion |
|---|-----------|
| 13 | Thumbnail auto-generated and shown on project card |
| 14 | Final video includes a subtle fade-in at start and fade-out at end |
| 15 | Image files are auto-rotated based on EXIF orientation |
| 16 | HEIC files are converted to JPEG before rendering |
| 17 | Videos with mismatched aspect ratios are letterboxed, not stretched |

### Nice-to-Have (Later)

| # | Criterion |
|---|-----------|
| 18 | Render queue handles multiple concurrent jobs from different users |
| 19 | Failed renders retry automatically once |
| 20 | Email notification when long render completes |
| 21 | Watermark option for free users |

---

## 15. Deployment

### MVP: Single Server on Railway

1. Push code to GitHub
2. Connect Railway to repo
3. Railway auto-detects Next.js
4. Add environment variables
5. Railway's base image includes ffmpeg — if not:
   - Create `nixpacks.toml`:
     ```toml
     [phases.setup]
     aptPkgs = ['ffmpeg']
     ```
6. Deploy

**Alternative free hosts:** Fly.io, Render.com (slower cold starts), Oracle Cloud Free Tier.

### Production: Split Frontend + Worker

If MVP outgrows a single server:
1. Deploy Next.js to Vercel (free, fast)
2. Extract `lib/render/` into separate Node worker on Railway
3. Replace in-process render call with HTTP webhook to worker
4. Worker listens for new render jobs via Supabase Realtime subscription

---

## 16. Edge Cases & Error Handling

Every one of these must be handled:

| Case | Handling |
|------|----------|
| User uploads 0 files, clicks render | Return 400 with message "Add at least 2 files" |
| FFmpeg process crashes | Catch non-zero exit, update job status='failed', log stderr |
| Network fails mid-download | Retry 3 times with exponential backoff, then fail |
| Supabase Storage quota exceeded | Return 507, show user an upgrade message |
| User deletes project while rendering | Mark job as cancelled, clean up temp files |
| Corrupt image file | Skip with warning, continue render, note in job message |
| Video in unsupported codec | Convert to H.264 in preprocess step |
| Music track shorter than video | Loop the music (FFmpeg `-stream_loop -1`) |
| Music track longer than video | Cut with `-t` flag matching video duration |
| /tmp runs out of space | Catch ENOSPC, fail job with clear error |
| User has active render, starts another | Return 409 conflict, tell them to wait |
| Render takes > 10 minutes | Hard timeout, kill FFmpeg, mark failed |
| Image is 4K and will OOM | Downscale in preprocess before FFmpeg touches it |
| Video has no audio track (user expects it) | Still works — FFmpeg handles missing audio |
| Mixed portrait + landscape | Letterbox to 1920×1080, do NOT stretch |

### Error Message Pattern

```typescript
class RenderError extends Error {
  constructor(
    public code: 'UPLOAD_FAILED' | 'FFMPEG_FAILED' | 'TIMEOUT' | /* etc */,
    message: string,
    public userMessage: string // shown to user
  ) {
    super(message);
  }
}
```

Save `userMessage` in `render_jobs.error_message`, log full `message` server-side.

---

## 17. Performance Targets

| Metric | Target |
|--------|--------|
| Upload 10 photos (5MB each) | < 30 seconds on 10 Mbps connection |
| Render 10-photo cinematic video | < 60 seconds on 2-vCPU server |
| Render 20-photo + 3-video mix | < 3 minutes |
| Progress update latency (worker → frontend) | < 3 seconds |
| Time from "render" click to first progress update | < 5 seconds |
| Final video file size (1080p, 60s) | < 30 MB |
| Memory peak during render | < 1.5 GB |

### Performance Tactics

- **Preset:** Use `-preset medium` for MVP. `ultrafast` is 3× faster but 2× larger files.
- **CRF:** 23 is the sweet spot. 18 is near-lossless but huge; 28 is visibly degraded.
- **Parallelism:** `-threads 0` lets FFmpeg use all cores.
- **Image pre-resize:** ALWAYS resize images to ≤ 2160p before FFmpeg. A 4K photo will slow FFmpeg to a crawl.
- **Audio:** Use `-c:a aac -b:a 192k` — balanced quality.
- **Two-pass encoding:** Not worth it for short videos. Skip.

---

## 18. Testing Plan

### Unit Tests (recommended, not blocking)

Test `ffmpeg-builder.ts` in isolation:
- Given 3 images, produces correct `-filter_complex` string
- Handles edge case of 1 clip (no transitions needed)
- Handles missing music input correctly

### Integration Tests

Create 3 test projects manually:

1. **Photos only** — 5 JPGs, cinematic template, with music
2. **Videos only** — 3 short MP4s, minimal template, no music
3. **Mixed** — 2 photos + 2 videos, travel template, with music

Verify each produces a valid MP4 that plays end to end.

### Load Test

Trigger 5 renders simultaneously from different user accounts. Verify:
- All complete successfully (even if slowly)
- Server doesn't OOM
- Temp dir doesn't fill up

### Browser Compatibility

Open the rendered video in:
- Chrome
- Safari (the tough one — needs proper `-pix_fmt yuv420p`)
- Firefox
- iOS Safari (verify playback on iPhone)

---

## Appendix A — Starter Music Tracks

Seed the music library with these royalty-free tracks from Pixabay or YouTube Audio Library. Upload to `music/{mood}/{slug}.mp3`:

| Title | Mood | Source |
|-------|------|--------|
| Golden Hour | calm | Pixabay |
| City Lights | upbeat | Pixabay |
| Mountain Echo | cinematic | YouTube Audio Lib |
| Summer Breeze | chill | Pixabay |
| Epic Sunrise | epic | YouTube Audio Lib |
| Late Night Drive | moody | Pixabay |
| Warm Acoustic | calm | Pixabay |
| Celebration Pop | upbeat | YouTube Audio Lib |
| Emotional Piano | wedding | Pixabay |
| Festival | birthday | YouTube Audio Lib |

Then insert rows in `music` table with public URLs from Supabase.

---

## Appendix B — FFmpeg Command Cheat Sheet

### Concat 3 images, no transitions

```
ffmpeg -loop 1 -t 3 -i 1.jpg -loop 1 -t 3 -i 2.jpg -loop 1 -t 3 -i 3.jpg \
  -filter_complex "[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]" \
  -map "[v]" -c:v libx264 -pix_fmt yuv420p -r 30 out.mp4
```

### With xfade transitions

Transition offsets = cumulative duration - transition duration.

```
ffmpeg -loop 1 -t 3 -i 1.jpg -loop 1 -t 3 -i 2.jpg -loop 1 -t 3 -i 3.jpg \
  -filter_complex "\
    [0:v][1:v]xfade=transition=fade:duration=0.5:offset=2.5[x]; \
    [x][2:v]xfade=transition=fade:duration=0.5:offset=5.0[v]" \
  -map "[v]" -c:v libx264 -pix_fmt yuv420p -r 30 out.mp4
```

### Add background music

```
ffmpeg [...video inputs] -i music.mp3 \
  -filter_complex "[...same video graph...];[3:a]volume=0.3[a]" \
  -map "[v]" -map "[a]" -shortest \
  -c:v libx264 -c:a aac -b:a 192k out.mp4
```

### Ken Burns zoom

```
[0:v]scale=3840:-2,zoompan=z='min(zoom+0.0015,1.5)':d=90:s=1920x1080
```

### Generate thumbnail from video

```
ffmpeg -i output.mp4 -ss 00:00:01 -vframes 1 -q:v 2 thumbnail.jpg
```

---

## Appendix C — Node.js FFmpeg Execution Pattern

```typescript
import { spawn } from 'child_process';
import ffmpegPath from '@ffmpeg-installer/ffmpeg';

function executeFFmpeg(
  args: string[],
  onProgress: (percent: number) => void,
  totalDuration: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath.path, args);

    let lastUpdate = 0;

    proc.stderr.on('data', (chunk: Buffer) => {
      const line = chunk.toString();
      const progress = parseProgress(line, totalDuration);

      if (progress !== null) {
        const now = Date.now();
        if (now - lastUpdate > 2000) {
          // Throttle to every 2 seconds
          onProgress(progress);
          lastUpdate = now;
        }
      }
    });

    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg exited with code ${code}`));
    });

    proc.on('error', reject);
  });
}
```

---

## Appendix D — Key Reminders for Claude Code

When implementing this PRD:

1. **Fire-and-forget the render.** In `POST /api/render`, start the render without awaiting it. If you await, the HTTP request times out on most hosts.

2. **Service role client for server-side Storage ops.** The anon/user client can't upload to `outputs` bucket. Use `SUPABASE_SERVICE_ROLE_KEY` in server code only.

3. **Always clean up `/tmp`.** Put cleanup in a `finally` block. Use `fs.rm(dir, { recursive: true, force: true })`.

4. **Validate FFmpeg inputs.** Garbage in = FFmpeg hangs forever. Check file exists and has non-zero size before passing to FFmpeg.

5. **Use `yuv420p` pixel format.** Otherwise Safari won't play the video. Non-negotiable.

6. **Set `-movflags +faststart`.** Moves the MP4 header to the front so videos start playing while downloading.

7. **Throttle progress updates.** Realtime writes cost money and confuse the UI. Max one update every 2 seconds.

8. **Don't trust user data.** Validate every API request with Zod. Check ownership of projectId before doing anything.

9. **Check `os.tmpdir()` space.** If the server has a small tmp disk, you'll fail mysteriously. Log free space at start of render.

10. **When in doubt, log.** Render errors are hard to debug. Log input parameters, FFmpeg command, and full stderr on failure.

---

**End of PRD.**

Deliver this document to Claude Code with the instruction: *"Implement this PRD. Build Phase 1 completely, then stop and show me what you have before proceeding."*
