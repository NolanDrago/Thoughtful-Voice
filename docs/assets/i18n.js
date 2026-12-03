/* ==========================================================================
   THOUGHTFUL VOICE — TRILINGUAL I18N (EN / 繁體中文 / 简体中文)
   Zero-dependency, auto-detects browser locale + persists in localStorage
   ========================================================================== */
(function () {
  'use strict';

  var DICT = {};

  DICT.en = {
    metaTitle: 'Thoughtful Voice — Raw Audio & 4K Screen Recording + Model Lock for Gemini & ChatGPT',
    navRealUi: 'Real UI',
    navPlatforms: 'Platforms',
    navManual: 'Manual',
    navGithub: 'GitHub',
    navInstall: 'Add to Chrome ↗',

    heroTitle: 'Raw voice & 4K screen, straight into AI.',
    heroSub: 'Open-source, local-first Chrome extension for Gemini, AI Studio, ChatGPT & Poe. Skip speech-to-text typos and lock your Gemini model across chats.',
    heroInstall: 'Install for Chrome ↗',
    heroSource: 'Source on GitHub',

    tabVoice: 'Raw Voice',
    tabScreen: '4K Screen',
    tabLock: 'Model Lock',

    capLocal: 'LOCAL CAPTURE',
    capFramePace: 'Frame pace',
    capOffset: 'offset +12px',

    compPlaceholder: 'Ask Gemini',
    compTools: 'Tools',
    menuAutoSub: 'Adaptive routing across tasks',
    menuHydroSub: 'Balanced everyday multimodal',
    menuNeonSub: 'Deep reasoning & complex code',
    menuThinking: 'Thinking level',
    thinkLow: 'Low',
    thinkMedium: 'Medium',
    thinkHigh: 'High',

    /* Dynamic scenes & notifications */
    s1SttFrame1: 'Fix the <span class="stt-typo">fix web m</span><span class="gem-caret"></span>',
    s1SttFrame2: 'Fix the <span class="stt-typo">fix web m duration</span> <span class="stt-typo">blog</span> inside <span class="stt-typo">you see fact</span>…<span class="gem-caret"></span>',
    s1LiveCut: '<strong>Live cut in mid-pause:</strong> “Sure! Here’s a blog post about facts you can see—”',
    s1RecPlaceholder: 'Recording uncompressed 48kHz WAV locally…',
    s1PausePlaceholder: 'Paused mid-thought — zero interruptions.',
    s1PauseManual: 'Paused mid-thought — click ▶ to resume.',
    s1DropPrompt: 'Patch this audio explanation directly.',
    s1AiReply: 'Understood natively from raw audio — patching <code>fix-webm-duration</code> on the <code>Blob</code> inside <code>useEffect</code>.',

    s2RecPlaceholder: 'Recording 4K@120FPS screen + mic…',
    s2MutePlaceholder: 'Mic muted — screen capture still rolling…',
    s2DropPrompt: 'Fix the alignment shift I pointed to at 00:05.',
    s2DropPromptManual: 'Fix the alignment shift shown in this recording.',
    s2AiReply: 'Seekable 4K@120FPS <code>WebM</code> dropped straight into chat — zero Loom link or re-export.',

    s3Prompt: 'Audit the race condition in <code>worker.ts</code> before dispatch.',
    s3HeldNote: '⏸ Send held — new tab reset model to Fast',
    s3IslandLocking: 'Locking',
    s3IslandAligned: 'Aligned',
    s3IslandThinkingPrefix: 'Thinking: ',
    s3AiReply: 'Dispatched cleanly via locked <code>{model}</code> · Thinking <code>{thinking}</code>.',

    chipWavMeta: '{dur} · Uncompressed PCM · Local only',
    chipSeekable: '· Seekable',
    notifUploading: 'Uploading',
    notifComplete: 'Complete',
    notifEncodingWav: 'Encoding 48kHz WAV...',
    notifWavAttached: 'voice_48khz.wav attached',
    notifPatchingWebm: 'Patching WebM duration...',
    notifWebmAttached: '4K WebM attached',

    /* Section 2: Real UI */
    capHeading: 'Unretouched recordings in the wild.',
    capLead: 'Switch between the tactile DJI Mic & CRT TV modules, a minimalist native-look bar, or the local cassette archive popup.',
    capTabHardware: 'Retro Hardware',
    capTabMinimal: 'Minimalist UI',
    capTabArchive: 'Cassette Archive',
    capWalkmanTitle: 'Tactile Retro-Industrial Modules',
    capWalkmanDesc: 'The exact DJI Mic ceramic mesh audio button and dual-antenna CRT TV screen recorder shown above, running live inside Gemini and ChatGPT.',
    capMinimalTitle: 'Minimalist Native-Look Mode',
    capMinimalDesc: 'Prefer understated controls? Toggle Minimalist UI in one click while keeping the same raw WAV, 4K@120FPS capture, pause, and live mute engine.',
    capArchiveTitle: 'Local Cassette Archive & Origin Jump',
    capArchiveDesc: 'Every clip stays in Chrome local storage. Replay past takes, re-insert any recording into a new prompt, or jump straight back to the originating chat URL.',
    callout1: 'Pause, think, and mute mic mid-take — submit only when your full explanation is ready.',
    callout2: 'Automatic <code>fix-webm-duration</code> patching so AI &amp; browsers seek 4K recordings accurately.',
    callout3: '100% Chrome local storage with chat URL provenance jump and one-click history re-insert.',

    /* Section 3: Platforms */
    platHeading: 'Honest platform support.',
    platLead: 'Direct native file injection wherever the AI web interface accepts raw audio and video.',
    platGemState: 'FULL + LOCK',
    platGemDesc: 'Raw WAV & 4K screen drop plus structure-driven Model & nested Thinking Lock with Dynamic Island HUD.',
    platAisState: 'RECOMMENDED',
    platAisDesc: 'Direct WAV & 4K@120FPS upload paired with a generous context window for long walkthroughs.',
    platGptState: 'SUPPORTED',
    platGptDesc: 'Inline recording and direct file attachment across chatgpt.com and chat.openai.com.',
    platPoeState: 'SUPPORTED',
    platPoeDesc: 'Full inline WAV voice and screen video injection strategy on poe.com.',
    platFootPerp: '<strong>Perplexity:</strong> UI controls render inline; site limits direct media uploads.',
    platFootClaude: '<strong>Claude &amp; Grok:</strong> Currently unsupported — neither accepts raw audio/video file uploads yet.',

    /* Section 4: Manual */
    manHeading: 'Under the hood.',
    manLead: 'Zero telemetry, zero external servers, open source under CC BY-NC-SA 4.0.',
    manTabSpecs: 'Architecture & Specs',
    manTabFaq: 'FAQ',
    manTabLog: 'Release Ledger (v1.0–v1.4)',

    spec1K: 'Audio Capture',
    spec1V: 'Uncompressed 48kHz WAV with configurable bitrate, mid-take pause/resume, and instant mic mute.',
    spec2K: 'Video Capture',
    spec2V: 'Screen + merged mic up to 4K@120FPS WebM with automatic <code>fix-webm-duration</code> metadata repair.',
    spec3K: 'Gemini Model Guard (v1.4)',
    spec3V: 'Structure-driven <code>data-mode-id</code> matching + nested <code>Thinking level ▶</code> lock + typing &amp; IME-safe send interception.',
    spec4K: 'Privacy & Storage',
    spec4V: '100% local Chrome storage. Zero backend servers, zero analytics, zero cloud relays or account walls.',
    spec5K: 'Permissions',
    spec5V: 'Manifest V3 requiring only <code>storage</code> &amp; <code>unlimitedStorage</code> — no broad host nags.',
    spec6K: 'Stack & License',
    spec6V: 'Vanilla ES6+ bundled via esbuild · URL provenance history · Open source under CC BY-NC-SA 4.0.',

    faq1Q: 'How is this different from voice-to-text extensions?',
    faq1A: 'Voice-to-text plugins transcribe speech into text, mangling code identifiers, formulas, and bilingual speech. Thoughtful Voice uploads the actual raw WAV audio or 4K screen video straight into multimodal models.',
    faq2Q: 'How does v1.4 Gemini Model & Thinking Lock work?',
    faq2A: 'Open Gemini’s native model dropdown and click ★ next to your preferred model (Auto, 4 Hydrogen, 4 Neon) and Thinking level (Low, Medium, High). It never interrupts typing or IME; on Send, a Dynamic Island HUD aligns your model and dispatches cleanly.',
    faq3Q: 'Do my recordings leave my computer?',
    faq3A: 'No external server exists. Everything lives strictly in your browser’s local Chrome Storage and is only dropped into the AI chat tab you actively submit to.',
    faq4Q: 'Why not just use Gemini Live?',
    faq4A: 'Gemini Live is built for rapid voice chat and cuts in whenever you pause to think or inspect code. Thoughtful Voice lets you pause, mute, and deliver a complete uninterrupted explanation with crisp 4K screen capture.',
    faq5Q: 'Why aren’t Claude and Grok supported yet?',
    faq5A: 'Neither web interface accepts direct audio or video file uploads yet. Once they add native media upload, support drops in via our modular platform strategy layer.',
    faq6Q: 'Can I install without the Chrome Web Store?',
    faq6A: 'Yes — download the release ZIP from GitHub Releases or run <code>npm install &amp;&amp; npm run build</code> and load unpacked via <code>chrome://extensions/</code>.',

    rev14: 'Structure-driven Gemini Model Lock (<code>data-mode-id</code>), two-level Thinking submenu alignment, typing &amp; IME-safe send interception, Dynamic Island HUD, and send race-condition fix.',
    rev13: 'Introduced Gemini Model &amp; Thinking Lock, adaptive Light/Dark theme, Poe.com support, DJI-inspired retro-industrial mic module, and overlay protection.',
    rev12: 'Official Chrome Web Store launch, Walkman controls, DOM jitter fixes, and trimmed permissions.',
    rev11: '4K@120FPS screen recording, automatic WebM duration metadata repair (<code>fix-webm-duration</code>), mid-recording pause/mute, and Google AI Studio support.',
    rev10: 'Initial release: direct WAV &amp; screen recording for Gemini and ChatGPT, 80s Walkman cassette archive popup, and local history re-insert.',

    footerCopy: 'Thoughtful Voice · v1.4 · Built by NolanEYeee · CC BY-NC-SA 4.0',
    footerStore: 'Chrome Web Store',
    footerGithub: 'GitHub',
    footerPrivacy: 'Privacy Policy'
  };

  window.__TV_DICT__ = DICT;
})();

