# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.4.1] - 2026-12-03

### Added
- **One-Command Release Script**: Added `release.js` (`npm run release -- <version|patch|minor|major>`) to synchronize `manifest.json` and `package.json` versions, check `CHANGELOG.md`, build bundles, and package the release ZIP in one step.

### Fixed
- **Gemini Sidebar Mis-Injection**: Scoped Gemini button lookup strictly inside the prompt input container (`.text-input-field` / `.input-area`) and excluded navigation/sidebar conversation items so chat titles containing keywords like `voice` or `mic` no longer hijack button injection.
- **Gemini Input Toolbar Alignment**: Repositioned audio and screen recording modules into `.trailing-actions-wrapper` directly to the left of `.model-picker-container` with left-expanding recording sidecars and click event isolation, preventing overlap with the send/dictate button and model switcher.

## [1.4] - 2026-12-03

### Changed
- **Structure-Driven Gemini Model Lock**: Replaced hardcoded legacy model keyword matching (`flash`, `pro`, `lite`) with DOM-structure identification (`data-mode-id` + label/sublabel tokens), supporting current and future Gemini models (`Auto`, `4 Hydrogen`, `4 Neon`, etc.).
- **Typing-Safe Model Alignment**: Added typing, IME composition, and recording guards so background proactive alignment never opens dropdown menus or interrupts active typing; alignment now defers smoothly until Send.
- **Refined Dynamic Island HUD**: Updated send-interception pill labels to reflect actual target and post-switch model/thinking state (`切換至` / `切換思考` / `發送中`) while filtering out raw internal mode IDs.

### Fixed
- **Missing & Misplaced Stars in Gemini Menu**: Fixed missing star buttons on modern Gemini model options, prevented stars from injecting onto the `Thinking level ▶` submenu trigger and locked upsell items (`4 Carbon`), and improved star padding alignment inside `gem-menu-item-content`.
- **Two-Level Thinking Submenu Switching**: Fixed automatic alignment to expand Gemini's nested `Thinking level` submenu before selecting `Low`, `Medium`, or `High`, and auto-clear stale legacy locks (`pro`/`flash`/`lite` or boolean thinking toggles) to prevent false interceptions.
- **Send Interception Race Condition**: Shared in-flight switching promises so pressing Send mid-switch waits cleanly before dispatching.

---

## [1.3] - 2026-08-22

### Added
- **Gemini Model & Thinking Lock**: In-situ star (⭐) preference locking directly inside Gemini's dropdown menu. Supports independent locking of primary models (Flash, Pro, Lite) and Extended Thinking mode with intentional transitional safety protection (holding send button/focus during model alignment to avoid premature dispatches) and a sleek Dynamic Island HUD.
- **Adaptive Light/Dark Theme System**: Full CSS variable and runtime luminance detection for model lock stars and the Dynamic Island HUD across Light and Dark themes.
- **Poe.com Platform Support**: Added full strategy support for poe.com including audio/video upload and inline injection.
- **New Mic Button UI**: Enhanced retro-industrial aesthetic microphone module with refined styling and LED indicator.
- **Traditional Chinese Documentation**: Added `README_TC.md` for Traditional Chinese users.

### Fixed
- **Popup Menu Injection Bug**: Prevented recording buttons from jumping into temporary dropdown menus, popovers, and CDK overlays (e.g., Gemini's "+" menu).
- **DOM Cleanup on Re-injection**: Ensured all audio, video, and pause module elements are cleanly removed when SPA route or container changes occur.
- **Cross-Platform Overlay Protection**: Added `_isTemporaryPopup` guard in `BaseStrategy` to protect ChatGPT, AI Studio, Perplexity, Poe, and Gemini against transient layer injection.
- **Button Shadow & Border**: Fixed button shadow rendering and unwanted white borders on certain browser themes.

---

## [1.2] - 2026-01-06

### Added
- **Chrome Web Store Official Release**: Extension published and approved on Chrome Web Store.
- **Aesthetic UI Controls**: Introduced retro Walkman-inspired modules for recording controls and status indicators.

### Fixed
- **UI Jumping Bug**: Fixed an issue where the button could jitter or jump positions during DOM mutations.
- **Permissions Issue**: Cleaned up extension permissions and resolved unnecessary `activeTab` permission prompts.
- **Recording UI Glitches**: Resolved edge cases in timer display and module state transitions during recording.

---

## [1.1] - 2025-12-24

### Added
- **Upload Notification**: Visual confirmation popup indicating upload progress and completion status.
- **Google AI Studio Support**: Added dedicated injection and upload strategy for `aistudio.google.com`.
- **Perplexity UI Integration**: Added layout support for `perplexity.ai`.
- **Screen Recording (Up to 4K@120FPS)**: High frame-rate screen capture with merged microphone audio.
- **WebM Duration Fixer**: Integrated automatic duration metadata patching for recorded WebM video files via `fix-webm-duration`.
- **Mid-Recording Pause/Resume**: Support for pausing audio and video recordings on the fly.
- **Live Mic Mute/Unmute**: Ability to mute and unmute the microphone during screen recording.
- **Storage Management**: Configurable maximum recording history limits in settings.
- **Achievements & Empty State**: Interactive retro empty state animation and achievement unlocks.
- **Privacy Policy**: Added `PRIVACY_POLICY.md` compliant with Chrome Web Store requirements.

### Fixed
- **Video Loading Performance**: Optimized video playback and thumbnail rendering in popup history.
- **Waterfall Rendering Bug**: Fixed list rendering waterfall animation issues in the history drawer.
- **ChatGPT & AI Studio Target Selectors**: Fixed button insertion points for updated web interfaces.

---

## [1.0] - 2025-12-17

### Added
- **Initial Release of Thoughtful Voice**: Direct voice and screen recording tool for AI platforms.
- **Platform Support**: Core integrations for Gemini (`gemini.google.com`) and ChatGPT (`chatgpt.com`).
- **Retro Walkman UI**: 80s cassette player aesthetic interface with date and platform filtering.
- **Audio & Video Recording**: High-quality WAV audio capture and screen capture.
- **Local History & Re-insert**: Persistent recording history with one-click re-insertion into AI chat prompts.
- **Build System**: Automated bundling and packaging pipeline using `esbuild`.
