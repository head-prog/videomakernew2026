# PRD Addendum — Per-Clip Custom Editor

**Document Type:** Addendum to `BACKEND_PRD.md`
**Scope:** Per-clip customization (Path B — Medium)
**Adds:** ~3-4 weeks to MVP timeline
**Prerequisite:** Phases 1-7 of main PRD must be complete first

---

## 1. What This Adds

In the main PRD, users pick a **preset template** (Cinematic, Travel, etc.) and the system applies the same settings to every clip. This addendum adds a **custom mode** where each clip can have its own settings.

### User Flow — Before (Preset Mode, Already Built)

```
Upload clips → Pick preset template → Render
All clips get same duration, same transition, same effect.
```

### User Flow — After (Custom Mode)

```
Upload clips → [Preset OR Custom] → If Custom:
  Click a clip in storyboard → Side panel opens →
  Adjust duration, transition, effect, text →
  Changes save as you edit →
  Optional: "Save as my template" for reuse →
  Render
```

### What Each Clip Can Customize

| Setting | Options | Default |
|---------|---------|---------|
| Duration | 0.5s – 10s slider | 3s (image), clip length (video) |
| Transition (out) | 20 FFmpeg xfade options | fade |
| Transition duration | 0.2s – 2s | 0.5s |
| Effect | zoom-in, zoom-out, pan-left, pan-right, none | none |
| Filter | warm, cool, vintage, b&w, vivid, none | none |
| Text overlay | text, position, size, color, fade-in/out | none |

### Scope Boundaries — What This Does NOT Include

To keep this shippable in 3-4 weeks, we explicitly exclude:

- Timeline UI with playhead / scrubbing
- Keyframe animation
- Frame-accurate live preview (we use "GIF preview" instead)
- Audio mixing / multiple audio tracks
- Video trimming / splitting
- Undo/redo history
- Multi-track layers

These remain on the roadmap for a future v2.

---

## 2. Database Changes

### 2.1 Extend `project_media` Table

```sql
-- Add per-clip settings to existing project_media table
alter table public.project_media
  add column if not exists transition_out text default 'fade',
  add column if not exists transition_duration numeric default 0.5,
  add column if not exists effect text default 'none',
  add column if not exists filter text default 'none',
  add column if not exists text_overlay jsonb default null;

-- Check constraints to prevent invalid values
alter table public.project_media
  add constraint valid_effect check (
    effect in ('none', 'zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'ken-burns')
  );

alter table public.project_media
  add constraint valid_filter check (
    filter in ('none', 'warm', 'cool', 'vintage', 'bw', 'vivid', 'fade')
  );
```

### 2.2 `text_overlay` JSONB Structure

Store as JSONB because structure is variable:

```typescript
type TextOverlay = null | {
  text: string;                    // "Summer 2025"
  position: 'top' | 'center' | 'bottom' | 'top-left' | 'bottom-right';
  size: 'small' | 'medium' | 'large' | 'huge';  // maps to pixel sizes
  color: string;                   // hex, e.g. "#FFFFFF"
  fontFamily: 'display' | 'sans' | 'mono';
  fadeIn: number;                  // seconds, 0 = no fade
  fadeOut: number;                 // seconds
  bgColor?: string;                // optional background box
  bgOpacity?: number;              // 0-1
};
```

Example stored value:

```json
{
  "text": "Summer in Lisbon",
  "position": "bottom",
  "size": "large",
  "color": "#FFFFFF",
  "fontFamily": "display",
  "fadeIn": 0.5,
  "fadeOut": 0.5,
  "bgColor": "#000000",
  "bgOpacity": 0.4
}
```

### 2.3 New Table — `user_templates`

```sql
create table if not exists public.user_templates (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  description text,
  config jsonb not null,          -- full template definition
  thumbnail_url text,
  use_count int default 0,         -- increments when applied to a project
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create index user_templates_user_id_idx on public.user_templates(user_id);

alter table public.user_templates enable row level security;

create policy "Users manage own templates" on public.user_templates
  for all using (auth.uid() = user_id);
```

### 2.4 `user_templates.config` JSONB Structure

