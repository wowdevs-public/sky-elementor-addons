/**
 * Brand tokens for the admin dashboard.
 *
 * Before this file there were six competing gradients across the admin —
 * `from-[#8441A4] to-[#e052bd]`, `from-[#8441A4] via-[#9253b5] to-[#5c2d7a]`,
 * `from-[#e052bd] to-[#8441a4]` and others — so no two surfaces matched. The
 * page header's indigo→purple is the canonical one; everything brand-coloured
 * should pull from here rather than hardcode hexes.
 *
 * Written as complete class strings: Tailwind's JIT scans source text, so a
 * gradient assembled by interpolation would ship no CSS at all.
 */

/** Primary surface — page headers, hero panels, active nav. */
export const BRAND_GRADIENT =
  "bg-gradient-to-r from-indigo-800 to-purple-600 dark:from-gray-900 dark:to-gray-700";

/** Same ramp with no dark-mode swap, for small always-coloured elements. */
export const BRAND_GRADIENT_SOLID =
  "bg-gradient-to-r from-indigo-800 to-purple-600";

/**
 * Icon tile behind a widget / extension / feature glyph. Shared by the Widgets
 * cards and the Advanced tab's feature rows — the same element on two screens.
 * The Advanced rows used bg-sky-100/text-sky-600, a third hue matching nothing.
 */
export const ICON_TILE = "bg-[#ebcff926] text-[#8441A4] dark:text-white";

/** react-switch does not take classes — these mirror the gradient's purple end. */
export const SWITCH_ON_COLOR = "#9333ea";        // purple-600 — the filled track
export const SWITCH_ON_HANDLE_COLOR = "#ffffff"; // white knob
