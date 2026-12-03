# 🎙️ Thoughtful Voice

<div align="center">

![Thoughtful Voice Banner](docs/screenshots/Thoughtful_Voice_promotional_banner_narrow.jpg)

**Open-source, local-first voice & 4K screen recording + Gemini Model Lock for Gemini, AI Studio, ChatGPT, and Poe**

Record raw WAV audio or up to 4K@120FPS screen video and drop it directly into AI — no speech-to-text errors, no real-time interruptions, and locked Gemini models across every chat.

[![Chrome Web Store](https://img.shields.io/badge/Chrome-Web%20Store-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/jpcnegghcigeekjdaiakedigfdhkmpdl)
[![License](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg?style=for-the-badge)](LICENSE)
[![Version](https://img.shields.io/badge/Version-1.4-blue.svg?style=for-the-badge)](https://github.com/NolanEYeee/Thoughtful-Voice/releases)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-Donate-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/nolaneyeee)

[Features](#-features) • [Comparison](#-how-thoughtful-voice-compares) • [Platforms](#-platform-support) • [Installation](#-installation) • [Use Cases](#-use-cases) • [FAQ](#-faq) • [Development](#-development)

English | [简体中文](README_CN.md) | [繁體中文](README_TC.md)

</div>

## 🎯 About Thoughtful Voice

<img src="icons/icon128.png" align="right" width="120" style="margin-left: 20px;">

> **Thoughtful Voice** is an open-source, local-first Chrome extension for **Google Gemini, Google AI Studio, ChatGPT, and Poe** that records raw WAV voice and up to 4K@120FPS screen video for direct multimodal upload without speech-to-text errors, and locks preferred Gemini models and Thinking levels across chats.

AI voice typing and real-time screen sharing have structural limitations:
- Speech-to-text (STT) produces transcription errors on code, jargon, and mixed languages that require manual cleanup
- Real-time voice modes (such as Gemini Live) interrupt your thinking flow whenever you pause
- Complex visual tasks are slow and lossy to describe in plain text alone

The **Thoughtful Voice Chrome extension** lets you record audio and screen content locally at your own pace, then submit it as one complete package directly to multimodal AI—with zero developer servers and persistent Gemini model locking.

## 📸 Screenshots

### Main Interface - Retro Walkman
<div align="center">
  <table>
    <tr>
      <td width="50%">
        <img src="docs/screenshots/empty_state_video.gif" alt="Empty State" width="100%">
      </td>
      <td width="50%">
        <img src="docs/screenshots/popup-interface.gif" alt="Main Interface" width="100%">
      </td>
    </tr>
  </table>
  <p><i>Left: Empty State Page | Right: Retro Interface</i></p>
</div>

### In-Action Recording

The extension offers **two UI styles**:

#### 🎨 Default Style
<div align="center">
  <img src="docs/screenshots/recording-demo-new-button.gif" alt="Default Style Recording" width="600"/>
  <p><i>Better looking style - 80s Walkman vibes</i></p>
</div>

#### ⚡ Minimalist Style
<div align="center">
  <img src="docs/screenshots/recording-demo.gif" alt="Minimalist Style Recording" width="600"/>
  <p><i>Simple button design, lightweight and efficient</i></p>
</div>

**Shared Features**: Both UIs support **Pause/Resume** anytime and **Mute/Unmute** microphone on-the-fly during voice or screen recording

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🎤 Voice Recording | WAV format, adjustable bitrate, download & save locally, auto-upload |
| 📹 Screen Recording | Up to 4K@120FPS, adjustable bitrate, download & save locally, auto-fix duration metadata |
| 🔒 Gemini Model Lock | In-situ ⭐ star lock for Gemini models & Extended Thinking mode |
| 🔄 History Insert | Re-upload saved recordings from history to current AI page, no need to re-record |
| 🎨 Retro UI | 80s Walkman style, cassette/CRT design, browse by date & platform |
| ⚙️ Customization | Video/audio quality settings, default prompts, auto-save preferences |
| 🔍 Provenance | Auto-track recording origins; one-click jump back to specific AI chat windows |

### 🔒 Gemini Model & Thinking Lock (v1.4)

> Keep your preferred Gemini model and Thinking level locked across new chats and page refreshes — never accidentally send prompts with the wrong model again.

- **Structure-Driven In-Situ Star Locking**: Click the ⭐ button directly inside Gemini's native dropdown menu. Powered by DOM-structure identification (`data-mode-id` + label/sublabel tokens) rather than hardcoded keywords, supporting current and future Gemini models (`Auto`, `4 Hydrogen`, `4 Neon`, etc.) and nested `Thinking level` submenus (`Low`, `Medium`, `High`).
- **Typing-Safe Alignment & Dynamic Island HUD**: Typing, IME composition, and recording guards ensure background alignment never opens menus or steals focus while you type. When you hit Send on a misaligned model, a Dynamic Island HUD briefly holds dispatch, aligns your locked model and Thinking level, and automatically completes sending.

## ⚖️ How Thoughtful Voice Compares

| Dimension | Thoughtful Voice (Chrome Extension) | Speech-to-Text (STT) Extensions | Gemini Live / Voice Mode | Loom / Standalone Recorders |
|---|---|---|---|---|
| **Transcription Errors** | None (uploads raw WAV audio directly) | Frequent with code, jargon, or mixed languages | Prone to mishearing or early cutoffs | N/A |
| **Thinking Flow** | Uninterrupted (Pause/Resume & Mute anytime) | Manual text editing breaks flow | Real-time turn-taking interrupts pauses | Uninterrupted, but manual upload |
| **4K Screen + Voice to AI** | Direct drop (up to 4K@120FPS, auto-fixed WebM duration) | Not supported | Low-res live screen share only | Manual export or link sharing |
| **Gemini Model & Thinking Lock** | Built-in ⭐ star lock + Dynamic Island HUD | Not supported | Not supported | Not supported |
| **Privacy & Storage** | 100% local (`chrome.storage.local`), zero developer servers | Often routes audio to third-party STT APIs | Cloud real-time streaming | Cloud video hosting |
| **Pricing** | Free & Open Source (`CC BY-NC-SA 4.0`) | Freemium / paid tiers | Platform tier limits | Freemium / paid tiers |

## 🌐 Platform Support

| Platform | Domain | Status |
|----------|--------|--------|
| Gemini ⭐ | gemini.google.com | ✅ Supported (Recommended) |
| AI Studio ⭐ | aistudio.google.com | ✅ Supported (Recommended) |
| Poe | poe.com | ✅ Supported |
| ChatGPT | chatgpt.com, chat.openai.com | ✅ Supported |
| Perplexity | perplexity.ai | ⚠️ UI Only (Site Issue, not my problem huh) |
| Perplexity Comet | - | ❌ Unsupported (Home page immutable) |
| Claude | claude.ai | ❌ Unsupported (No audio/video upload) |
| Grok | x.com/i/grok grok.com | ❌ Unsupported (No audio/video upload) |

**⭐ Recommended for Gemini & AI Studio**: Gemini natively supports ultra-long contexts, multimodal input (audio + video), and is very generous with context, making it difficult to reach limits.

## 🚀 Installation

### Option 1: Install from Chrome Web Store (Recommended) 🎯

[![Chrome Web Store](https://img.shields.io/badge/Chrome-Web%20Store-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/jpcnegghcigeekjdaiakedigfdhkmpdl)

1. **Visit Chrome Web Store**
   - Click to visit the [Chrome Web Store link](https://chromewebstore.google.com/detail/jpcnegghcigeekjdaiakedigfdhkmpdl)
   - Click "Add to Chrome" button
   - Confirm installation, and the extension icon will appear in your toolbar!

**Benefits**: Auto-updates, secure & trusted, one-click installation

### Option 2: Download from Releases

1. **Download the Latest Release**
   - Visit [Releases](https://github.com/NolanEYeee/Thoughtful-Voice/releases)
   - Download `thoughtful-voice-v*.*.zip` from the latest release
   - Extract the ZIP file to a folder

2. **Load in Chrome**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable **Developer mode** (toggle in top-right corner)
   - Click **Load unpacked**
   - Select the extracted folder
   - The extension icon should appear in your toolbar!

### Option 3: Build from Source

1. **Clone the Repository**
   ```bash
   git clone https://github.com/NolanEYeee/Thoughtful-Voice.git
   cd Thoughtful-Voice
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Build the Extension**
   ```bash
   npm run build
   ```

4. **Load in Chrome**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable **Developer mode** (toggle in top-right corner)
   - Click **Load unpacked**
   - Select the `Thoughtful-Voice` folder
   - The extension icon should appear in your toolbar!

## 💼 Use Cases

### Complex Data Tasks
Upload an Excel file, show the data on screen, and explain what you need. The AI sees the actual structure and provides targeted solutions instead of generic formulas.

**Example:** "I need to calculate quarterly growth by region, but I'm not sure which columns to use or how to exclude outliers."

### Workflow Automation
Record yourself doing a multi-step process while narrating. Get automation scripts that match your actual workflow, not an idealized version.

**Example:** Screen record your daily copy-paste routine across different tools while explaining what you're doing and why.

### Code Debugging
Show your code, run it, let the error happen - all while explaining your thought process. The AI sees the full context and can spot issues you might not mention in text.

### Process Documentation
Explain a workflow by demonstrating it. Like explaining to a colleague, but the AI remembers everything perfectly.

**Example:** Show a messy downloads folder and explain how you want files auto-organized by type.

## ❓ FAQ

**How do I lock my default Gemini model and Thinking level across new chats?**
Click the ⭐ star button injected by Thoughtful Voice directly inside Gemini's native model menu (and inside the nested `Thinking level` submenu for `Low`, `Medium`, or `High`). Thoughtful Voice v1.4 uses DOM-structure detection (`data-mode-id`), so it stays compatible with modern models like `Auto`, `4 Hydrogen`, and `4 Neon`. If a new chat resets to a different model, pressing Send triggers the Dynamic Island HUD to align your locked selection before sending.

**How is Thoughtful Voice different from speech-to-text Chrome extensions or Gemini Live?**
Speech-to-text tools transcribe speech into error-prone text—especially for code, acronyms, or mixed languages—while Gemini Live interrupts when you pause to think. Thoughtful Voice records raw WAV audio or up to 4K@120FPS screen video with Pause/Resume and Mic Mute, then uploads the complete file directly into the AI prompt.

**Does Thoughtful Voice upload my recordings to external servers?**
No. Thoughtful Voice is 100% local-first with zero developer-operated servers. Recordings, history, and settings stay inside your browser's `chrome.storage.local` and are only sent directly to the AI chat platform you choose to submit to.

**Can I re-use a previous recording or find which AI chat I sent it to?**
Yes. Open the extension popup to browse saved recordings by date or platform, re-insert any recording into your current AI page with one click, or click its provenance badge to jump back to the original AI conversation URL.

**Why does Thoughtful Voice use `fix-webm-duration` for screen recordings?**
Chrome's native `MediaRecorder` produces WebM files missing duration headers, which can break seeking or AI video ingestion. Thoughtful Voice automatically patches WebM duration metadata locally before upload.

## 🛠️ Development

### Tech Stack

- **Frontend**: Vanilla JavaScript (ES6+), HTML5, CSS3
- **Build Tool**: esbuild
- **APIs**: MediaRecorder API, Chrome Extension API
- **Storage**: Chrome Storage API

### Building from Source

```bash
# Install dependencies
npm install

# Build the extension
node build.js

# The built files will be in the dist/ folder
```

### Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 🐛 Known Issues

- **WebM Duration**: Fixed automatically using `fix-webm-duration` library
- **Platform Changes**: AI platforms may update their UI; we'll keep the extension current
- **Perplexity Uploads**: As of 2025/12/19, Perplexity has site-side issues preventing audio/video uploads. The extension supports button injection, but the site may fail to process files.
- **Grok / Claude Support**: Grok / Claude currently does not support audio or video file uploads on its website, so it cannot be supported at this time.

## 🗺️ Roadmap

- [x] Chrome Web Store publication ✅
- [x] Poe support ✅
- [ ] Support for more AI platforms (Qwen, etc.)

## 📄 License

This project is licensed under the **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License**. 

You are free to use, share, and modify this extension for **non-commercial purposes only**. See the [LICENSE](LICENSE) file for complete details (including a clarification on internal organizational use).

## 📧 Contact

**Developer**: NolanEYeee

- GitHub: [@NolanEYeee](https://github.com/NolanEYeee)
- Twitter/X: [@owoNonlan](https://x.com/owoNonlan)
- Project Link: [https://github.com/NolanEYeee/Thoughtful-Voice](https://github.com/NolanEYeee/Thoughtful-Voice)

<div align="center">

**⭐ If you find this extension helpful, please give it a star!**

Made with ❤️

</div>
