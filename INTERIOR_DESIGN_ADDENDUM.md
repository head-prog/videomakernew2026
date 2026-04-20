# PRD Addendum — Interior Designer Section

**Document Type:** Addendum to `BACKEND_PRD.md` + `CUSTOM_EDITOR_ADDENDUM.md`
**Scope:** Add Interior Designer templates + categorization to existing Reel system
**Prerequisite:** Main Reel system must be working first
**Adds:** ~1-2 weeks of work

---

## 1. What This Changes

**Nothing gets replaced.** The existing Reel app keeps working exactly as it is. This addendum just adds:

1. A new template **category group** called "Interior Design" alongside existing templates
2. 6 new templates inside that category
3. An optional **"Design Mode"** toggle in the editor that shows extra features when on
4. 2 extra columns on `project_media` for designer-specific data
5. Optional brand settings on user profile (logo, colors)

**Existing users see no difference** unless they switch to Design Mode.

### Where It Lives in the UI

```
/projects/new
  ┌─────────────────────────────────────┐
  │ Choose Template                     │
  │                                     │
  │ [ All ] [ General ] [ Interior  ] ← NEW TAB
  │          Design                     │
  │                                     │
  │ If General:                         │
  │   - Cinematic, Travel, Wedding...   │ ← existing
  │                                     │
  │ If Interior Design:                 │
  │   - Before/After Reveal             │ ← new
  │   - Room Walkthrough                │ ← new
  │   - Design Process                  │ ← new
  │   - Mood to Reality                 │ ← new
  │   - Material Showcase               │ ← new
  │   - Full Project Reel               │ ← new
  └─────────────────────────────────────┘
```

When a user picks an interior design template, the editor page shows additional options. When they pick a general template, it works as before.

---

## 2. Database Changes — Minimal

### 2.1 Add to Existing `project_media` Table

```sql
-- Add optional designer fields to the existing table
alter table public.project_media
  add column if not exists design_category text default null,
  add column if not exists design_label text default null;

-- Check constraint for valid categories (null allowed)
alter table public.project_media
  add constraint valid_design_category check (
    design_category is null or
    design_category in (
      'site_video', 'render_3d', 'floor_plan',
      'before_photo', 'after_photo', 'material',
      'mood_board', 'brand_asset'
    )
  );

-- Index for filtering
create index if not exists project_media_design_category_idx
  on public.project_media(design_category)
  where design_category is not null;
```

**Why null-able:** General templates ignore these fields entirely. Only designer templates read them.

### 2.2 Add to Existing `projects` Table

```sql
-- Extra metadata fields (all optional)
alter table public.projects
  add column if not exists project_metadata jsonb default '{}'::jsonb;

-- Structure of project_metadata for designer projects:
-- {
--   "is_design_project": true,
--   "location": "Austin, TX",
--   "square_footage": 2400,
--   "year_completed": 2025,
--   "client_quote": "...",
--   "client_name": "..."
-- }
```

**Why JSONB:** Avoids adding 5 columns that would be null for 95% of projects. Designer-specific data stays together.

### 2.3 Add to Existing `profiles` Table (Optional Brand Settings)

```sql
alter table public.profiles
  add column if not exists brand_settings jsonb default null;

-- Structure:
-- {
--   "studio_name": "Priya Design Co",
--   "studio_handle": "@priyadesignco",
--   "logo_path": "brand_assets/{user_id}/logo.png",
--   "primary_color": "#2E1F1B",
--   "accent_color": "#D4A574"
-- }
```

### 2.4 New Lightweight Tables (Only if Pairing/Pins Needed)

