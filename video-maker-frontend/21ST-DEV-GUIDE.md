# 21st.dev MCP Integration Guide

This project is built to work beautifully on its own, but you can upgrade specific sections using components from [21st.dev](https://21st.dev) via their MCP server.

## Setting Up 21st.dev MCP

### For Cursor / Claude Desktop

Add to your MCP config (`~/.cursor/mcp.json` or Claude Desktop settings):

```json
{
  "mcpServers": {
    "21st-dev-magic": {
      "command": "npx",
      "args": ["-y", "@21st-dev/magic@latest"]
    }
  }
}
```

Get an API key from [21st.dev](https://21st.dev) if required.

### Usage in your IDE

Once connected, you can prompt your AI assistant:

```
Using 21st-dev-magic, show me hero section components
Using 21st-dev-magic, find a file upload component
```

## Recommended Component Swaps

### 1. Landing Hero (`components/landing/hero.tsx`)

**Search prompts for 21st.dev:**
- "Animated hero with gradient background"
- "Hero section with floating elements"
- "Video background hero"

**When swapping, preserve:**
- The `<LandingNav />` position (sticky top)
- Primary CTA links to `/signup`
- Secondary CTA to `#templates`
- Our CSS variables: use `hsl(var(--primary))` not hardcoded colors

### 2. Features Grid (`components/landing/features.tsx`)

**Search prompts:**
- "Bento grid features"
- "Feature cards with icons"
- "Animated feature showcase"

**Adapt:**
- Use the `features` array already defined (6 items)
- Keep Lucide React icons
- Respect the `font-display` for headings

### 3. Upload Zone (`components/editor/upload-zone.tsx`)

**Search prompts:**
- "Drag and drop file upload with preview"
- "Animated file dropzone"
- "Multi-file upload component"

**Keep:**
- The `useDropzone` logic
- The `addItems` store action
- Accept types: `image/*` and `video/*`
- 500MB max size

### 4. Music Picker (`components/editor/music-picker.tsx`)

**Search prompts:**
- "Spotify-style music picker"
- "Audio player with waveform"
- "Sound library browser"

**Integrate:**
- Replace the mock `MOCK_MUSIC` array with Supabase fetch
- Keep `setMusicId` from the store

### 5. Project Cards (`app/(dashboard)/projects/page.tsx`)

**Search prompts:**
- "Dashboard project cards with hover effects"
- "Video project thumbnails"
- "Gallery card with metadata"

**Preserve:**
- Status badge with our variants (draft/rendering/completed/failed)
- Link wrapping whole card to `/projects/[id]`

### 6. Sidebar Nav (`components/dashboard/sidebar.tsx`)

**Search prompts:**
- "Sidebar with icon navigation"
- "Collapsible dashboard sidebar"
- "Animated nav with indicators"

## Theme Consistency Rules

When you pull any 21st.dev component, convert hardcoded colors to our CSS variables:

| Replace | With |
|---------|------|
| `text-white`, `text-black` | `text-foreground` |
| `bg-white`, `bg-gray-900` | `bg-background` or `bg-card` |
| `border-gray-200` | `border-border` |
| `text-gray-600` | `text-muted-foreground` |
| `bg-blue-500`, `bg-purple-600` | `bg-primary` |
| `text-blue-500` | `text-primary` |

**Font families:**
- `font-serif`, `font-playfair` → `font-display`
- Default sans → already handled via Geist

**Border radius:**
- `rounded-2xl`, `rounded-3xl` → `rounded-lg` (our custom radius)

## Example Integration Workflow

Let's say you want a better hero. In Cursor:

```
Using 21st-dev-magic, find me a hero section with:
- Animated gradient background
- Large display typography
- Two CTA buttons
- Some motion on scroll or load

I want to use it in /components/landing/hero.tsx
```

When the AI provides the component:

1. Copy the JSX structure
2. Replace hardcoded `text-white` with `text-foreground`
3. Replace generic fonts with `font-display` for headings
4. Wire up the Links to `/signup` and `#templates`
5. Keep our amber primary color scheme

## Components You Should NOT Swap

These are custom-built to integrate with our app logic — replacing them will break things:

- `components/editor/media-grid.tsx` — tied to dnd-kit state
- `components/editor/render-button.tsx` — manages render lifecycle
- `app/(dashboard)/projects/[id]/page.tsx` — Zustand store wiring
- All Supabase client/server files in `lib/`

## Testing After Swaps

After integrating a 21st.dev component, verify:

1. Dark theme colors render correctly
2. Font Instrument Serif appears on display text
3. Amber (`hsl(38 92% 55%)`) shows for primary actions
4. Film grain overlay still visible
5. Mobile responsiveness intact (test at 375px width)

## Contact & Resources

- 21st.dev: https://21st.dev
- MCP Docs: https://modelcontextprotocol.io
- This project's theme: `app/globals.css`
- Tailwind config: `tailwind.config.ts`
