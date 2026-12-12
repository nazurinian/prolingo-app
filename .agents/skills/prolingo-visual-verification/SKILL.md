---
name: prolingo-visual-verification
description: Use when auditing or verifying rendered ProLingo UI changes, responsive layout, visual consistency, overlays or layout stability. Use actual browser evidence and focused checks rather than broad repeat testing.
---
# ProLingo rendered UI verification

Use an available trusted browser tool or the existing Playwright/CDP/Edge fixture harness. Inspect the project's existing test and startup guidance first. Use a disposable profile/origin and approved synthetic or demo content. Never expose private recovery data or access live production storage for visual testing.

## Capture and critique
1. Capture the relevant baseline before authorized visual edits (or the current UI for audit-only tasks). Inspect screenshots, not just DOM or build output. Record viewport, theme, screen and state.
2. Select representative desktop, intermediate and narrow mobile widths, including 360px when relevant. Cover light/dark and meaningful interaction states only where they exercise the changed area. Reuse accepted evidence for unrelated areas.
3. Evaluate the screenshots critically for hierarchy, typography, spacing, proportions, contrast, overflow, alignment, controls, information visibility and overlay positioning. Use DOM geometry for measurable issues such as height, clipping and layout shift; screenshot comparisons alone do not prove behavior.
4. For authorized implementation, capture the changed result and compare it with baseline and the approved design intent. Make at most three targeted visual refinement passes, stopping earlier when no meaningful improvement remains. Do not redesign unrelated surfaces.

## Focused functional protection
- Where affected, check keyboard/focus behavior, touch interaction, overflow, warning readability, and stable dimensions across state transitions. For playback UI, preserve ownership, actual precision/source, target continuity and accessible notices; use existing focused fixtures where suitable. Do not invent timing or voice evidence.
- If browser tooling is missing or fails, report the limitation; never equate a build pass or source review with visual verification. A deterministic speech fixture is not live-provider or physical-device qualification.
- Keep screenshots and evidence in approved repo/evidence locations, without private user content. Report what actually ran, remaining limitations and any deferred R2 checks. In audit-only work, do not implement fixes.