```sql
-- Before/After pairs - only used by design templates
create table if not exists public.before_after_pairs (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references public.projects(id) on delete cascade not null,
  before_media_id uuid references public.project_media(id) on delete cascade not null,
  after_media_id uuid references public.project_media(id) on delete cascade not null,
  order_index int default 0,
  room_label text,
  created_at timestamptz default now(),
  unique(before_media_id),
  unique(after_media_id)
);

-- Floor plan pins - only used for walkthrough template
create table if not exists public.floor_plan_pins (
  id uuid primary key default uuid_generate_v4(),
  media_id uuid references public.project_media(id) on delete cascade not null,
  label text not null,
  x_percent numeric not null,
  y_percent numeric not null,
  order_index int default 0,
  created_at timestamptz default now()
);

-- RLS policies
alter table public.before_after_pairs enable row level security;
alter table public.floor_plan_pins enable row level security;

create policy "Users manage own pairs" on public.before_after_pairs
  for all using (
    exists (
      select 1 from public.projects
      where projects.id = before_after_pairs.project_id
      and projects.user_id = auth.uid()
    )
  );

create policy "Users manage own pins" on public.floor_plan_pins
  for all using (
    exists (
      select 1 from public.project_media pm
      join public.projects p on p.id = pm.project_id
      where pm.id = floor_plan_pins.media_id
      and p.user_id = auth.uid()
    )
  );
```

### 2.5 Extend Music Table

Existing music table works fine. Just add designer-friendly moods:

```sql
-- Add more moods if not present
insert into public.music (title, artist, file_path, duration_seconds, mood)
values
  ('Quiet Morning', 'Ambient Studio', 'music/quiet-morning.mp3', 180, 'minimal_luxe'),
  ('Afternoon Light', 'Folk Co', 'music/afternoon-light.mp3', 200, 'warm_home'),
  ('Velvet', 'Strings Ltd', 'music/velvet.mp3', 210, 'elegant')
on conflict do nothing;
```

---

## 3. Frontend Changes — Add, Don't Replace

### 3.1 Template Picker — Add Category Tabs

Modify existing template picker (`components/editor/template-selector.tsx`) to add tabs:

```tsx
<Tabs defaultValue="all">
  <TabsList>
    <TabsTrigger value="all">All</TabsTrigger>
    <TabsTrigger value="general">General</TabsTrigger>
    <TabsTrigger value="interior">Interior Design</TabsTrigger>
  </TabsList>

  <TabsContent value="all">
    {/* Show all templates */}
  </TabsContent>

  <TabsContent value="general">
    {/* Existing 6 templates: Cinematic, Travel, Wedding, etc. */}
  </TabsContent>

  <TabsContent value="interior">
    {/* New 6 templates with locked state if requirements not met */}
  </TabsContent>
</Tabs>
```

### 3.2 Interior Templates Registry

Add new file `lib/interior-templates.ts`:

```typescript
export const INTERIOR_TEMPLATES = [
  {
    id: 'before_after_reveal',
    name: 'Before / After Reveal',
    description: 'Split-screen wipe reveals of transformations',
    duration: 15,
    thumbnail: '/templates/before-after.gif',
    requires: {
      minBeforeAfterPairs: 2,
    },
    category: 'interior',
  },
  {
    id: 'room_walkthrough',
    name: 'Room Walkthrough',
    description: 'Floor plan zoom into site video tour',
    duration: 25,
    thumbnail: '/templates/walkthrough.gif',
    requires: {
      floorPlans: 1,
      siteVideos: 1,
    },
    category: 'interior',
  },
  {
    id: 'design_process',
    name: 'Design Process',
    description: 'Concept → 3D render → finished space',
    duration: 35,
    thumbnail: '/templates/process.gif',
    requires: {
      renders: 1,
      afterPhotos: 1,
    },
    category: 'interior',
  },
  {
    id: 'mood_to_reality',
    name: 'Mood to Reality',
    description: 'References transform into built spaces',
    duration: 20,
    thumbnail: '/templates/mood.gif',
    requires: {
      moodBoardImages: 3,
      afterPhotos: 3,
    },
    category: 'interior',
  },
  {
    id: 'material_showcase',
    name: 'Material Showcase',
    description: 'Close-ups with elegant text labels',
    duration: 18,
    thumbnail: '/templates/materials.gif',
    requires: {
      materials: 3,
    },
    category: 'interior',
  },
  {
    id: 'full_project_reel',
    name: 'Full Project Reel',
    description: 'Complete showcase of your project',
    duration: 55,
    thumbnail: '/templates/full-reel.gif',
    requires: {
      siteVideos: 1,
      afterPhotos: 2,
    },
    category: 'interior',
  },
] as const;
```

