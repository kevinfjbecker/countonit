# 24: Dark Mode / Light Mode Theme Toggle

**What to build:** Add a theme switcher supporting System preference, Dark mode, and Light mode with Tailwind dark class toggling and persisted user preference.

**Blocked by:** 01: Project Setup & Base Navigation Shell

**Status:** completed

- [x] Theme switcher in Settings (System, Dark, Light) with icon indicators
- [x] Listens to `window.matchMedia('(prefers-color-scheme: dark)')` when System is selected
- [x] Applies `dark` class to `document.documentElement` dynamically
- [x] Persists user theme preference to storage
- [x] All views, cards, modals, and toasts styled cleanly in both dark and light palettes
