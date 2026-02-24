# Brainstorming Context: DocStudio Overleaf Redesign
**Date:** 2026-02-24
**Classification:** Feature Ideation / Redesign
**Time:** 8m / 8m

## Questions & Answers
1. **Ποια από τις παραπάνω ιδέες (ή ποιος συνδυασμός) πιστεύεις ότι θα λύσει το μεγαλύτερο πρόβλημα αυτή τη στιγμή στο EduTeX;**
   *Σταδιακή ενσωμάτωση: (1) Split-Screen Live Preview, (3) Visual Template Workspace, (4) Smart Error Detection / Monaco Editor, (5) Asset / File Manager. Οι υπάρχοντες wizards θα παραμείνουν αλλά με πιο διακριτικό UI για εξοικονόμηση χώρου.*
2. **Ποιος είναι ο κύριος στόχος αυτού του feature;**
   *Φιλικό και απλό UI.*
3. **Θέλουμε μια απλή, MVP έκδοση γρήγορα ή κάτι πιο enterprise/solid (όπως χρήση Monaco Editor της Microsoft);**
   *Enterprise έκδοση με Monaco Editor αν αυτό ωφελεί το αποτέλεσμα.*

## Key Decisions
- **Scale:** Enterprise/Feature Upgrade (Monaco Editor Integration).
- **Core Layout:** Split screen layout for DocStudio (Editor on left, Live Render on right). Asset manager/File explorer on the side. Wizards tucked away (perhaps as collapsible sidebars, floating widgets, or tabs).
- **UX Goal:** The editor needs to feel clean, uncluttered, friendly, yet powerful.

## Assumptions
- We can integrate `@monaco-editor/react` (or similar) without severe performance issues.
- We have an existing mechanism to render LaTeX or we will need to ensure MathJax/KaTeX auto-updates on change.
- We already have "Wizards" that generate LaTeX code. They need to inject code into the Monaco Editor instead of generic textareas.

## Next Steps
1. Architecture Skills & UI/UX Design evaluation.
2. Draft an implementation plan.
3. Replace the existing DocStudio layout with a split-pane structural foundation.