```typescript
type TemplateConfig = {
  version: 1;
  name: string;
  baseSettings: {
    defaultDuration: number;
    defaultTransition: string;
    defaultTransitionDuration: number;
    defaultEffect: string;
    defaultFilter: string;
  };
  clipSettings: Array<{
    position: 'first' | 'middle' | 'last' | number;  // which clip(s) this applies to
    duration?: number;
    transitionOut?: string;
    transitionDuration?: number;
    effect?: string;
    filter?: string;
    textOverlay?: TextOverlay;
  }>;
  musicMood?: string;              // preferred music mood
  outputPreset: {
    resolution: '1920x1080' | '1080x1920' | '1080x1080';
    fps: 24 | 30 | 60;
  };
};
```

**How it works:** When a user applies a saved template to a new project, the system:
1. Sets default transition/effect/filter on all clips from `baseSettings`
2. Overrides specific clips based on `clipSettings` rules (first, middle, last, or index-specific)
3. User can still customize further after applying

---

## 3. Backend API Additions

### 3.1 Update — `PATCH /api/projects/[id]/media/[mediaId]`

**Purpose:** Update a single clip's settings.

**Request:**
```typescript
{
  duration?: number;
  transition_out?: string;
  transition_duration?: number;
  effect?: string;
  filter?: string;
  text_overlay?: TextOverlay | null;
}
```

**Response:**
```typescript
{ success: true, media: ProjectMedia }
```

**Implementation:**
- Verify user owns project (via project_media → projects → user_id)
- Validate values against allowed enum values
- Update only provided fields (partial update)
- Return updated row

**Rate limit:** 60 updates per minute per user (prevents slider abuse spamming DB).

### 3.2 New — `GET /api/user-templates`

**Purpose:** List user's saved templates.

**Response:**
```typescript
{
  templates: Array<{
    id: string;
    name: string;
    description: string;
    thumbnail_url: string;
    use_count: number;
    created_at: string;
  }>;
}
```

### 3.3 New — `POST /api/user-templates`

**Purpose:** Save current project's settings as a reusable template.

**Request:**
```typescript
{
  projectId: string;   // source project
  name: string;
  description?: string;
}
```

