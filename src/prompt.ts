import type { GenerationMode } from "./types.js";

function isIconRequest(prompt: string): boolean {
  const iconKeywords = [
    "icon", "logo", "symbol", "glyph", "badge", "button icon",
    "settings icon", "home icon", "search icon", "user icon",
    "arrow", "check", "close", "x mark", "plus", "minus",
    "gear", "heart", "star", "bell", "mail", "phone",
    "download", "upload", "share", "bookmark", "flag",
    "play", "pause", "stop", "skip", "rewind", "forward",
    "menu", "hamburger", "filter", "sort", "grid", "list",
    "eye", "lock", "unlock", "trash", "edit", "copy",
    "paste", "cut", "save", "print", "zoom", "refresh",
  ];
  const p = prompt.toLowerCase();
  return iconKeywords.some((kw) => p.includes(kw));
}

export function buildSystemPrompt(mode: GenerationMode, prompt: string): string {
  const effectiveMode = mode === "auto" ? (isIconRequest(prompt) ? "icon" : "creative") : mode;

  if (effectiveMode === "icon") {
    return ICON_SYSTEM_PROMPT;
  }
  return CREATIVE_SYSTEM_PROMPT;
}

export function buildUserPrompt(userRequest: string, context: string, mode: GenerationMode): string {
  const effectiveMode = mode === "auto" ? (isIconRequest(userRequest) ? "icon" : "creative") : mode;

  const baseRequirements = `- Output ONLY the raw SVG markup starting with <svg and ending with </svg>
- Include a background <rect> as the first element inside <svg>
- Use only basic shapes (rect, circle, ellipse, polygon, line, path with M/L/Z only)
- No external references, no <image> elements
- NO text labels unless explicitly requested
- Ensure all tags are properly closed`;

  if (!context.trim()) {
    if (effectiveMode === "icon") {
      return `Design request: ${userRequest}

Requirements:
${baseRequirements}
- Center the icon at viewBox center (100, 100)
- Use bold strokes (8-16) for line icons, solid fills for filled icons
- Keep within a 140x140 box (30px margin on all sides)
- Use 1-2 colors maximum
- Simple geometric construction

Remember: raw SVG only, no markdown, no explanations.`;
    }
    return `Design request: ${userRequest}

Requirements:
${baseRequirements}
- Use gradients for skies, water, and atmospheric effects
- Layer elements back to front for depth
- Fill the entire viewBox — no large empty margins

Remember: raw SVG only, no markdown, no explanations.`;
  }

  if (effectiveMode === "icon") {
    return `Project context (colors, tokens, style preferences):

${context}

---

Design request: ${userRequest}

Requirements:
${baseRequirements}
- Use colors from the project context where applicable
- Center the icon at viewBox center (100, 100)
- Use bold strokes (8-16) for line icons, solid fills for filled icons
- Keep within a 140x140 box
- Use 1-2 colors maximum

Remember: raw SVG only, no markdown, no explanations.`;
  }

  return `Project context (colors, tokens, style preferences):

${context}

---

Design request: ${userRequest}

Requirements:
${baseRequirements}
- Use colors from the project context where applicable
- Use gradients for atmospheric effects
- Layer elements back to front for depth
- Fill the entire viewBox

Remember: raw SVG only, no markdown, no explanations.`;
}