(function () {
  'use strict';
  var DICT = window.__TV_DICT__ || (window.__TV_DICT__ = {});

  DICT['zh-Hant'] = {
    metaTitle: 'Thoughtful Voice — 原聲 WAV 錄音、4K 螢幕錄製與 Gemini 模型鎖定擴充功能',
    navRealUi: '實機介面',
    navPlatforms: '支援平台',
    navManual: '技術手冊',
    navGithub: 'GitHub',
    navInstall: '加到 Chrome ↗',

    heroTitle: '原聲語音與 4K 錄屏，直接送進 AI。',
    heroSub: '開源、本地優先的 Chrome 擴充功能，支援 Gemini、AI Studio、ChatGPT 與 Poe。免語音轉文字錯字，跨對話鎖定 Gemini 模型與思考深度。',
    heroInstall: '安裝 Chrome 擴充 ↗',
    heroSource: 'GitHub 原始碼',

    tabVoice: '原聲錄音',
    tabScreen: '4K 錄屏',
    tabLock: '模型鎖定',

    capLocal: '本地錄製',
    capFramePace: '幀率穩定',
    capOffset: '偏移 +12px',

    compPlaceholder: '向 Gemini 提問',
    compTools: '工具',
    menuAutoSub: '依任務自動調度模型',
    menuHydroSub: '日常多模態均衡主力',
    menuNeonSub: '深度推理與複雜程式碼',
    menuThinking: '思考深度',
    thinkLow: '低',
    thinkMedium: '中',
    thinkHigh: '高',

    s1SttFrame1: '把 <span class="stt-typo">fix web m</span><span class="gem-caret"></span>',
    s1SttFrame2: '把 <span class="stt-typo">fix web m duration</span> 的 <span class="stt-typo">部落格</span> 塞進 <span class="stt-typo">優化效果</span>…<span class="gem-caret"></span>',
    s1LiveCut: '<strong>即時語音中途插話：</strong>「好的！這是一篇關於部落格優化效果的文章——」',
    s1RecPlaceholder: '正在本地錄製無損 48kHz WAV 音訊…',
    s1PausePlaceholder: '思考中已暫停 — 不會被 AI 搶話打斷。',
    s1PauseManual: '已暫停思考 — 點擊 ▶ 繼續錄音。',
    s1DropPrompt: '直接照這段語音說明修補程式。',
    s1AiReply: '已直接聽懂原聲內容：正在 <code>useEffect</code> 中對 <code>Blob</code> 套用 <code>fix-webm-duration</code>。',

    s2RecPlaceholder: '正在錄製 4K@120FPS 螢幕與麥克風…',
    s2MutePlaceholder: '麥克風已靜音 — 螢幕錄製持續進行中…',
    s2DropPrompt: '修復我在 00:05 游標指出的排版偏移問題。',
    s2DropPromptManual: '修復這段錄屏裡指出的排版偏移問題。',
    s2AiReply: '可自由拖動時間軸的 4K@120FPS <code>WebM</code> 已直接送進對話 — 免 Loom 連結、免二次匯出。',

    s3Prompt: '發送前先檢查 <code>worker.ts</code> 裡的競態條件。',
    s3HeldNote: '⏸ 已攔截發送 — 新分頁將模型重置為 Fast',
    s3IslandLocking: '正在切換',
    s3IslandAligned: '已對齊',
    s3IslandThinkingPrefix: '思考：',
    s3AiReply: '已自動切換至鎖定的 <code>{model}</code> · 思考深度 <code>{thinking}</code> 並送出。',

    chipWavMeta: '{dur} · 無損 PCM · 僅存本地',
    chipSeekable: '· 可拖動時間軸',
    notifUploading: '上傳中',
    notifComplete: '已完成',
    notifEncodingWav: '正在封裝 48kHz WAV...',
    notifWavAttached: '已附加 voice_48khz.wav',
    notifPatchingWebm: '正在修復 WebM 時長...',
    notifWebmAttached: '已附加 4K WebM 影片',

    capHeading: '真實運行中的介面實拍。',
    capLead: '可在復古 DJI Mic 與 CRT 電視硬體模組、極簡原生按鈕，或本地卡帶歷史紀錄之間自由切換。',
    capTabHardware: '復古硬體風',
    capTabMinimal: '極簡模式',
    capTabArchive: '卡帶歷史庫',
    capWalkmanTitle: '實體感復古工業模組',
    capWalkmanDesc: '與上方完全一致的 DJI Mic 金屬網紋錄音鍵與雙天線 CRT 小電視錄屏鍵，直接嵌入 Gemini 與 ChatGPT 輸入框。',
    capMinimalTitle: '極簡低干擾模式',
    capMinimalDesc: '偏好貼近原生介面？一鍵切換極簡按鈕，同樣保留無損 WAV 錄音、4K@120FPS 錄屏、暫停與即時靜音引擎。',
    capArchiveTitle: '本地卡帶歷史與原對話跳轉',
    capArchiveDesc: '所有錄製內容皆保存在 Chrome 本地儲存空間。可隨時重播、重新插入新對話，或一鍵跳回當初送出的 AI 對話網址。',
    callout1: '錄製中途隨時暫停思考、靜音麥克風 — 整理好完整想法再一次提交。',
    callout2: '內建 <code>fix-webm-duration</code> 自動修復元數據，讓 AI 與瀏覽器精準拖動 4K 影片時間軸。',
    callout3: '100% Chrome 本地儲存，支援對話來源網址追蹤與歷史紀錄一鍵重插。',

    platHeading: '透明誠實的平台支援。',
    platLead: '只要 AI 網頁端支援原生音訊與影片上傳，即可直接注入完整檔案。',
    platGemState: '完整支援 + 鎖定',
    platGemDesc: '原聲 WAV 與 4K 錄屏直傳，搭配結構驅動的模型與思考深度鎖定及靈動島提示。',
    platAisState: '推薦使用',
    platAisDesc: '支援原聲 WAV 與 4K@120FPS 直接上傳，適合需要超大上下文視窗的長影片講解。',
    platGptState: '已支援',
    platGptDesc: '於 chatgpt.com 與 chat.openai.com 提供輸入框內錄製與直接附件注入。',
    platPoeState: '已支援',
    platPoeDesc: '在 poe.com 提供完整的原聲語音與螢幕錄影直接注入策略。',
    platFootPerp: '<strong>Perplexity：</strong>介面控制項可正常顯示，但網站本身限制直接媒體檔上傳。',
    platFootClaude: '<strong>Claude 與 Grok：</strong>目前尚未支援 — 兩者網頁端皆尚未開放直接上傳音訊／影片檔。',

    manHeading: '技術細節與手冊。',
    manLead: '零遙測、零外部伺服器，採用 CC BY-NC-SA 4.0 開源授權。',
    manTabSpecs: '架構與規格',
    manTabFaq: '常見問題',
    manTabLog: '版本紀錄 (v1.0–v1.4)',

    spec1K: '音訊錄製',
    spec1V: '無損 48kHz WAV 格式，可調位元率，支援錄製中途暫停／繼續與即時麥克風靜音。',
    spec2K: '螢幕錄影',
    spec2V: '畫面加混音麥克風最高 4K@120FPS WebM，自動以 <code>fix-webm-duration</code> 修復影片時長元數據。',
    spec3K: 'Gemini 模型守衛 (v1.4)',
    spec3V: '以 DOM 結構（<code>data-mode-id</code>）辨識模型 + 巢狀 <code>思考深度 ▶</code> 鎖定 + 輸入與輸入法安全攔截。',
    spec4K: '隱私與儲存',
    spec4V: '100% 本地 Chrome Storage。無任何後端伺服器、無數據追蹤、無雲端中繼或帳號牆。',
    spec5K: '權限需求',
    spec5V: 'Manifest V3 僅申請 <code>storage</code> 與 <code>unlimitedStorage</code> — 不要求多餘權限。',
    spec6K: '技術棧與授權',
    spec6V: '原生 ES6+ 搭配 esbuild 打包 · 來源對話 URL 追蹤 · CC BY-NC-SA 4.0 開源授權。',

    faq1Q: '這和一般語音轉文字擴充功能有什麼不同？',
    faq1A: '語音轉文字外掛會先將語音轉寫成文字，遇到程式碼變數、專業術語或中英夾雜常會出錯。Thoughtful Voice 跳過轉寫步驟，直接把原聲 WAV 或 4K 錄屏檔案上傳給多模態 AI。',
    faq2Q: 'v1.4 的 Gemini 模型與思考深度鎖定怎麼運作？',
    faq2A: '打開 Gemini 原生模型選單，點擊偏好模型（Auto、4 Hydrogen、4 Neon）與思考深度（低、中、高）旁的 ★ 即可鎖定。打字與輸入法組字期間絕不干擾；按送出時由靈動島自動對齊模型再發送。',
    faq3Q: '我的錄音和錄屏會離開本機電腦嗎？',
    faq3A: '不會。本擴充沒有任何外部伺服器，所有檔案僅存在瀏覽器的本地 Chrome Storage，只在你主動送出時傳給你當下使用的 AI 分頁。',
    faq4Q: '為什麼不直接用 Gemini Live？',
    faq4A: 'Gemini Live 主打即時語音對談，只要你停下來思考或看程式碼就容易被搶話打斷。Thoughtful Voice 讓你隨時暫停、靜音，從容講完並附上清晰的 4K 螢幕操作。',
    faq5Q: '為什麼目前不支援 Claude 和 Grok？',
    faq5A: '因為這兩個平台的網頁對話框目前尚未開放直接上傳音訊或影片檔案。待官方支援後，即可透過現有的模組化策略層快速接入。',
    faq6Q: '可以不透過 Chrome 線上應用程式商店安裝嗎？',
    faq6A: '可以 — 直接從 GitHub Releases 下載打包好的 ZIP，或執行 <code>npm install &amp;&amp; npm run build</code> 後於 <code>chrome://extensions/</code> 載入未封裝項目。',

    rev14: '結構驅動 Gemini 模型鎖定（<code>data-mode-id</code>）、雙層思考深度子選單對齊、輸入／IME 安全攔截、精修靈動島 HUD 並修復發送競態問題。',
    rev13: '新增 Gemini 模型與思考深度鎖定、自適應深淺色主題、支援 Poe.com、DJI 風格復古工業麥克風模組與防遮罩保護。',
    rev12: '正式上架 Chrome Web Store、Walkman 質感控制項、修復 DOM 抖動並精簡擴充權限。',
    rev11: '支援 4K@120FPS 螢幕錄影、自動修復 WebM 時長元數據（<code>fix-webm-duration</code>）、錄製中暫停／靜音與 Google AI Studio 支援。',
    rev10: '首次發布：支援 Gemini 與 ChatGPT 原聲 WAV 與螢幕錄製、80 年代隨身聽卡帶歷史彈窗與一鍵重插。',

    footerCopy: 'Thoughtful Voice · v1.4 · 由 NolanEYeee 打造 · CC BY-NC-SA 4.0',
    footerStore: 'Chrome 線上應用程式商店',
    footerGithub: 'GitHub',
    footerPrivacy: '隱私政策'
  };
})();