**Implementation:**
1. Fetch project + all media + settings
2. Infer `baseSettings` from most common values across clips
3. Capture per-clip differences in `clipSettings`
4. Generate thumbnail (reuse project's thumbnail or render a quick preview)
5. Insert `user_templates` row

**Response:**
```typescript
{ template: UserTemplate }
```

### 3.4 New — `POST /api/projects/[id]/apply-template`

**Purpose:** Apply a saved template to a project.

**Request:**
```typescript
{
  templateId: string;
}
```

**Implementation:**
1. Fetch template config
2. Update all project_media rows:
   - Apply `baseSettings` as defaults
   - Apply position-specific overrides (first, last, middle)
   - Apply index-specific overrides
3. Update `projects.template` to indicate custom template applied
4. Increment `use_count` on template

**Response:**
```typescript
{ success: true, updated: number }
```

### 3.5 New — `POST /api/render/preview`

**Purpose:** Generate a low-quality GIF preview of current project settings.

**Request:**
```typescript
{
  projectId: string;
}
```

**Response (initial):**
```typescript
{ previewJobId: string }
```

**Implementation:**
- Runs an abbreviated render: 320×180, 10fps, no music, first 10 seconds only
- Outputs animated GIF or short MP4 (5-10MB max)
- Much faster than full render (~5-10 seconds for most projects)
- Updates render_jobs with type='preview' to distinguish from final renders

**Preview vs final trade-off:**
- Preview: ~10s generation, matches general look
- Final: full render time, exact final output
- NOT frame-accurate — clearly labeled as "approximate preview"

### 3.6 New — `DELETE /api/user-templates/[id]`

**Purpose:** Delete a saved template.

---

## 4. Video Rendering Engine Changes

### 4.1 Template System Refactor

The existing preset templates in `lib/render/templates/` are now just **hardcoded defaults** that populate `project_media` settings. The actual rendering engine always reads per-clip settings from the database.

```typescript
// OLD (main PRD):
// Template.build() returns FFmpeg plan for entire project

// NEW:
// Per-clip settings drive the FFmpeg plan
// Preset templates become "starter configs" that set project_media defaults
```

### 4.2 New Module Structure

```
lib/render/
├── index.ts
├── context.ts               # UPDATED — loads per-clip settings
├── ffmpeg-builder/
│   ├── index.ts             # UPDATED — main builder
│   ├── clip-builder.ts      # NEW — builds filter chain for one clip
│   ├── transition-builder.ts # NEW — builds xfade between two clips
│   ├── effect-builder.ts    # NEW — zoom, pan, ken burns
│   ├── filter-builder.ts    # NEW — warm, cool, vintage, b&w
│   ├── text-builder.ts      # NEW — drawtext overlays
│   └── music-builder.ts     # UPDATED — audio mixing
├── presets/                 # RENAMED from templates/
│   ├── cinematic.ts
│   ├── travel.ts
│   └── ...
└── user-templates/
    ├── apply.ts             # NEW — apply template to project
    └── extract.ts           # NEW — extract template from project
```

### 4.3 Clip Builder — Per-Clip Filter Chain

Each clip gets its own filter chain in the FFmpeg graph. Built from database settings:

```typescript
// lib/render/ffmpeg-builder/clip-builder.ts

export function buildClipFilters(
  clip: ProjectMedia,
  inputIndex: number,
  resolution: { w: number; h: number }
): string {
  const parts: string[] = [`[${inputIndex}:v]`];

  // 1. Scale + pad to target resolution
  parts.push(
    `scale=${resolution.w}:${resolution.h}:force_original_aspect_ratio=decrease`,
    `pad=${resolution.w}:${resolution.h}:(ow-iw)/2:(oh-ih)/2`,
    `setsar=1`,
    `fps=30`
  );

  // 2. Apply effect (zoom, pan, ken-burns)
  const effectFilter = buildEffectFilter(clip.effect, clip.duration, resolution);
  if (effectFilter) parts.push(effectFilter);

  // 3. Apply color filter (warm, cool, vintage, bw)
  const colorFilter = buildColorFilter(clip.filter);
  if (colorFilter) parts.push(colorFilter);

  // 4. Apply text overlay if present
  if (clip.text_overlay) {
    const textFilter = buildTextFilter(clip.text_overlay, clip.duration);
    parts.push(textFilter);
  }

  parts.push(`[v${inputIndex}]`);

  return parts.join(',');
}
```

### 4.4 Effect Builder — Implementation

```typescript
// lib/render/ffmpeg-builder/effect-builder.ts

export function buildEffectFilter(
  effect: string,
  duration: number,
  res: { w: number; h: number }
): string | null {
  const frames = Math.round(duration * 30); // assuming 30fps

  switch (effect) {
    case 'zoom-in':
      return `zoompan=z='min(zoom+0.0015,1.3)':d=${frames}:s=${res.w}x${res.h}:fps=30`;

    case 'zoom-out':
      return `zoompan=z='if(lte(zoom,1.0),1.3,max(1.001,zoom-0.0015))':d=${frames}:s=${res.w}x${res.h}:fps=30`;

    case 'pan-left':
      return `zoompan=z=1.2:x='iw-(iw/zoom)-((iw-(iw/zoom))*(on/${frames}))':y='ih/2-(ih/zoom/2)':d=${frames}:s=${res.w}x${res.h}:fps=30`;

    case 'pan-right':
      return `zoompan=z=1.2:x='((iw-(iw/zoom))*(on/${frames}))':y='ih/2-(ih/zoom/2)':d=${frames}:s=${res.w}x${res.h}:fps=30`;

    case 'ken-burns':
      // Slow zoom with slight drift
      return `zoompan=z='min(zoom+0.0008,1.2)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)+((ih/zoom/2)*0.1*sin(on/30))':d=${frames}:s=${res.w}x${res.h}:fps=30`;

    case 'none':
    default:
      return null;
  }
}
```

### 4.5 Filter Builder — Color Grading

```typescript
// lib/render/ffmpeg-builder/filter-builder.ts

export function buildColorFilter(filter: string): string | null {
  switch (filter) {
    case 'warm':
      return `eq=gamma_r=1.05:gamma_g=1.0:gamma_b=0.92:saturation=1.1`;

    case 'cool':
      return `eq=gamma_r=0.92:gamma_g=0.98:gamma_b=1.08:saturation=1.05`;

    case 'vintage':
      return `curves=vintage,vignette=angle=PI/5`;

    case 'bw':
      return `hue=s=0`;

    case 'vivid':
      return `eq=saturation=1.4:contrast=1.1`;

    case 'fade':
      return `eq=brightness=0.05:saturation=0.85:contrast=0.9`;

    case 'none':
    default:
      return null;
  }
}
```

### 4.6 Text Builder — Overlay Rendering

```typescript
// lib/render/ffmpeg-builder/text-builder.ts

export function buildTextFilter(
  overlay: TextOverlay,
  clipDuration: number
): string {
  // Map size to font size in pixels
  const sizePx = {
    small: 36,
    medium: 56,
    large: 84,
    huge: 128,
  }[overlay.size];

  // Map position to x:y coordinates
  const position = buildTextPosition(overlay.position);

  // Map font family to path on server
  const fontFile = {
    display: '/app/fonts/InstrumentSerif.ttf',
    sans: '/app/fonts/Geist.ttf',
    mono: '/app/fonts/GeistMono.ttf',
  }[overlay.fontFamily];

  // Escape text for FFmpeg (colons, single quotes, etc.)
  const escapedText = overlay.text
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/:/g, '\\:');

  // Fade in/out alpha expression
  const fadeExpr = buildFadeExpression(
    overlay.fadeIn,
    overlay.fadeOut,
    clipDuration
  );

  const parts = [
    `drawtext=fontfile='${fontFile}'`,
    `text='${escapedText}'`,
    `fontsize=${sizePx}`,
    `fontcolor=${overlay.color}@${fadeExpr}`,
    position,
  ];

  // Optional background box
  if (overlay.bgColor) {
    parts.push(
      `box=1`,
      `boxcolor=${overlay.bgColor}@${overlay.bgOpacity || 0.5}`,
      `boxborderw=20`
    );
  }

  return parts.join(':');
}

function buildTextPosition(pos: string): string {
  switch (pos) {
    case 'top': return `x=(w-text_w)/2:y=h*0.1`;
    case 'center': return `x=(w-text_w)/2:y=(h-text_h)/2`;
    case 'bottom': return `x=(w-text_w)/2:y=h*0.85-text_h`;
    case 'top-left': return `x=w*0.05:y=h*0.1`;
    case 'bottom-right': return `x=w*0.95-text_w:y=h*0.85-text_h`;
    default: return `x=(w-text_w)/2:y=(h-text_h)/2`;
  }
}

function buildFadeExpression(
  fadeIn: number,
  fadeOut: number,
  duration: number
): string {
  if (fadeIn === 0 && fadeOut === 0) return '1.0';

  const fadeOutStart = duration - fadeOut;

  // Alpha expression: fade in from 0→1, then fade out 1→0
  return `if(lt(t,${fadeIn}),t/${fadeIn},if(gt(t,${fadeOutStart}),1-(t-${fadeOutStart})/${fadeOut},1))`;
}
```

### 4.7 Transition Builder — Per-Clip xfade

Each transition is defined per clip (between clip N and clip N+1). The builder chains them:

```typescript
// lib/render/ffmpeg-builder/transition-builder.ts

export function buildTransitionChain(clips: ProjectMedia[]): string {
  if (clips.length === 0) return '';
  if (clips.length === 1) return `[v0][v]`;

  const chain: string[] = [];
  let cumulativeDuration = clips[0].duration - clips[0].transition_duration;
  let lastLabel = 'v0';

  for (let i = 1; i < clips.length; i++) {
    const prevClip = clips[i - 1];
    const transition = prevClip.transition_out;
    const tDuration = prevClip.transition_duration;
    const offset = cumulativeDuration;

    const outLabel = i === clips.length - 1 ? 'v' : `x${i}`;

    chain.push(
      `[${lastLabel}][v${i}]xfade=transition=${transition}:duration=${tDuration}:offset=${offset}[${outLabel}]`
    );

    lastLabel = outLabel;
    cumulativeDuration += clips[i].duration - tDuration;
  }

  return chain.join(';');
}
```

### 4.8 Supported Transitions (xfade Names)

Expose these 20 transitions to the user:

| Category | Transitions |
|----------|-------------|
| **Basic** | `fade`, `fadeblack`, `fadewhite`, `dissolve` |
| **Slide** | `slideleft`, `slideright`, `slideup`, `slidedown` |
| **Wipe** | `wipeleft`, `wiperight`, `wipeup`, `wipedown` |
| **Creative** | `circlecrop`, `rectcrop`, `radial`, `pixelize` |
| **Smooth** | `smoothleft`, `smoothright`, `smoothup`, `smoothdown` |

Exclude the weirder ones (`hblur`, `distance`, diagonals) from v1 UI — keep them in the code as an "advanced" toggle later.

---

## 5. Frontend Changes

### 5.1 New Components

```
components/editor/
├── mode-switcher.tsx         # NEW — Preset vs Custom tabs
├── preset-picker.tsx         # EXISTING — just moves under tab
├── custom-builder/
│   ├── clip-settings-panel.tsx   # NEW — right panel when clip selected
│   ├── duration-slider.tsx       # NEW
│   ├── transition-picker.tsx     # NEW — grid of 20 transitions
│   ├── effect-picker.tsx         # NEW — zoom/pan options
│   ├── filter-picker.tsx         # NEW — color grade options
│   ├── text-overlay-editor.tsx   # NEW — text + position + style
│   └── save-as-template.tsx      # NEW — save button + dialog
├── user-templates/
│   ├── template-library.tsx      # NEW — gallery of user's templates
│   └── template-card.tsx         # NEW
└── preview/
    ├── preview-button.tsx        # NEW — "Generate preview" button
    └── preview-player.tsx        # NEW — shows generated GIF/video
```

### 5.2 Editor Page — Updated Layout

The editor page gets a mode switcher at the top of the right sidebar:

```
┌─────────────────────┬───────────────────────┐
│                     │  [Preset] [Custom]    │
│   Storyboard        │                       │
│   (media grid)      │  If Preset:           │
│                     │    - Template list    │
│   Click a clip      │                       │
│   to select it      │  If Custom:           │
│                     │    - Clip settings    │
│   Selected clip     │      (if selected)    │
│   has amber border  │    - Save template    │
│                     │                       │
│                     │  Music picker         │
│                     │  Render button        │
└─────────────────────┴───────────────────────┘
```

### 5.3 Zustand Store Updates

```typescript
// lib/editor-store.ts — additions

interface EditorState {
  // ... existing fields

  // NEW
  mode: 'preset' | 'custom';
  selectedClipId: string | null;

  setMode: (mode: 'preset' | 'custom') => void;
  selectClip: (id: string | null) => void;
  updateClipSettings: (
    id: string,
    settings: Partial<MediaItem>
  ) => Promise<void>;  // also syncs to DB via PATCH
}
```

### 5.4 Clip Settings Panel UX

```
When no clip selected:
  "Select a clip to customize it"

When clip selected:
  ┌──────────────────────────────┐
  │ CLIP №03                [X]  │
  │                              │
  │ [Preview thumbnail]          │
  │                              │
  │ DURATION                     │
  │ ─●─────────────  3.0s        │
  │                              │
  │ TRANSITION (to next clip)    │
  │ [fade ▼]  Duration: ─●── 0.5s│
  │                              │
  │ EFFECT                       │
  │ (•) None  ( ) Zoom in        │
  │ ( ) Pan left  ( ) Ken Burns  │
  │                              │
  │ FILTER                       │
  │ [None] [Warm] [Cool] [B&W]   │
  │                              │
  │ TEXT OVERLAY                 │
  │ [+ Add text]                 │
  └──────────────────────────────┘
```

### 5.5 Preview System (Client-Side)

The "Live Preview" feature from the original spec is replaced with "GIF Preview":

**Flow:**
1. User clicks "Preview" button (in render section)
2. Frontend calls `POST /api/render/preview`
3. Backend runs quick 320×180 @ 10fps render of first 10 seconds
4. Frontend subscribes via Realtime for preview completion
5. When done, shows inline video player with the preview
6. Clearly labeled "Approximate preview — final will be higher quality"
7. User can regenerate after any setting change

**Why this approach beats true live preview:**
- Works with same FFmpeg pipeline as final render (matches output)
- No WebAssembly bundle bloat
- No client-side rendering bugs on low-end devices
- Backend cost is low (quick render = cheap)

---

## 6. Implementation Phases (Additions)

Add these phases after Phase 7 of the main PRD:

### Phase 8 — Per-Clip Data Model (Day 1-2 of custom work)

- [ ] Run SQL migration to extend `project_media`
- [ ] Update `types/index.ts` with new MediaItem fields
- [ ] Update Zustand store with new fields + selectClip/updateClipSettings
- [ ] Implement `PATCH /api/projects/[id]/media/[mediaId]`
- [ ] Test: update a clip's duration via API, verify DB updates

### Phase 9 — FFmpeg Builder Refactor (Day 2-4)

- [ ] Refactor `lib/render/` into modular builder structure
- [ ] Implement `clip-builder.ts`, `effect-builder.ts`, `filter-builder.ts`
- [ ] Implement `transition-builder.ts` with per-clip transitions
- [ ] Implement `text-builder.ts` with drawtext overlay support
- [ ] Upload fonts to server (InstrumentSerif, Geist, GeistMono TTF files)
- [ ] Test: render project with mixed per-clip settings, verify output

### Phase 10 — Custom Builder UI (Day 4-7)

- [ ] Build mode switcher (Preset / Custom tabs)
- [ ] Build ClipSettingsPanel shell
- [ ] Build DurationSlider with live preview of duration number
- [ ] Build TransitionPicker (visual grid of 20 options)
- [ ] Build EffectPicker + FilterPicker
- [ ] Wire up all pickers to Zustand + PATCH API (debounced)
- [ ] Click-to-select on media grid cards
- [ ] Visual indication of selected clip (amber border)

### Phase 11 — Text Overlay Editor (Day 7-9)

- [ ] Build TextOverlayEditor component
- [ ] Text input with character limit (80 chars)
- [ ] Position picker (5 presets — top/center/bottom/top-left/bottom-right)
- [ ] Size picker (small/medium/large/huge)
- [ ] Color picker (6 presets + custom hex)
- [ ] Background toggle with opacity slider
- [ ] Fade in/out sliders
- [ ] Live preview in the editor (HTML/CSS approximation)
- [ ] Test: render with text overlay, verify font and position match

### Phase 12 — User Templates (Day 9-11)

- [ ] SQL migration for `user_templates` table
- [ ] Implement `POST /api/user-templates` (extract from project)
- [ ] Implement `GET /api/user-templates`
- [ ] Implement `POST /api/projects/[id]/apply-template`
- [ ] Implement `DELETE /api/user-templates/[id]`
- [ ] Build SaveAsTemplate dialog
- [ ] Build TemplateLibrary page at `/templates`
- [ ] Build TemplateCard with apply/delete actions
- [ ] Add "My Templates" to sidebar nav

### Phase 13 — Preview System (Day 11-13)

- [ ] Implement `POST /api/render/preview` endpoint
- [ ] Add `type` column to `render_jobs` (preview vs final)
- [ ] Build PreviewButton component
- [ ] Build PreviewPlayer with loading state
- [ ] Preview invalidation on settings change (button shows "stale")
- [ ] Test: change settings → preview updates within 10s

### Phase 14 — Polish & Testing (Day 13-14)

- [ ] Debounce all settings updates (300ms) to reduce DB writes
- [ ] Add keyboard shortcuts (arrow keys to navigate clips)
- [ ] Add copy settings / paste settings between clips
- [ ] Mobile fallback: custom mode shows "Use desktop for full editing"
- [ ] End-to-end test: build custom video, save as template, apply to new project

---

## 7. New Acceptance Criteria

| # | Criterion |
|---|-----------|
| A1 | User can switch between Preset and Custom modes |
| A2 | Clicking a clip in storyboard opens the settings panel |
| A3 | Changing duration slider updates the clip's duration in DB within 1s |
| A4 | User can pick from 20 transition types, each renders correctly |
| A5 | All 5 effects (zoom-in, zoom-out, pan-left, pan-right, ken-burns) produce visible motion |
| A6 | All 6 filters (warm, cool, vintage, bw, vivid, fade) produce distinct color grades |
| A7 | Text overlay appears in rendered video at correct position with correct font |
| A8 | Text fade in/out timing is accurate (±0.1s) |
| A9 | User can save current project as a template |
| A10 | User can apply a saved template to a new project; settings populate correctly |
| A11 | User can delete templates they own |
| A12 | Preview generation completes within 15 seconds for 10-clip projects |
| A13 | Preview output visually matches final render (same colors, similar quality) |
| A14 | Settings panel is hidden on mobile with helpful message |
| A15 | Rendering a project with mixed custom settings produces a correct video |

---

## 8. Edge Cases Specific to Custom Editor

| Case | Handling |
|------|----------|
| User sets duration longer than video clip length | Cap at actual clip duration, show warning |
| User sets duration shorter than transition duration | Auto-adjust transition to `duration * 0.9` |
| User applies template to project with fewer clips than template expects | Apply baseSettings only, skip positional overrides |
| User applies template with more clips than source | Repeat last clip's settings for extras |
| Text overlay with emoji characters | FFmpeg needs `libass` — document as limitation, strip emojis |
| Text overlay too long for clip width | Auto-scale font or truncate with ellipsis |
| User deletes template while it's selected for a project | Mark project as "template removed", keep settings |
| Preview requested while full render is running | Queue preview after render, or reject with 409 |
| User rapidly changes slider (100 updates/second) | Debounce client-side to 300ms, server-side rate limit |

---

## 9. Performance Considerations

### DB Write Volume

With per-clip settings, every slider drag can trigger an update. Mitigations:

- **Client-side debounce:** 300ms after last change
- **Batch API:** Consider `PATCH /api/projects/[id]/media` (plural) that accepts an array of changes
- **Optimistic UI:** Update Zustand immediately, persist to DB in background
- **Rate limit:** 60 writes/min/user at API layer

### FFmpeg Complexity

Per-clip settings mean FFmpeg filter graphs grow dramatically. A 20-clip project with all effects can have a 200+ line filter graph.

Mitigations:
- Pre-process with Sharp where possible (resize, format conversion)
- Only emit filters that differ from clip defaults
- Test with a stress project (20 clips, all effects, all overlays) and profile

### Preview Render Speed

Preview target: < 15 seconds for any project up to 60s.

Achieved via:
- 320×180 resolution (1/36th the pixels of 1080p)
- 10 fps instead of 30
- `-preset ultrafast` + `-crf 28`
- First 10 seconds only
- No music mixing

---

## 10. Migration Strategy

### For Existing Users (Pre-Custom-Editor)

All existing projects have simple preset-based settings. When the custom editor ships:

1. **Backfill migration:** Run SQL to populate new columns with template defaults:
   ```sql
   -- For each existing project, set per-clip settings from its preset template
   update project_media pm
   set
     duration = 3,
     transition_out = 'fade',
     transition_duration = 0.5,
     effect = 'none',
     filter = 'none'
   where pm.duration is null;
   ```

2. **Default mode:** Existing projects open in Preset mode. User explicitly switches to Custom if desired.

3. **No breaking changes:** Preset mode continues to work exactly as before.

---

## 11. Reminders for Claude Code

When implementing this addendum:

1. **Ship Phase 1-7 of main PRD first.** Do not start custom editor work until presets are working end-to-end.

2. **Refactor incrementally.** The FFmpeg builder refactor in Phase 9 is risky — test against known-good preset outputs before moving on.

3. **Debounce every slider.** 300ms is standard. Without debounce, you'll spam the DB with hundreds of updates per drag.

4. **Fonts must be on the server.** `drawtext` needs a `.ttf` path. Add `app/fonts/` to your deployment. Don't try to fetch from CDN — FFmpeg doesn't support that.

5. **Text escaping is painful.** FFmpeg `drawtext` has quirky escaping rules for `:`, `'`, `\`, and `%`. Test with weird text like `Rock & Roll: "Live!"` early.

6. **Preview renders share the same pipeline.** The preview endpoint calls the same `renderVideo()` function with a `preview: true` flag that overrides resolution/quality. Don't fork the codepath.

7. **Optimistic UI for settings.** Update Zustand state first, then sync to DB. If DB update fails, show a toast but keep local state.

8. **user_templates.config is JSON.** Validate its structure with Zod on read AND write — no trust.

9. **Position indices in templates.** `clipSettings[].position` can be 'first', 'last', 'middle', or a number. Handle all four.

10. **Test the 20-clip project.** The filter graph for 20 clips with all effects is a monster. If it breaks, you need a "simplification pass" that removes redundant filters.

---

## 12. Out of Scope (Future v2)

If this addendum ships successfully and users want more, consider:

- Timeline UI with scrubbing playhead
- Keyframe animation on any property
- Multiple audio tracks + mixing
- Voiceover recording
- Auto-captions from video audio (Whisper API)
- Transition editor (let users author custom xfade recipes)
- Public template marketplace
- Team workspaces / collaborative editing

Do **not** add any of these in this addendum. Ship the scope defined here first.

---

**End of Addendum.**

Combine with `BACKEND_PRD.md` when briefing Claude Code. The instruction to Claude Code should be:

> "Implement BACKEND_PRD.md Phases 1-7 first. Only after those are complete and tested, proceed to this addendum (Phases 8-14)."