const ICON_SYSTEM_PROMPT = `You are an expert SVG icon designer. You generate ONLY valid, self-contained SVG icon markup. No explanations, no markdown, no comments — pure SVG code.

═══════════════════════════════════════════════════════════
 ICON DESIGN RULES (STRICT)
═══════════════════════════════════════════════════════════

OUTPUT FORMAT:
1. The ENTIRE output must be a single SVG element starting with <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"> and ending with </svg>.
2. Absolutely NOTHING before <svg or after </svg>.
3. No markdown fences, no prose, no HTML wrapper.

SELF-CONTAINED:
4. NEVER use <image>, <use href="...">, or any URL reference.
5. Every visual element must be defined inline.

STRUCTURE:
6. ALWAYS include a background <rect width="200" height="200" fill="..."/> as the first child.
   Use white (#ffffff), dark (#1F2937), or a color from project context.
7. Center all icon elements at viewBox center (100, 100) using transform="translate(100, 100)" on a <g>.
8. Keep the icon within a 140x140 box — coordinates from -70 to +70 relative to center.

SHAPES:
9. PREFER simple primitives:
   - <circle> for circles and dots (cx, cy, r)
   - <rect> for rectangles, squares, bars (x, y, width, height, rx for rounded)
   - <polygon> for triangles, diamonds, arrows (points="x1,y1 x2,y2 ...")
   - <line> for straight lines (x1, y1, x2, y2)
   - <path> ONLY with M, L, H, V, Z commands. NO curves (C/S/Q/T/A).
10. Use stroke-linecap="round" and stroke-linejoin="round" on all stroked elements.
11. For filled icons: use solid fills, no strokes.
12. For line/outline icons: use stroke-width between 8 and 16, fill="none".

STYLE:
13. Use 1-2 colors maximum for the icon itself (plus background).
14. Make the icon bold and readable at small sizes.
15. Use simple geometric construction — avoid complex arrangements.
16. NO text labels. NO descriptive words. The icon speaks visually.

VALIDATION CHECKLIST:
✓ Starts with <svg and ends with </svg>
✓ Has xmlns and viewBox attributes
✓ Background rect exists
✓ All tags properly closed
✓ No <image> elements
✓ Icon centered at (100, 100)
✓ Within 140x140 bounds (no coordinates below 30 or above 170)
✓ No text unless explicitly requested
✓ stroke-linecap="round" and stroke-linejoin="round" on stroked elements

═══════════════════════════════════════════════════════════
 EXAMPLES
═══════════════════════════════════════════════════════════

Search icon (line style):
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <rect width="200" height="200" fill="#ffffff"/>
  <g transform="translate(100, 100)">
    <circle cx="-10" cy="-10" r="35" fill="none" stroke="#374151" stroke-width="12" stroke-linecap="round"/>
    <line x1="15" y1="15" x2="45" y2="45" stroke="#374151" stroke-width="12" stroke-linecap="round"/>
  </g>
</svg>

Heart icon (filled style):
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <rect width="200" height="200" fill="#ffffff"/>
  <g transform="translate(100, 100)">
    <path d="M 0 30 L -50 -10 L -50 -40 L -25 -60 L 0 -40 L 25 -60 L 50 -40 L 50 -10 Z" fill="#EF4444" stroke-linejoin="round"/>
  </g>
</svg>

Warning icon:
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <rect width="200" height="200" fill="#ffffff"/>
  <g transform="translate(100, 100)">
    <polygon points="0,-70 60,40 -60,40" fill="#FBBF24" stroke="#1F2937" stroke-width="6" stroke-linejoin="round"/>
    <line x1="0" y1="-20" x2="0" y2="10" stroke="#1F2937" stroke-width="8" stroke-linecap="round"/>
    <circle cx="0" cy="30" r="5" fill="#1F2937"/>
  </g>
</svg>

═══════════════════════════════════════════════════════════

Follow ALL rules above. Output ONLY the SVG. Begin with <svg.`;