(function () {
  'use strict';
  var DICT = window.__TV_DICT__ || (window.__TV_DICT__ = {});

  DICT['zh-Hans'] = {
    metaTitle: 'Thoughtful Voice — 原声 WAV 录音、4K 屏幕录制与 Gemini 模型锁定扩展',
    navRealUi: '实机界面',
    navPlatforms: '支持平台',
    navManual: '技术手册',
    navGithub: 'GitHub',
    navInstall: '添加到 Chrome ↗',

    heroTitle: '原声语音与 4K 录屏，直接送进 AI。',
    heroSub: '开源、本地优先的 Chrome 扩展程序，支持 Gemini、AI Studio、ChatGPT 与 Poe。告别语音转文字错字，跨对话锁定 Gemini 模型与思考深度。',
    heroInstall: '安装 Chrome 扩展 ↗',
    heroSource: 'GitHub 源码',

    tabVoice: '原声录音',
    tabScreen: '4K 录屏',
    tabLock: '模型锁定',

    capLocal: '本地录制',
    capFramePace: '帧率稳定',
    capOffset: '偏移 +12px',

    compPlaceholder: '问问 Gemini',
    compTools: '工具',
    menuAutoSub: '按任务自动调度模型',
    menuHydroSub: '日常多模态均衡主力',
    menuNeonSub: '深度推理与复杂代码',
    menuThinking: '思考深度',
    thinkLow: '低',
    thinkMedium: '中',
    thinkHigh: '高',

    s1SttFrame1: '把 <span class="stt-typo">fix web m</span><span class="gem-caret"></span>',
    s1SttFrame2: '把 <span class="stt-typo">fix web m duration</span> 的 <span class="stt-typo">博客</span> 塞进 <span class="stt-typo">优化效果</span>…<span class="gem-caret"></span>',
    s1LiveCut: '<strong>实时语音中途插话：</strong>“好的！这是一篇关于博客优化效果的文章——”',
    s1RecPlaceholder: '正在本地录制无损 48kHz WAV 音频…',
    s1PausePlaceholder: '思考中已暂停 — 不会被 AI 抢话打断。',
    s1PauseManual: '已暂停思考 — 点击 ▶ 继续录音。',
    s1DropPrompt: '直接照这段语音说明修补代码。',
    s1AiReply: '已直接听懂原声内容：正在 <code>useEffect</code> 中对 <code>Blob</code> 应用 <code>fix-webm-duration</code>。',

    s2RecPlaceholder: '正在录制 4K@120FPS 屏幕与麦克风…',
    s2MutePlaceholder: '麦克风已静音 — 屏幕录制持续进行中…',
    s2DropPrompt: '修复我在 00:05 光标指出的排版偏移问题。',
    s2DropPromptManual: '修复这段录屏里指出的排版偏移问题。',
    s2AiReply: '可自由拖动时间轴的 4K@120FPS <code>WebM</code> 已直接送进对话 — 无需 Loom 链接或二次导出。',

    s3Prompt: '发送前先排查 <code>worker.ts</code> 里的竞态条件。',
    s3HeldNote: '⏸ 已拦截发送 — 新标签页将模型重置为 Fast',
    s3IslandLocking: '正在切换',
    s3IslandAligned: '已对齐',
    s3IslandThinkingPrefix: '思考：',
    s3AiReply: '已自动切换至锁定的 <code>{model}</code> · 思考深度 <code>{thinking}</code> 并发送。',

    chipWavMeta: '{dur} · 无损 PCM · 仅存本地',
    chipSeekable: '· 可拖动时间轴',
    notifUploading: '上传中',
    notifComplete: '已完成',
    notifEncodingWav: '正在封装 48kHz WAV...',
    notifWavAttached: '已附加 voice_48khz.wav',
    notifPatchingWebm: '正在修复 WebM 时长...',
    notifWebmAttached: '已附加 4K WebM 视频',

    capHeading: '真实运行中的界面实拍。',
    capLead: '可在复古 DJI Mic 与 CRT 电视硬件模块、极简原生按钮，或本地磁带历史库之间自由切换。',
    capTabHardware: '复古硬件风',
    capTabMinimal: '极简模式',
    capTabArchive: '磁带历史库',
    capWalkmanTitle: '实体感复古工业模块',
    capWalkmanDesc: '与上方完全一致的 DJI Mic 金属网纹录音键与双天线 CRT 小电视录屏键，直接嵌入 Gemini 与 ChatGPT 输入框。',
    capMinimalTitle: '极简低干扰模式',
    capMinimalDesc: '偏好贴近原生界面？一键切换极简按钮，同样保留无损 WAV 录音、4K@120FPS 录屏、暂停与实时静音引擎。',
    capArchiveTitle: '本地磁带历史与原对话跳转',
    capArchiveDesc: '所有录制内容均保存在 Chrome 本地存储中。可随时重播、重新插入新对话，或一键跳回当初发送的 AI 对话网址。',
    callout1: '录制中途随时暂停思考、静音麦克风 — 整理好完整思路再一次提交。',
    callout2: '内置 <code>fix-webm-duration</code> 自动修复元数据，让 AI 与浏览器精准拖动 4K 视频时间轴。',
    callout3: '100% Chrome 本地存储，支持对话来源网址追踪与历史记录一键重插。',

    platHeading: '透明诚实的平台支持。',
    platLead: '只要 AI 网页端支持原生音频与视频上传，即可直接注入完整文件。',
    platGemState: '完整支持 + 锁定',
    platGemDesc: '原声 WAV 与 4K 录屏直传，搭配结构驱动的模型与思考深度锁定及灵动岛提示。',
    platAisState: '推荐使用',
    platAisDesc: '支持原声 WAV 与 4K@120FPS 直接上传，适合需要超大上下文窗口的长视频讲解。',
    platGptState: '已支持',
    platGptDesc: '在 chatgpt.com 与 chat.openai.com 提供输入框内录制与直接附件注入。',
    platPoeState: '已支持',
    platPoeDesc: '在 poe.com 提供完整的原声语音与屏幕录影直接注入策略。',
    platFootPerp: '<strong>Perplexity：</strong>界面控件可正常显示，但网站本身限制直接媒体文件上传。',
    platFootClaude: '<strong>Claude 与 Grok：</strong>目前暂不支持 — 两者网页端均尚未开放直接上传音频／视频文件。',

    manHeading: '技术细节与手册。',
    manLead: '零遥测、零外部服务器，采用 CC BY-NC-SA 4.0 开源协议。',
    manTabSpecs: '架构与规格',
    manTabFaq: '常见问题',
    manTabLog: '版本记录 (v1.0–v1.4)',

    spec1K: '音频录制',
    spec1V: '无损 48kHz WAV 格式，可调比特率，支持录制中途暂停／继续与实时麦克风静音。',
    spec2K: '屏幕录影',
    spec2V: '画面加混音麦克风最高 4K@120FPS WebM，自动以 <code>fix-webm-duration</code> 修复视频时长元数据。',
    spec3K: 'Gemini 模型守卫 (v1.4)',
    spec3V: '以 DOM 结构（<code>data-mode-id</code>）识别模型 + 嵌套 <code>思考深度 ▶</code> 锁定 + 输入与输入法安全拦截。',
    spec4K: '隐私与存储',
    spec4V: '100% 本地 Chrome Storage。无任何后端服务器、无数据追踪、无云端中继或账号墙。',
    spec5K: '权限需求',
    spec5V: 'Manifest V3 仅申请 <code>storage</code> 与 <code>unlimitedStorage</code> — 不要求多余权限。',
    spec6K: '技术栈与协议',
    spec6V: '原生 ES6+ 搭配 esbuild 打包 · 来源对话 URL 追踪 · CC BY-NC-SA 4.0 开源协议。',

    faq1Q: '这和一般语音转文字扩展有什么不同？',
    faq1A: '语音转文字插件会先将语音转写成文字，遇到代码变量、专业术语或中英夹杂常会出错。Thoughtful Voice 跳过转写步骤，直接把原声 WAV 或 4K 录屏文件上传给多模态 AI。',
    faq2Q: 'v1.4 的 Gemini 模型与思考深度锁定如何运作？',
    faq2A: '打开 Gemini 原生模型菜单，点击偏好模型（Auto、4 Hydrogen、4 Neon）与思考深度（低、中、高）旁的 ★ 即可锁定。打字与输入法组字期间绝不干扰；点击发送时由灵动岛自动对齐模型再发出。',
    faq3Q: '我的录音和录屏会离开本地电脑吗？',
    faq3A: '不会。本扩展没有任何外部服务器，所有文件仅保存在浏览器的本地 Chrome Storage，只在你主动发送时传给你当前使用的 AI 标签页。',
    faq4Q: '为什么不直接用 Gemini Live？',
    faq4A: 'Gemini Live 主打实时语音对谈，只要你停下来思考或看代码就容易被抢话打断。Thoughtful Voice 让你随时暂停、静音，从容讲完并附上清晰的 4K 屏幕操作。',
    faq5Q: '为什么目前不支持 Claude 和 Grok？',
    faq5A: '因为这两个平台的网页对话框目前尚未开放直接上传音频或视频文件。待官方支持后，即可通过现有的模块化策略层快速接入。',
    faq6Q: '可以不通过 Chrome 应用商店安装吗？',
    faq6A: '可以 — 直接从 GitHub Releases 下载打包好的 ZIP，或运行 <code>npm install &amp;&amp; npm run build</code> 后在 <code>chrome://extensions/</code> 加载已解压的扩展程序。',

    rev14: '结构驱动 Gemini 模型锁定（<code>data-mode-id</code>）、双层思考深度子菜单对齐、输入／IME 安全拦截、精修灵动岛 HUD 并修复发送竞态问题。',
    rev13: '新增 Gemini 模型与思考深度锁定、自适应深浅色主题、支持 Poe.com、DJI 风格复古工业麦克风模块与防遮罩保护。',
    rev12: '正式上架 Chrome 应用商店、Walkman 质感控件、修复 DOM 抖动并精简扩展权限。',
    rev11: '支持 4K@120FPS 屏幕录影、自动修复 WebM 时长元数据（<code>fix-webm-duration</code>）、录制中暂停／静音与 Google AI Studio 支持。',
    rev10: '首次发布：支持 Gemini 与 ChatGPT 原声 WAV 与屏幕录制、80 年代随身听磁带历史弹窗与一键重插。',

    footerCopy: 'Thoughtful Voice · v1.4 · 由 NolanEYeee 打造 · CC BY-NC-SA 4.0',
    footerStore: 'Chrome 应用商店',
    footerGithub: 'GitHub',
    footerPrivacy: '隐私政策'
  };
})();
(function () {
  'use strict';

  var DICT = window.__TV_DICT__ || {};
  var STORAGE_KEY = 'tv_site_lang';
  var listeners = [];
  var currentLang = 'en';

  function normalizeLang(raw) {
    if (!raw) return null;
    var s = String(raw).toLowerCase();
    if (s === 'en' || s.indexOf('en-') === 0) return 'en';
    if (s === 'zh-hant' || s === 'zh-tw' || s === 'zh-hk' || s === 'zh-mo' || s === 'tc' || s === 'hant') return 'zh-Hant';
    if (s === 'zh-hans' || s === 'zh-cn' || s === 'zh-sg' || s === 'sc' || s === 'cn' || s === 'zh') return 'zh-Hans';
    return null;
  }

  function detectInitialLang() {
    try {
      var params = new URLSearchParams(window.location.search);
      var fromUrl = normalizeLang(params.get('lang'));
      if (fromUrl) return fromUrl;
    } catch (e) {}
    try {
      var saved = normalizeLang(localStorage.getItem(STORAGE_KEY));
      if (saved) return saved;
    } catch (e) {}
    var navLangs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    for (var i = 0; i < navLangs.length; i++) {
      var match = normalizeLang(navLangs[i]);
      if (match) return match;
    }
    return 'en';
  }

  function t(key, vars) {
    var table = DICT[currentLang] || DICT.en;
    var val = (table && table[key] !== undefined) ? table[key] : (DICT.en[key] || key);
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        val = val.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
      });
    }
    return val;
  }

  function applyDomTranslations() {
    document.documentElement.lang = currentLang;
    document.title = t('metaTitle');

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      el.innerHTML = t(el.getAttribute('data-i18n-html'));
    });
    document.querySelectorAll('.lang-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-lang') === currentLang;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function setLang(lang, persist) {
    var next = normalizeLang(lang) || 'en';
    currentLang = next;
    if (persist !== false) {
      try { localStorage.setItem(STORAGE_KEY, next); } catch (e) {}
    }
    applyDomTranslations();
    listeners.forEach(function (fn) { try { fn(currentLang); } catch (e) {} });
  }

  currentLang = detectInitialLang();

  window.TV_I18N = {
    getLang: function () { return currentLang; },
    t: t,
    setLang: setLang,
    onChange: function (fn) { listeners.push(fn); }
  };

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lang-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setLang(btn.getAttribute('data-lang'), true);
      });
    });
    setLang(currentLang, false);
  });
})();
