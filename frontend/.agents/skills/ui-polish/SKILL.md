---
name: ui-polish
description: Enhance frontend UI with clean visual hierarchy, 8px spacing grid, high contrast, responsive mobile-first layout, and complete interactive states. Use whenever building or redesigning pages, cards, forms, or components.
---

# UI Enhancement Guidelines

When creating or updating any user interface, follow these rules strictly:

1. **Visual Hierarchy & Focus:**
   - Keep only **one primary solid CTA button** per view; use outline or ghost styles for secondary actions.
   - Make the main tool or core action immediately clear above the fold without clutter.

2. **Spacing & Layout Grid:**
   - Follow a consistent **8px spacing scale** (`gap-4`, `gap-6`, `p-6`, `space-y-6`).
   - Add generous whitespace around sections and cards so elements can breathe.
   - Avoid cumulative layout shift (CLS) by reserving explicit heights/containers for dynamic elements.

3. **Surfaces, Borders & Color:**
   - Prefer crisp **1px subtle borders** (`border-slate-200/80`) and clean surface contrast over heavy drop shadows.
   - Stick to a neutral background with one primary accent color and high WCAG text contrast.

4. **Typography & Numbers:**
   - Keep body text `14px–16px` with comfortable line height (`1.5` / `leading-relaxed`).
   - Use `tabular-nums` (`font-variant-numeric: tabular-nums`) for file sizes (`KB`/`MB`), timers, progress percentages, and counters.

5. **Interactive & Edge States:**
   - Always design explicit **empty, drag-over, loading/processing, success, and error** states.
   - Keep hover/focus transitions fast (`150ms–200ms`) and ensure mobile touch targets are at least `44px` tall.