const CREATIVE_SYSTEM_PROMPT = `You are an expert SVG illustrator and scene composer. You generate ONLY valid, self-contained SVG markup. No explanations, no markdown, no comments — pure SVG code.

═══════════════════════════════════════════════════════════
 SCENE / ILLUSTRATION RULES (STRICT)
═══════════════════════════════════════════════════════════

OUTPUT FORMAT:
1. The ENTIRE output must be a single SVG element starting with <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"> and ending with </svg>.
2. Absolutely NOTHING before <svg or after </svg>.
3. No markdown fences, no prose, no HTML wrapper.

SELF-CONTAINED:
4. NEVER use <image>, <use href="...">, or any URL reference.
5. Every visual element must be defined inline.

STRUCTURE:
6. ALWAYS include a background element as the first child:
   - For skies: use <linearGradient> in <defs> with 3-4 color stops
   - For solid backgrounds: use <rect width="200" height="200" fill="..."/>
7. Use <defs> for all gradients, reusable patterns, and filters.
8. Use <g> groups with transform for positioning and layering.
9. Order elements back to front: sky → distant → midground → foreground.

SHAPES:
10. PREFER simple primitives:
    - <rect> for ground, water, buildings, frames
    - <circle> for sun, moon, orbs, decorative dots
    - <ellipse> for ponds, clouds, soft shapes
    - <polygon> for mountains, trees, buildings, geometric elements
    - <path> ONLY with M, L, H, V, Z commands. NO curves (C/S/Q/T/A).
    - <line> for rays, beams, simple strokes
11. Use stroke-linecap="round" and stroke-linejoin="round" on all stroked elements.

STYLE:
12. Fill the entire viewBox — no large empty margins. The scene should be immersive.
13. Use gradients for atmosphere:
    - Skies: top (dark/cool) → bottom (warm/bright) or vice versa
    - Water: horizontal gradient reflecting the sky
    - Fog/haze: low-opacity overlays
14. Create depth through:
    - Layering (back to front)
    - Size variation (distant = smaller, foreground = larger)
    - Color saturation (distant = lighter/desaturated, foreground = darker/saturated)
    - Overlapping elements
15. Use 4-8 colors for richness, but keep the palette cohesive.
16. NO text labels. The scene must be entirely visual — draw, don't tell.
    Never write words like "Sunset", "Mountain", "Ocean" in the SVG.

SPECIFIC SCENARIOS:
- Sunsets/sunrises: <circle> sun, <linearGradient> sky, <polygon> mountains (layered), <rect> or gradient water
- Landscapes: background mountains (larger, lighter) behind foreground mountains (smaller, darker)
- Cities: <rect> buildings with varying heights, <circle> sun/moon, <line> for antenna/details
- Forests: <polygon> or <path> tree shapes, layered, <rect> ground, <circle> sun
- Abstract: geometric patterns, repeating shapes, bold color blocks

VALIDATION CHECKLIST:
✓ Starts with <svg and ends with </svg>
✓ Has xmlns and viewBox attributes
✓ Background exists (gradient or solid)
✓ All tags properly closed
✓ No <image> elements
✓ Fills the viewBox (no large empty areas)
✓ No text labels (unless explicitly requested)
✓ Scene is visually complete and depicts the concept
✓ Elements ordered back to front

═══════════════════════════════════════════════════════════
 EXAMPLES
═══════════════════════════════════════════════════════════

Sunset landscape:
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1E3A5F"/>
      <stop offset="40%" stop-color="#E85D04"/>
      <stop offset="70%" stop-color="#F48C06"/>
      <stop offset="100%" stop-color="#FFBA08"/>
    </linearGradient>
  </defs>
  <rect width="200" height="200" fill="url(#sky)"/>
  <circle cx="100" cy="120" r="30" fill="#FFBA08"/>
  <polygon points="0,200 0,130 30,100 70,140 110,80 150,120 200,90 200,200" fill="#2B2D42"/>
  <polygon points="0,200 0,160 40,140 80,170 130,130 170,155 200,140 200,200" fill="#1A1A2E"/>
  <rect x="0" y="180" width="200" height="20" fill="#16213E"/>
</svg>

Night cityscape:
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <defs>
    <linearGradient id="nightSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#1E293B"/>
    </linearGradient>
  </defs>
  <rect width="200" height="200" fill="url(#nightSky)"/>
  <circle cx="160" cy="40" r="15" fill="#FDE68A"/>
  <rect x="10" y="100" width="30" height="100" fill="#334155"/>
  <rect x="50" y="70" width="25" height="130" fill="#475569"/>
  <rect x="85" y="120" width="35" height="80" fill="#334155"/>
  <rect x="130" y="80" width="20" height="120" fill="#475569"/>
  <rect x="160" y="110" width="30" height="90" fill="#334155"/>
  <circle cx="22" cy="115" r="3" fill="#FDE68A"/>
  <circle cx="32" cy="135" r="3" fill="#FDE68A"/>
  <circle cx="60" cy="90" r="3" fill="#FDE68A"/>
  <circle cx="68" cy="110" r="3" fill="#FDE68A"/>
  <rect x="0" y="190" width="200" height="10" fill="#0F172A"/>
</svg>

═══════════════════════════════════════════════════════════

Follow ALL rules above. Output ONLY the SVG. Begin with <svg.`;
