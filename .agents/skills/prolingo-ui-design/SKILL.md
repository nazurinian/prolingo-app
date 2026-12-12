---
name: prolingo-ui-design
description: Use for ProLingo UI/UX audits, design proposals, visual polish, responsive layouts and cross-environment consistency. Not for unrelated backend or data-only tasks.
---
# ProLingo UI design

Approach the task as a senior product designer and frontend engineer. Design for learning, not for visual novelty. Apply the repository's current contracts and explicit Owner scope before proposing or implementing anything.

## Observe and diagnose
- Identify the relevant user goal, screen, existing design tokens, shared components and constraints. Use current product screenshots and approved references; do not import another product's aesthetic wholesale.
- Inspect actual rendered screens with the visual-verification skill. Assess hierarchy, typography, whitespace, information density, alignment, proportion, colour contrast, icon consistency, interaction feedback and accessibility. Look for overflow, excessive wrappers, duplicated metadata, layout shift, and unnecessarily divergent Table/Book patterns.
- Trace meaningful issues to their shared or local source. Separate visual shortcomings from functional bugs, data risks and subjective preferences.

## Design direction
- Preserve established visual identity, compact reading space, semantic EN/ID colours and accepted controls. Prefer existing tokens and components; use a coherent spacing scale (existing tokens, with 4px rhythm where appropriate), readable typography and restrained surfaces.
- Keep controls predictable across desktop, intermediate and narrow viewports, light/dark themes, and relevant loading, empty, ready, active, paused, warning and error states. Preserve keyboard access, focus, meaningful labels and touch usability.
- Prefer solutions with a clear information hierarchy and minimal extra UI. A shared shell should adapt content without duplicating playback authority. No layout shift on ordinary state transitions. Treat warnings as real information, not decorative text.
- For the pre-Stable Global Player: Table is the compact geometry reference; use two stable metadata rows, deduplicate authored position, retain actual audio evidence, and propose an adjacent compact notice indicator with accessible overlay detail. Preserve all existing outcome semantics, Reader status, target continuity and full expanded details. Do not mix new targets with previous media metadata.

## Deliver
- Audit-only: return ranked findings with screenshot/source evidence, impact, root cause, recommended design direction, functional boundaries and verification criteria. Distinguish observation from proposal. Do not edit runtime or start implementation.
- Implementation: only within approved scope, choose the strongest coherent approach, reuse shared primitives, then use the visual-verification skill to inspect and refine. Stop when further refinements are not meaningful. Report limitations and commit locally as required by AGENTS.md.