### 3.3 Editor Page — Conditional Design Features

In the existing editor (`app/(dashboard)/projects/[id]/page.tsx`), check if template is interior:

```tsx
const isDesignTemplate = INTERIOR_TEMPLATES.some(t => t.id === template);

return (
  <>
    {/* Existing editor UI */}
    <UploadZone />
    <MediaGrid />

    {/* Only shown for interior templates */}
    {isDesignTemplate && (
      <DesignModeSection>
        <CategorySelector />           {/* categorize each file */}
        <BeforeAfterPairingPanel />    {/* if template needs pairs */}
        <FloorPlanPins />              {/* if template needs plan */}
        <ProjectMetadataForm />        {/* location, sqft, etc. */}
      </DesignModeSection>
    )}

    <MusicPicker />
    <RenderButton />
  </>
);
```

### 3.4 Category Chip Component

Add category selector to media grid cards (only shown when design template active):

```tsx
// components/editor/design-mode/category-chip.tsx

const CATEGORIES = [
  { id: 'site_video', label: 'Site Video', icon: Video },
  { id: 'render_3d', label: '3D Render', icon: Box },
  { id: 'floor_plan', label: 'Floor Plan', icon: Grid3x3 },
  { id: 'before_photo', label: 'Before', icon: ArrowLeft },
  { id: 'after_photo', label: 'After', icon: ArrowRight },
  { id: 'material', label: 'Material', icon: Layers },
  { id: 'mood_board', label: 'Mood Board', icon: Image },
  { id: 'brand_asset', label: 'Brand', icon: Star },
];

export function CategoryChip({ mediaId, currentCategory }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="px-2 py-1 rounded-full text-xs bg-black/60 text-white">
        {currentCategory || 'Tap to categorize'}
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {CATEGORIES.map(cat => (
          <DropdownMenuItem
            key={cat.id}
            onClick={() => updateCategory(mediaId, cat.id)}
          >
            <cat.icon className="h-4 w-4 mr-2" />
            {cat.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

### 3.5 Before/After Pairing Component

Only shown if template requires pairs. Fallback to auto-arrange if user skips:

```tsx
// components/editor/design-mode/pairing-panel.tsx

export function PairingPanel() {
  const { media, pairs } = useDesignStore();
  const beforePhotos = media.filter(m => m.design_category === 'before_photo');
  const afterPhotos = media.filter(m => m.design_category === 'after_photo');

  return (
    <div className="p-6 border border-border rounded-lg">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display text-xl">Pair Before & After</h3>
        <Button variant="outline" size="sm" onClick={autoPair}>
          Auto-pair by filename
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Before ({beforePhotos.length})</Label>
          <DndContext>
            {beforePhotos.map(photo => (
              <DraggablePhoto key={photo.id} photo={photo} />
            ))}
          </DndContext>
        </div>

        <div>
          <Label>After ({afterPhotos.length})</Label>
          {afterPhotos.map(photo => (
            <DroppablePhoto
              key={photo.id}
              photo={photo}
              pairedWith={findPair(photo.id, pairs)}
            />
          ))}
        </div>
      </div>

      <div className="mt-4 text-sm text-muted-foreground">
        Paired: {pairs.length} / {Math.min(beforePhotos.length, afterPhotos.length)}
      </div>
    </div>
  );
}
```

### 3.6 Floor Plan Pin Editor

Inline editor when a floor plan exists:

```tsx
// components/editor/design-mode/floor-plan-pins.tsx

export function FloorPlanPins() {
  const floorPlan = useDesignStore(s =>
    s.media.find(m => m.design_category === 'floor_plan')
  );
  if (!floorPlan) return null;

  return (
    <div className="p-6 border border-border rounded-lg">
      <h3 className="font-display text-xl mb-4">Tag Rooms on Floor Plan</h3>
      <p className="text-sm text-muted-foreground mb-4">
        Click on your floor plan to add room pins. The video will zoom to each.
      </p>

      <div className="relative">
        <img
          src={floorPlan.previewUrl}
          className="w-full rounded-md"
          onClick={handleClickAddPin}
        />
        {pins.map(pin => (
          <div
            key={pin.id}
            className="absolute w-6 h-6 -ml-3 -mt-3 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold"
            style={{ left: `${pin.x_percent}%`, top: `${pin.y_percent}%` }}
          >
            {pin.order_index + 1}
          </div>
        ))}
      </div>

      <ul className="mt-4 space-y-2">
        {pins.map((pin, i) => (
          <li key={pin.id} className="flex items-center gap-3">
            <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
              {i + 1}
            </span>
            <Input
              value={pin.label}
              onChange={(e) => updatePin(pin.id, { label: e.target.value })}
              placeholder="Kitchen"
              className="flex-1"
            />
            <Button size="sm" variant="ghost" onClick={() => removePin(pin.id)}>
              <X className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

### 3.7 Project Metadata Form

For location, sqft, client quote:

```tsx
// components/editor/design-mode/metadata-form.tsx

export function ProjectMetadataForm() {
  return (
    <div className="p-6 border border-border rounded-lg">
      <h3 className="font-display text-xl mb-4">Project Details</h3>
      <p className="text-sm text-muted-foreground mb-4">
        Optional. Used for text overlays in the video.
      </p>

      <div className="space-y-4">
        <Input name="location" placeholder="Austin, TX" />
        <Input name="square_footage" type="number" placeholder="2400" />
        <Input name="year_completed" type="number" placeholder="2025" />
        <Textarea name="client_quote" placeholder="Client testimonial (optional)" />
        <Input name="client_name" placeholder="Client name" />
      </div>
    </div>
  );
}
```

### 3.8 Brand Settings — Add to Settings Page

Add a new section to existing `/settings` page (don't create new route):

```tsx
// app/(dashboard)/settings/page.tsx — ADD section

<section>
  <h2 className="font-display text-2xl mb-4">Studio Brand</h2>
  <p className="text-sm text-muted-foreground mb-6">
    Used in interior design templates for intro/outro cards.
  </p>

  <form>
    <LogoUploader />
    <Input name="studio_name" placeholder="Volt Interior Design" />
    <Input name="studio_handle" placeholder="@voltdesign" />
    <ColorPicker name="primary_color" label="Primary" />
    <ColorPicker name="accent_color" label="Accent" />
    <Button type="submit">Save Brand</Button>
  </form>
</section>
```

---

## 4. Backend — New API Endpoints

Keep all existing endpoints. Add these new ones:

### 4.1 `PATCH /api/projects/[id]/media/[mediaId]/category`

```typescript
Request: {
  design_category: MediaCategory | null;
  design_label?: string;  // For materials
}
Response: { success: true, media: ProjectMedia }
```

### 4.2 `POST /api/projects/[id]/pairs`

```typescript
Request: {
  before_media_id: string;
  after_media_id: string;
  room_label?: string;
}
Response: { pair: BeforeAfterPair }
```

### 4.3 `DELETE /api/projects/[id]/pairs/[pairId]`

### 4.4 `POST /api/projects/[id]/pairs/auto`

Auto-match by filename fuzzy match. Returns created pairs.

### 4.5 `POST /api/projects/[id]/pins`

```typescript
Request: {
  media_id: string;
  label: string;
  x_percent: number;
  y_percent: number;
  order_index?: number;
}
```

### 4.6 `GET/PATCH /api/brand`

Read and update brand settings in `profiles.brand_settings`.

### 4.7 `POST /api/brand/logo`

Multipart upload for studio logo. Stores in `brand_assets/{user_id}/logo.png`.

---

## 5. FFmpeg — Add New Templates to Existing Engine

Keep existing `lib/render/templates/` folder. Add new templates:

```
lib/render/templates/
├── (existing)
│   ├── cinematic.ts
│   ├── travel.ts
│   ├── wedding.ts
│   └── ...
│
└── interior/                  ← NEW FOLDER
    ├── index.ts               # Registry for interior templates
    ├── shared/
    │   ├── brand-cards.ts     # Generate intro/outro with Sharp
    │   ├── text-overlays.ts   # Project name, location, sqft
    │   └── split-screen.ts    # hstack for before/after
    ├── before-after-reveal.ts
    ├── room-walkthrough.ts
    ├── design-process.ts
    ├── mood-to-reality.ts
    ├── material-showcase.ts
    └── full-project-reel.ts
```

### 5.1 Template Entry Point

Update `lib/render/index.ts` to route by template ID:

```typescript
import { getGeneralTemplate } from './templates';
import { getInteriorTemplate } from './templates/interior';

export async function renderProject(jobId: string) {
  const context = await loadRenderContext(jobId);

  // Check if it's an interior template
  const interiorTemplate = getInteriorTemplate(context.project.template);
  if (interiorTemplate) {
    return renderInteriorTemplate(interiorTemplate, context);
  }

  // Otherwise use existing general template flow
  const generalTemplate = getGeneralTemplate(context.project.template);
  return renderGeneralTemplate(generalTemplate, context);
}
```

### 5.2 Load Design-Specific Context

```typescript
// lib/render/interior/context.ts

export async function loadInteriorContext(
  projectId: string,
  supabase: SupabaseClient
): Promise<InteriorRenderContext> {
  const [project, media, pairs, pins, profile] = await Promise.all([
    supabase.from('projects').select('*').eq('id', projectId).single(),
    supabase.from('project_media').select('*').eq('project_id', projectId).order('order_index'),
    supabase.from('before_after_pairs').select('*').eq('project_id', projectId),
    supabase.from('floor_plan_pins').select('*').in('media_id',
      media.data?.filter(m => m.design_category === 'floor_plan').map(m => m.id) ?? []
    ),
    supabase.from('profiles').select('brand_settings').eq('id', project.data.user_id).single(),
  ]);

  // Group media by category
  const byCategory = groupBy(media.data ?? [], m => m.design_category ?? 'uncategorized');

  return {
    project: project.data,
    media: media.data ?? [],
    mediaByCategory: byCategory,
    pairs: pairs.data ?? [],
    pins: pins.data ?? [],
    brand: profile.data?.brand_settings ?? null,
    metadata: project.data.project_metadata ?? {},
  };
}
```

### 5.3 Template Output Format

All interior templates produce **9:16 (1080×1920)** output. This is different from general templates (which are 16:9). Handled per-template in output args:

```typescript
outputArgs: [
  '-c:v', 'libx264',
  '-preset', 'medium',
  '-crf', '22',
  '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart',
  '-r', '30',
  '-c:a', 'aac',
  '-b:a', '192k',
]
```

### 5.4 Example: Before/After Reveal Template

```typescript
// lib/render/interior/before-after-reveal.ts

export async function buildBeforeAfterReveal(
  ctx: InteriorRenderContext,
  workDir: string
): Promise<TemplatePlan> {
  const pairs = ctx.pairs.slice(0, 3); // Max 3 pairs for 15-20s video

  if (pairs.length < 2) {
    throw new RenderError(
      'NEED_PAIRS',
      'Need at least 2 before/after pairs',
      'Please pair at least 2 before/after photos to use this template.'
    );
  }

  // 1. Generate brand intro/outro cards as PNGs
  const introCard = await generateBrandCard({
    type: 'intro',
    title: 'BEFORE → AFTER',
    subtitle: ctx.project.name,
    brand: ctx.brand,
    output: path.join(workDir, 'intro.png'),
  });

  const outroCard = await generateBrandCard({
    type: 'outro',
    studioName: ctx.brand?.studio_name,
    handle: ctx.brand?.studio_handle,
    logo: ctx.brand?.logo_path,
    output: path.join(workDir, 'outro.png'),
  });

  // 2. Build inputs list
  const inputs: FFmpegInput[] = [
    { path: introCard, type: 'image', duration: 1.5 },
    ...pairs.flatMap(pair => [
      { path: ctx.getLocalPath(pair.before_media_id), type: 'image' as const, duration: 1.5 },
      { path: ctx.getLocalPath(pair.after_media_id), type: 'image' as const, duration: 3.5 },
    ]),
    { path: outroCard, type: 'image', duration: 1.5 },
  ];

  // 3. Build filter graph with vertical wipes
  const filterGraph = buildBeforeAfterFilterGraph(inputs, pairs.length);

  // 4. Audio
  const audioMix = ctx.project.music_id
    ? { path: ctx.musicPath, volume: 0.4 }
    : null;

  return {
    templateId: 'before_after_reveal',
    inputs,
    filterGraph,
    audioMix,
    totalDuration: 1.5 + pairs.length * 5 + 1.5,
    thumbnailTime: 3,
    outputArgs: STANDARD_9_16_OUTPUT,
  };
}
```

### 5.5 Brand Card Generator (Sharp)

```typescript
// lib/render/interior/shared/brand-cards.ts

import sharp from 'sharp';

export async function generateBrandCard(opts: {
  type: 'intro' | 'outro';
  title?: string;
  subtitle?: string;
  studioName?: string;
  handle?: string;
  logoPath?: string;
  brand?: BrandSettings;
  output: string;
}): Promise<string> {
  const primary = opts.brand?.primary_color || '#2E1F1B';
  const accent = opts.brand?.accent_color || '#D4A574';

  const svg = opts.type === 'intro'
    ? buildIntroSvg(opts.title, opts.subtitle, primary, accent)
    : buildOutroSvg(opts.studioName, opts.handle, primary, accent);

  await sharp(Buffer.from(svg)).png().toFile(opts.output);

  // If logo provided, composite it
  if (opts.logoPath) {
    const logoBuffer = await fs.readFile(opts.logoPath);
    await sharp(opts.output)
      .composite([{ input: logoBuffer, gravity: 'center' }])
      .toFile(opts.output + '.final');
    await fs.rename(opts.output + '.final', opts.output);
  }

  return opts.output;
}

function buildIntroSvg(title: string, subtitle: string, primary: string, accent: string): string {
  return `
    <svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
      <rect width="1080" height="1920" fill="${primary}"/>
      <text x="540" y="900" font-family="Fraunces, serif" font-size="90"
            fill="${accent}" text-anchor="middle" font-weight="400">
        ${escapeXml(title)}
      </text>
      <text x="540" y="1000" font-family="Inter, sans-serif" font-size="38"
            fill="${accent}" text-anchor="middle" opacity="0.7">
        ${escapeXml(subtitle ?? '')}
      </text>
    </svg>
  `;
}
```

### 5.6 Split-Screen Filter

```typescript
// lib/render/interior/shared/split-screen.ts

export function buildSplitScreenWithWipe(
  beforeIdx: number,
  afterIdx: number,
  startLabel: string,
  outLabel: string,
  wipeStartTime: number
): string {
  return `
    [${beforeIdx}:v]scale=540:1920:force_original_aspect_ratio=cover,crop=540:1920[bL];
    [${beforeIdx}:v]scale=540:1920:force_original_aspect_ratio=cover,crop=540:1920[bR_tmp];
    [${afterIdx}:v]scale=540:1920:force_original_aspect_ratio=cover,crop=540:1920[aL];
    [${afterIdx}:v]scale=1080:1920:force_original_aspect_ratio=cover,crop=1080:1920[aFull];
    [bL][bR_tmp]hstack=inputs=2[split];
    [split]drawtext=text='BEFORE':x=270-text_w/2:y=h*0.88:fontcolor=white:fontsize=44:box=1:boxcolor=black@0.6:boxborderw=15,
           drawtext=text='AFTER':x=810-text_w/2:y=h*0.88:fontcolor=white:fontsize=44:box=1:boxcolor=black@0.6:boxborderw=15[splitLabeled];
    [splitLabeled][aFull]xfade=transition=wipeup:duration=0.5:offset=${wipeStartTime}[${outLabel}]
  `;
}
```

---

## 6. Zustand Store — Add Design Mode Slice

Extend existing `editor-store.ts`:

```typescript
interface EditorState {
  // ... existing fields

  // NEW — design mode data (only used when interior template selected)
  designCategories: Record<string, string>; // mediaId -> category
  designLabels: Record<string, string>;     // mediaId -> label (for materials)
  pairs: BeforeAfterPair[];
  floorPlanPins: FloorPlanPin[];
  projectMetadata: {
    location?: string;
    square_footage?: number;
    year_completed?: number;
    client_quote?: string;
    client_name?: string;
  };

  // Actions
  setDesignCategory: (mediaId: string, category: string) => Promise<void>;
  setDesignLabel: (mediaId: string, label: string) => Promise<void>;
  addPair: (beforeId: string, afterId: string) => Promise<void>;
  removePair: (pairId: string) => Promise<void>;
  addPin: (mediaId: string, label: string, x: number, y: number) => Promise<void>;
  removePin: (pinId: string) => Promise<void>;
  setProjectMetadata: (metadata: Partial<ProjectMetadata>) => Promise<void>;
}
```

All actions optimistically update local state, then sync to DB. If DB fails, show toast and revert.

---

## 7. Implementation Phases

Build after main Reel system (Phases 1-7 of `BACKEND_PRD.md`) is complete.

### Phase A — Data Model (Day 1)

- [ ] Run SQL migrations (extend project_media, projects, profiles)
- [ ] Create before_after_pairs table + RLS
- [ ] Create floor_plan_pins table + RLS
- [ ] Update `types/index.ts` with new fields
- [ ] Update existing `supabase-schema.sql` to include migrations

### Phase B — Template Picker Tabs (Day 2)

- [ ] Create `lib/interior-templates.ts` with 6 template definitions
- [ ] Add tabs to existing template picker component
- [ ] Add requirement-checking logic (lock templates that can't run)
- [ ] Create 6 animated GIF previews and place in `public/templates/`

### Phase C — Design Mode Section in Editor (Day 3-4)

- [ ] Add conditional DesignModeSection wrapper
- [ ] Build CategoryChip component + dropdown
- [ ] Wire up `PATCH /api/projects/[id]/media/[mediaId]/category` endpoint
- [ ] Bulk-select + bulk-categorize in media grid
- [ ] Optional material label input

### Phase D — Before/After Pairing (Day 5)

- [ ] Build `PairingPanel` component with dnd-kit
- [ ] Implement `POST /api/projects/[id]/pairs` endpoint
- [ ] Implement `POST /api/projects/[id]/pairs/auto` (filename matching)
- [ ] Show only when design template active AND has before/after photos

### Phase E — Floor Plan Pins (Day 6)

- [ ] Build `FloorPlanPins` component with click-to-add
- [ ] Implement `POST /api/projects/[id]/pins` endpoint
- [ ] Show only when design template active AND has floor plan
- [ ] Pin list with reorder + remove

### Phase F — Project Metadata + Brand Settings (Day 7)

- [ ] Build `ProjectMetadataForm` component
- [ ] Add brand section to existing settings page
- [ ] Build `LogoUploader` component
- [ ] Implement `GET/PATCH /api/brand` endpoints
- [ ] Implement `POST /api/brand/logo` endpoint

### Phase G — FFmpeg Interior Templates (Day 8-12)

Build templates one at a time. Start with simplest.

- [ ] Day 8: Create shared modules (brand-cards, text-overlays, split-screen)
- [ ] Day 8: Implement `material-showcase.ts` (simplest — just images + labels)
- [ ] Day 9: Implement `before-after-reveal.ts` (split-screens + wipes)
- [ ] Day 10: Implement `mood-to-reality.ts` (dissolves)
- [ ] Day 11: Implement `room-walkthrough.ts` (floor plan zoom + video)
- [ ] Day 12: Implement `design-process.ts` (mood grid + render-to-photo dissolve)
- [ ] Day 13: Implement `full-project-reel.ts` (combines sections)

### Phase H — Integration & Polish (Day 14)

- [ ] Update main `renderProject` to route by template ID
- [ ] Test each template end-to-end
- [ ] Handle missing optional categories gracefully
- [ ] Add clear error messages when template requirements not met
- [ ] Test with real designer content (ask a designer friend to test)

---

## 8. Acceptance Criteria

### Must Pass for Launch

| # | Criterion |
|---|-----------|
| 1 | Existing general templates continue to work unchanged |
| 2 | User can switch between General and Interior Design tabs |
| 3 | Locked interior templates show clear requirement messages |
| 4 | User can categorize media into 8 design categories |
| 5 | Bulk categorize works (select multiple, assign one category) |
| 6 | Before/after pairing UI works with drag-and-drop |
| 7 | Auto-pair by filename correctly matches "kitchen-before.jpg" to "kitchen-after.jpg" |
| 8 | Floor plan pins can be added by clicking on the plan |
| 9 | All 6 interior templates produce visually distinct 9:16 videos |
| 10 | Brand logo appears in intro/outro cards when uploaded |
| 11 | Brand colors are respected in text overlays |
| 12 | Project metadata (location, sqft) appears as text overlay when provided |
| 13 | Material labels render correctly in Material Showcase template |
| 14 | Videos are 1080×1920, H.264, AAC, playable in all browsers |
| 15 | Before/after reveal shows split-screen wipe transition correctly |

---

## 9. Key Decisions

### Why Keep General Templates?

- Users might want both kinds of projects
- Broader product appeal = more paying users
- General templates already built — no reason to throw away

### Why Design Fields on Same Tables?

- Avoids duplicating data model
- Existing code keeps working without knowing design fields exist
- Migration is additive, zero-risk

### Why Tabs Instead of Separate App?

- Single codebase to maintain
- Users who want both don't need separate accounts
- Easier to add more template categories later (Event videos, Real Estate, etc.)

### Why 9:16 for Interior Templates?

- Interior designers post on Instagram Reels + TikTok
- General templates (Cinematic, Travel) can stay 16:9 for YouTube/etc.
- Each template declares its own output dimensions

---

## 10. Reminders for Claude Code

1. **Do not modify existing general templates.** They work. Leave them alone.

2. **Add, don't refactor.** New components go in new folders. Only modify existing components when absolutely necessary (like the template picker).

3. **Interior templates are opt-in.** Default users see everything including the "Interior Design" tab, but nothing forces them to use it.

4. **Null-safe everywhere.** All design fields are nullable. Never assume `design_category` or `brand_settings` exist. Always check.

5. **Separate render paths.** In `lib/render/index.ts`, check template ID first. Interior templates take a different path than general templates. Do not try to unify them.

6. **Brand cards are PNGs, not FFmpeg drawtext.** Sharp generates them before FFmpeg runs. This gives you full control over layout and avoids drawtext escaping hell.

7. **Interior templates are 1080×1920, general templates stay as-is.** Each template declares its output resolution. Main render function respects it.

8. **Fonts on server.** Both Fraunces (display) and Inter (body) TTF files must be on disk at absolute paths for Sharp/FFmpeg to use.

9. **Logo must be PNG with transparent background.** Validate on upload. Reject JPGs for logo.

10. **Test the happy path first.** Get Material Showcase working end-to-end before tackling Before/After Reveal (which has the complex split-screen logic).

11. **Design mode is conditional rendering, not a new app.** Every design-specific component must check if it's applicable (via template selection) before rendering.

12. **Existing users should not be affected.** Load their projects, see no design fields, everything looks the same.

---

**End of Addendum.**

### Handoff Instruction

Give Claude Code all three documents:
1. `BACKEND_PRD.md` — original backend spec
2. `CUSTOM_EDITOR_ADDENDUM.md` — per-clip customization (optional)
3. `INTERIOR_DESIGN_ADDENDUM.md` — this document

Instruction:

> "Implement BACKEND_PRD.md Phases 1-7 first. Once the main Reel system works end-to-end with general templates, implement this Interior Design addendum as phases A-H. Do not modify existing general templates. Add new functionality in new files wherever possible."

### Timeline

- Main Reel system: ~5-7 days
- Interior Design addendum: ~12-14 days
- **Total: ~3-4 weeks for the full product**

This gives you a generic video maker + interior designer tool in one codebase. Best of both worlds.
