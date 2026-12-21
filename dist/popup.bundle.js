(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };

  // src/content/storage.js
  var init_storage = __esm({
    "src/content/storage.js"() {
    }
  });

  // src/utils/config.js
  function generateFilename(type = "Audio", extension = "wav", platform = "") {
    const now = /* @__PURE__ */ new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");
    const platformSuffix = platform ? `_${platform}` : "";
    const dateStr = `${year}${month}${day}_${hours}${minutes}${seconds}`;
    return `Thoughtful-Voice_${type}${platformSuffix}_${dateStr}.${extension}`;
  }
  function generateAudioFilename(platform = "", format = "wav") {
    return generateFilename("Audio", format, platform);
  }
  var DEFAULT_PROMPT_TEXT;
  var init_config = __esm({
    "src/utils/config.js"() {
      DEFAULT_PROMPT_TEXT = "Please answer based on this audio";
    }
  });

  // src/content/strategies/base-strategy.js
  var BaseStrategy;
  var init_base_strategy = __esm({
    "src/content/strategies/base-strategy.js"() {
      init_config();
      BaseStrategy = class {
        constructor(name) {
          this.name = name;
        }
        // ========== Abstract Methods (MUST be implemented by subclasses) ==========
        /**
         * Wait for the DOM to be ready for button injection
         * @returns {Promise<void>}
         */
        async waitForDOM() {
          throw new Error(`${this.name}Strategy: waitForDOM() must be implemented`);
        }
        /**
         * Get the injection target for our buttons
         * @returns {{ container: HTMLElement, insertBefore: HTMLElement|null } | null}
         */
        getInjectionTarget() {
          throw new Error(`${this.name}Strategy: getInjectionTarget() must be implemented`);
        }
        /**
         * Get the main text input element for the platform
         * @returns {HTMLElement|null}
         */
        getInputElement() {
          throw new Error(`${this.name}Strategy: getInputElement() must be implemented`);
        }
        // ========== Optional Override Methods ==========
        /**
         * Get the priority order of upload strategies to try
         * Subclasses can override this to change the order or exclude certain methods
         * @returns {string[]} Array of strategy names: 'paste', 'fileInput', 'dragAndDrop'
         */
        getUploadStrategies() {
          return ["paste", "fileInput", "dragAndDrop"];
        }
        /**
         * Get file input element (some platforms may need custom selector)
         * @returns {HTMLElement|null}
         */
        getFileInputElement() {
          return document.querySelector('input[type="file"]');
        }
        /**
         * Get the drop zone for drag and drop uploads
         * Defaults to the input element, can be overridden
         * @returns {HTMLElement}
         */
        getDropZone() {
          return this.getInputElement() || document.body;
        }
        // ========== Common Upload Logic ==========
        /**
         * Handle audio file upload - tries multiple strategies in order
         * @param {Blob} blob - The audio blob to upload
         * @param {string} durationString - Duration string for logging
         */
        async handleUpload(blob, durationString, format = "wav", mimeType = null) {
          console.log(`${this.name}Strategy: Handling audio upload (${format.toUpperCase()})`);
          const resolvedMime = mimeType || blob.type || (format === "m4a" ? "audio/mp4" : format === "webm" ? "audio/webm" : "audio/wav");
          const filename = generateAudioFilename(this.name, format);
          const file = new File([blob], filename, { type: resolvedMime });
          const success = await this._executeUploadStrategies(file);
          if (success) {
            await this.insertText();
          } else {
            console.error(`${this.name}Strategy: All upload strategies failed`);
          }
        }
        /**
         * Handle video file upload - tries multiple strategies in order
         * @param {Object} result - Object containing blob, duration, and format
         */
        async handleVideoUpload(result) {
          console.log(`${this.name}Strategy: Handling video upload`);
          const blob = result.blob;
          const format = result.format || "mp4";
          const filename = this._generateVideoFilename(format);
          const mimeType = result.mimeType || (format === "mp4" ? "video/mp4" : "video/webm");
          const file = new File([blob], filename, { type: mimeType });
          const success = await this._executeUploadStrategies(file);
          if (success) {
            console.log(`${this.name}Strategy: Video upload successful (${format.toUpperCase()})`);
            await this.insertText();
          } else {
            console.error(`${this.name}Strategy: All video upload strategies failed`);
          }
        }
        /**
         * Insert prompt text into the input element
         * Only inserts if the text doesn't already exist in the input
         */
        async insertText() {
          const inputEl = this.getInputElement();
          if (!inputEl) {
            console.warn(`${this.name}Strategy: No input element found for text insertion`);
            return;
          }
          const result = await chrome.storage.local.get(["settings"]);
          const textToInsert = result.settings?.promptText || DEFAULT_PROMPT_TEXT;
          const currentContent = this._getInputContent(inputEl);
          if (currentContent.includes(textToInsert)) {
            console.log(`${this.name}Strategy: Prompt text already exists, skipping insertion`);
            return;
          }
          inputEl.focus();
          const success = document.execCommand("insertText", false, textToInsert);
          if (!success) {
            if (inputEl.tagName === "TEXTAREA" || inputEl.tagName === "INPUT") {
              const currentValue = inputEl.value || "";
              inputEl.value = currentValue + (currentValue ? "\n" : "") + textToInsert;
              inputEl.dispatchEvent(new Event("input", { bubbles: true }));
            } else if (inputEl.getAttribute("contenteditable") || inputEl.getAttribute("role") === "textbox") {
              inputEl.innerText += textToInsert;
              inputEl.dispatchEvent(new Event("input", { bubbles: true }));
            }
          }
        }
        /**
         * Get the current text content of an input element
         * Works with textarea, input, and contenteditable elements
         * @param {HTMLElement} inputEl - The input element
         * @returns {string} - The current text content
         */
        _getInputContent(inputEl) {
          if (inputEl.tagName === "TEXTAREA" || inputEl.tagName === "INPUT") {
            return inputEl.value || "";
          } else {
            return inputEl.innerText || inputEl.textContent || "";
          }
        }
        // ========== Private Helper Methods ==========
        /**
         * Public wrapper for uploading files from external callers (e.g., popup insertion)
         * @param {File} file - The file to upload
         * @returns {Promise<boolean>} - Whether upload succeeded
         */
        async uploadFile(file) {
          return await this._executeUploadStrategies(file);
        }
        /**
         * Execute upload strategies in order until one succeeds
         * @param {File} file - The file to upload
         * @returns {Promise<boolean>} - Whether any strategy succeeded
         */
        _hasOverlayHost() {
          return Boolean(document.querySelector('[data-ai-overlay="true"]'));
        }
        async _overlayBridgeUpload(file) {
          if (!this._hasOverlayHost()) return false;
          return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const requestId = `ext_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
              let settled = false;
              const timer = setTimeout(() => {
                if (settled) return;
                settled = true;
                window.removeEventListener("message", onAck);
                resolve(false);
              }, 8e3);
              const onAck = (ev) => {
                if (ev.source !== window || ev.data?.type !== "EXT_MEDIA_ATTACH_ACK" || ev.data.requestId !== requestId) return;
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                window.removeEventListener("message", onAck);
                resolve(Boolean(ev.data.ok));
              };
              window.addEventListener("message", onAck);
              window.postMessage({
                type: "EXT_MEDIA_ATTACH",
                requestId,
                fileName: file.name,
                fileType: file.type,
                lastModified: file.lastModified,
                fileData: reader.result
              }, "*");
            };
            reader.onerror = () => resolve(false);
            reader.readAsDataURL(file);
          });
        }
        async _executeUploadStrategies(file) {
          if (this._hasOverlayHost()) {
            try {
              const bridged = await this._overlayBridgeUpload(file);
              if (bridged) {
                console.log(`${this.name}Strategy: Overlay bridge upload succeeded`);
                return true;
              }
            } catch (e) {
              console.warn(`${this.name}Strategy: Overlay bridge failed, falling back...`, e);
            }
          }
          const strategies = this.getUploadStrategies();
          for (const strategyName of strategies) {
            try {
              console.log(`${this.name}Strategy: Trying ${strategyName} upload...`);
              const success = await this._tryUploadStrategy(strategyName, file);
              if (success) {
                console.log(`${this.name}Strategy: ${strategyName} upload succeeded`);
                return true;
              }
            } catch (e) {
              console.warn(`${this.name}Strategy: ${strategyName} failed, trying next...`, e);
            }
          }
          return false;
        }
        /**
         * Try a specific upload strategy
         * @param {string} strategyName - Name of the strategy to try
         * @param {File} file - The file to upload
         * @returns {Promise<boolean>} - Whether the strategy succeeded
         */
        async _tryUploadStrategy(strategyName, file) {
          switch (strategyName) {
            case "paste":
              return await this._pasteUpload(file);
            case "fileInput":
              return await this._fileInputUpload(file);
            case "dragAndDrop":
              return await this._dragAndDropUpload(file);
            default:
              console.warn(`${this.name}Strategy: Unknown upload strategy: ${strategyName}`);
              return false;
          }
        }
        /**
         * Upload file via clipboard paste event
         * @param {File} file - The file to upload
         * @returns {Promise<boolean>} - Whether the upload succeeded
         */
        async _pasteUpload(file) {
          const targetEl = this.getInputElement();
          if (!targetEl) {
            console.warn(`${this.name}Strategy: No input element for paste upload`);
            return false;
          }
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          const pasteEvent = new ClipboardEvent("paste", {
            bubbles: true,
            cancelable: true,
            clipboardData: dataTransfer
          });
          targetEl.focus();
          targetEl.dispatchEvent(pasteEvent);
          console.log(`${this.name}Strategy: Paste event dispatched`);
          return true;
        }
        /**
         * Upload file via hidden file input
         * @param {File} file - The file to upload
         * @returns {Promise<boolean>} - Whether the upload succeeded
         */
        async _fileInputUpload(file) {
          const fileInput = this.getFileInputElement();
          if (!fileInput) {
            console.warn(`${this.name}Strategy: No file input found`);
            return false;
          }
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          fileInput.files = dataTransfer.files;
          const changeEvent = new Event("change", { bubbles: true });
          fileInput.dispatchEvent(changeEvent);
          console.log(`${this.name}Strategy: File input upload completed`);
          return true;
        }
        /**
         * Upload file via drag and drop
         * @param {File} file - The file to upload
         * @returns {Promise<boolean>} - Whether the upload succeeded
         */
        async _dragAndDropUpload(file) {
          const dropZone = this.getDropZone();
          if (!dropZone) {
            console.warn(`${this.name}Strategy: No drop zone found`);
            return false;
          }
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          const createEvent = (type) => new DragEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window,
            dataTransfer
          });
          dropZone.dispatchEvent(createEvent("dragenter"));
          await this._delay(50);
          dropZone.dispatchEvent(createEvent("dragover"));
          await this._delay(50);
          dropZone.dispatchEvent(createEvent("drop"));
          console.log(`${this.name}Strategy: Drag and drop completed`);
          return true;
        }
        /**
         * Generate a video filename with timestamp
         * @param {string} format - Video format (webm or mp4)
         * @returns {string} - Generated filename
         */
        _generateVideoFilename(format) {
          const now = /* @__PURE__ */ new Date();
          const dateStr = now.toLocaleDateString("zh-CN", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
          }).replace(/\//g, "-");
          const timeStr = now.toLocaleTimeString("zh-CN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false
          }).replace(/:/g, "-");
          return `Screen-${dateStr}_${timeStr}.${format}`;
        }
        /**
         * Utility delay function
         * @param {number} ms - Milliseconds to delay
         * @returns {Promise<void>}
         */
        _delay(ms) {
          return new Promise((resolve) => setTimeout(resolve, ms));
        }
        // ========== DOM Utility Methods ==========
        /**
         * Wait for an element to appear in the DOM
         * @param {string} selector - CSS selector
         * @param {number} timeout - Maximum wait time in ms (default: 10000)
         * @returns {Promise<HTMLElement|null>}
         */
        async _waitForElement(selector, timeout = 1e4) {
          const startTime = Date.now();
          return new Promise((resolve) => {
            const check = () => {
              const element = document.querySelector(selector);
              if (element) {
                resolve(element);
                return;
              }
              if (Date.now() - startTime > timeout) {
                resolve(null);
                return;
              }
              setTimeout(check, 100);
            };
            check();
          });
        }
        /**
         * Check if an element is inside a temporary popup, menu, modal, or overlay layer
         * @param {HTMLElement} element - The element to check
         * @returns {boolean} - True if the element is inside a popup/menu/dialog
         */
        _isTemporaryPopup(element) {
          if (!element || !(element instanceof Element)) return false;
          const popupSelector = [
            '[role="menu"]',
            '[role="menuitem"]',
            '[role="listbox"]',
            '[role="dialog"]',
            '[role="tooltip"]',
            "mat-menu-panel",
            ".mat-mdc-menu-panel",
            ".mat-menu-content",
            ".mat-bottom-sheet-container",
            ".cdk-overlay-pane",
            ".cdk-overlay-container",
            "[popover]",
            ".popover",
            "dialog",
            "[data-radix-popper-content-wrapper]",
            "[data-floating-ui-portal]"
          ].join(", ");
          return Boolean(element.closest(popupSelector));
        }
        /**
         * Find parent element matching a condition
         * @param {HTMLElement} element - Starting element
         * @param {Function} condition - Function that returns true when parent is found
         * @param {number} maxDepth - Maximum depth to search (default: 10)
         * @returns {HTMLElement|null}
         */
        _findParent(element, condition, maxDepth = 10) {
          let current = element;
          let depth = 0;
          while (current && depth < maxDepth) {
            if (condition(current)) {
              return current;
            }
            current = current.parentElement;
            depth++;
          }
          return null;
        }
      };
    }
  });

  // src/content/strategies/gemini-model-manager.js
  var GeminiModelManager;
  var init_gemini_model_manager = __esm({
    "src/content/strategies/gemini-model-manager.js"() {
      GeminiModelManager = class {
        constructor() {
          this.storageKey = "geminiModelLock";
          this.isBypassSend = false;
          this.isSwitching = false;
          this.isHandlingSend = false;
          this.activeSwitchPromise = null;
          this.pillEl = null;
          this.observerTimer = null;
          this.isUserComposing = false;
          this.lastTypingAt = 0;
          this.isWaitingPillVisible = false;
          this.hasDeferredAlignment = false;
          this.lastPillSignature = "";
          this.waitingStatusTimer = null;
          this.config = {
            lockedModel: null,
            // Stable data-mode-id (e.g. 'e6fa609c3fa255c0') or normalized slug
            lockedModelName: null,
            // Clean display name (e.g. '4 Neon', 'Auto', '4 Hydrogen')
            lockedModelTokens: [],
            // Lowercase match tokens (e.g. ['deeper analysis', '4 neon', 'neon'])
            lockedThinking: null,
            // 'low' | 'medium' | 'high' | true (legacy toggle) | null
            lockedThinkingName: null
            // 'Low' | 'Medium' | 'High' | 'Extended thinking' | null
          };
          this.runtimeState = {
            mainModelId: null,
            mainModelText: null,
            thinkingLevel: null,
            thinkingActive: false,
            thinkingUnsupportedFor: null,
            isSynced: false
          };
        }
        /**
         * Initialize Gemini Model Manager
         */
        async init() {
          await this.loadConfig();
          this.listenToStorageChanges();
          this.createPill();
          this.initTypingTracker();
          this.initMenuObserver();
          this.initSendInterceptor();
          this.initRouteWatcher();
          this.initProactiveCheck();
          this.initWaitingStatusWatcher();
          this.initCapsuleResponsiveness();
          this.log("Initialized successfully with config:", this.config);
        }
        log(...args) {
          console.log("%c[TV-GeminiModel]%c", "background:#ffb800;color:#000;font-weight:bold;border-radius:3px;padding:1px 4px;", "color:inherit;", ...args);
        }
        warn(...args) {
          console.warn("%c[TV-GeminiModel]%c", "background:#ff9800;color:#000;font-weight:bold;border-radius:3px;padding:1px 4px;", "color:inherit;", ...args);
        }
        error(...args) {
          console.error("%c[TV-GeminiModel]%c", "background:#f44336;color:#fff;font-weight:bold;border-radius:3px;padding:1px 4px;", "color:inherit;", ...args);
        }
        // ==========================================
        // 1. Storage & State Synchronization
        // ==========================================
        async loadConfig() {
          try {
            const result = await chrome.storage.local.get([this.storageKey]);
            if (result && result[this.storageKey]) {
              const stored = result[this.storageKey];
              const lockedModel = stored.lockedModel ?? (stored.locked ? stored.targetModel : null);
              const lockedModelName = stored.lockedModelName ?? (stored.locked ? stored.targetModelName : null);
              const lockedModelTokens = Array.isArray(stored.lockedModelTokens) ? stored.lockedModelTokens : this.buildMatchTokens(lockedModelName || "", lockedModel || "");
              this.config = {
                lockedModel,
                lockedModelName,
                lockedModelTokens,
                lockedThinking: stored.lockedThinking ?? (stored.thinking === true ? "high" : stored.lockedEffort ?? null),
                lockedThinkingName: stored.lockedThinkingName ?? null
              };
              this.updateAllOpenStars();
            }
          } catch (e) {
            this.warn("Failed to load configuration from storage:", e);
          }
        }
        async saveConfig(newConfig) {
          this.config = { ...this.config, ...newConfig };
          this.runtimeState.isSynced = false;
          this.runtimeState.thinkingUnsupportedFor = null;
          try {
            await chrome.storage.local.set({ [this.storageKey]: this.config });
            this.log("Saved model lock configuration:", this.config);
          } catch (e) {
            this.error("Failed to save configuration:", e);
          }
        }
        listenToStorageChanges() {
          try {
            chrome.storage.onChanged.addListener((changes, areaName) => {
              if (areaName === "local" && changes[this.storageKey]) {
                const newVal = changes[this.storageKey].newValue || {};
                this.config = {
                  lockedModel: newVal.lockedModel ?? null,
                  lockedModelName: newVal.lockedModelName ?? null,
                  lockedModelTokens: Array.isArray(newVal.lockedModelTokens) ? newVal.lockedModelTokens : [],
                  lockedThinking: newVal.lockedThinking ?? null,
                  lockedThinkingName: newVal.lockedThinkingName ?? null
                };
                this.runtimeState.isSynced = false;
                this.runtimeState.thinkingUnsupportedFor = null;
                this.updateAllOpenStars();
              }
            });
          } catch (e) {
            this.warn("Could not register storage change listener:", e);
          }
        }
        // ==========================================
        // 2. Dropdown Star Buttons (Structure-Driven)
        // ==========================================
        /**
         * Observe DOM for Gemini model dropdown overlay with throttling
         */
        initMenuObserver() {
          const scheduleCheck = () => {
            if (this.observerTimer) return;
            this.observerTimer = setTimeout(() => {
              this.observerTimer = null;
              this.checkAndInjectStars();
            }, 60);
          };
          const observer = new MutationObserver((mutations) => {
            if (!document.querySelector('[data-test-id="gem-mode-menu"], .cdk-overlay-pane')) {
              return;
            }
            for (const m of mutations) {
              if (m.type === "childList" || m.attributeName === "data-visible" || m.attributeName === "aria-checked" || m.attributeName === "style") {
                scheduleCheck();
                return;
              }
            }
          });
          observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["data-visible", "aria-checked"]
          });
        }
        /**
         * Query active Gemini model menus (including nested thinking submenu) and inject stars
         */
        checkAndInjectStars() {
          if (this.isSwitching) return;
          const menuPanels = document.querySelectorAll(
            '[data-test-id="bard-mode-desktop-gem-menu"], gem-menu[data-test-id="gem-mode-menu"], .cdk-overlay-pane, [role="menu"], .mat-mdc-menu-panel'
          );
          if (!menuPanels || menuPanels.length === 0) return;
          const processedItems = /* @__PURE__ */ new Set();
          menuPanels.forEach((panel) => {
            if (!this.isRealModelMenuPanel(panel)) return;
            const allItems = panel.querySelectorAll(
              'gem-menu-item, [data-mode-id], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], button.mat-mdc-menu-item, button.bard-mode-list-button, .mode-item'
            );
            if (allItems.length === 0) return;
            const itemsArray = Array.from(allItems);
            const leafWrappers = itemsArray.filter((item) => {
              return !itemsArray.some((other) => other !== item && other.contains(item));
            });
            leafWrappers.forEach((item) => {
              if (processedItems.has(item)) return;
              processedItems.add(item);
              this.syncStarOnMenuItem(item);
            });
          });
        }
        /**
         * Remove any star button & host styling from non-selectable items (e.g. submenu triggers, upsells)
         */
        cleanupStarFromMenuItem(item) {
          if (!item) return;
          const staleBtn = item.querySelector(":scope > .tv-model-star-btn");
          if (staleBtn) {
            staleBtn.remove();
          }
          item.classList.remove("tv-star-host");
          if (item.style.paddingRight === "60px") {
            item.style.paddingRight = "";
          }
        }
        /**
         * Inject or update star button on a single selectable leaf menu item
         */
        syncStarOnMenuItem(item) {
          const typeInfo = this.identifyMenuItem(item);
          if (!typeInfo) {
            this.cleanupStarFromMenuItem(item);
            return;
          }
          item.classList.add("tv-star-host");
          let starBtn = item.querySelector(":scope > .tv-model-star-btn");
          if (starBtn) {
            starBtn.dataset.itemType = typeInfo.type;
            starBtn.dataset.itemId = typeInfo.id;
            starBtn.dataset.itemName = typeInfo.name;
            starBtn.dataset.tooltipName = typeInfo.tooltipName || typeInfo.name;
            starBtn.dataset.matchTokens = JSON.stringify(typeInfo.tokens || []);
            this.updateStarState(item, typeInfo);
            return;
          }
          starBtn = document.createElement("button");
          starBtn.type = "button";
          starBtn.className = "tv-model-star-btn";
          starBtn.dataset.itemType = typeInfo.type;
          starBtn.dataset.itemId = typeInfo.id;
          starBtn.dataset.itemName = typeInfo.name;
          starBtn.dataset.tooltipName = typeInfo.tooltipName || typeInfo.name;
          starBtn.dataset.matchTokens = JSON.stringify(typeInfo.tokens || []);
          starBtn.innerHTML = `
            <svg viewBox="0 0 24 24">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" stroke-linejoin="round" stroke-linecap="round"/>
            </svg>
        `;
          const stopAndHandle = async (e) => {
            e.stopPropagation();
            e.stopImmediatePropagation();
            e.preventDefault();
            if (e.type === "click") {
              const liveInfo = {
                type: starBtn.dataset.itemType,
                id: starBtn.dataset.itemId,
                name: starBtn.dataset.itemName,
                tooltipName: starBtn.dataset.tooltipName,
                tokens: this.safeParseJson(starBtn.dataset.matchTokens, [])
              };
              await this.handleStarClick(liveInfo);
            }
          };
          ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach((evt) => {
            starBtn.addEventListener(evt, stopAndHandle, true);
          });
          item.appendChild(starBtn);
          this.updateStarState(item, typeInfo);
        }
        safeParseJson(raw, fallback) {
          try {
            return raw ? JSON.parse(raw) : fallback;
          } catch {
            return fallback;
          }
        }
        /**
         * Check whether an element is rendered, visible, and ready to receive pointer events
         */
        isElementInteractable(el) {
          if (!el || !el.isConnected) return false;
          const rect = el.getBoundingClientRect();
          if (rect.width <= 4 || rect.height <= 4) return false;
          const style = window.getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden" || style.pointerEvents === "none") {
            return false;
          }
          const opacity = parseFloat(style.opacity || "1");
          return Number.isNaN(opacity) ? true : opacity > 0.5;
        }
        async waitForElementInteractable(elOrGetter, timeoutMs = 600) {
          const start = Date.now();
          while (Date.now() - start < timeoutMs) {
            const el = typeof elOrGetter === "function" ? elOrGetter() : elOrGetter;
            if (this.isElementInteractable(el)) {
              return el;
            }
            await this.delay(40);
          }
          return typeof elOrGetter === "function" ? elOrGetter() : elOrGetter;
        }
        /**
         * Wait until an element is visible AND its bounding box stops moving/resizing
         * (prevents clicking off-target while Angular CDK/Gemini menu animations or flip-positioning are in progress)
         */
        async waitForRectStable(elOrGetter, { timeoutMs = 800, settleMs = 65, maxDelta = 1.5 } = {}) {
          const start = Date.now();
          let lastRect = null;
          let stableCount = 0;
          while (Date.now() - start < timeoutMs) {
            const el = typeof elOrGetter === "function" ? elOrGetter() : elOrGetter;
            if (this.isElementInteractable(el)) {
              const rect = el.getBoundingClientRect();
              if (lastRect && Math.abs(rect.left - lastRect.left) <= maxDelta && Math.abs(rect.top - lastRect.top) <= maxDelta && Math.abs(rect.width - lastRect.width) <= maxDelta && Math.abs(rect.height - lastRect.height) <= maxDelta) {
                stableCount++;
                if (stableCount >= 1) {
                  return el;
                }
              } else {
                stableCount = 0;
              }
              lastRect = rect;
            } else {
              lastRect = null;
              stableCount = 0;
            }
            await this.delay(settleMs);
          }
          return typeof elOrGetter === "function" ? elOrGetter() : elOrGetter;
        }
        describeElement(el) {
          if (!el || !(el instanceof Element)) return "null";
          const tag = el.tagName.toLowerCase();
          const id = el.id ? `#${el.id}` : "";
          const cls = typeof el.className === "string" && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 3).join(".")}` : "";
          return `${tag}${id}${cls}`;
        }
        /**
         * Find a verified hit point inside `item` (away from the right-side star button)
         * using `document.elementFromPoint` so we never click through onto a backdrop or neighbor.
         */
        resolveHitTarget(item) {
          const textTarget = item.querySelector(
            ".label-container, .label, .mode-title, .title, .title-and-description, .mat-mdc-menu-item-text, .gds-mode-title, gem-menu-item-content"
          ) || item.firstElementChild || item;
          const itemRect = item.getBoundingClientRect();
          const textRect = textTarget.getBoundingClientRect();
          const useRect = textRect.width > 8 && textRect.height > 8 ? textRect : itemRect;
          const starBtn = item.querySelector(":scope > .tv-model-star-btn");
          const starLeft = starBtn ? starBtn.getBoundingClientRect().left : Infinity;
          const safeRight = Math.min(useRect.right - 8, itemRect.right - 12, starLeft - 6);
          const safeLeft = Math.max(useRect.left + 8, itemRect.left + 8);
          const safeWidth = Math.max(4, safeRight - safeLeft);
          const clampX = (x) => Math.max(1, Math.min(window.innerWidth - 2, x));
          const clampY = (y) => Math.max(1, Math.min(window.innerHeight - 2, y));
          const midY = clampY(useRect.top + useRect.height / 2);
          const upperY = clampY(useRect.top + useRect.height * 0.35);
          const lowerY = clampY(useRect.top + useRect.height * 0.65);
          const candidates = [
            { x: clampX(safeLeft + safeWidth * 0.42), y: midY },
            { x: clampX(safeLeft + safeWidth * 0.25), y: midY },
            { x: clampX(safeLeft + safeWidth * 0.58), y: midY },
            { x: clampX(safeLeft + safeWidth * 0.42), y: upperY },
            { x: clampX(safeLeft + safeWidth * 0.42), y: lowerY }
          ];
          let firstActualTop = null;
          for (const pt of candidates) {
            const topEl = document.elementFromPoint(pt.x, pt.y);
            if (!firstActualTop) firstActualTop = topEl;
            if (topEl && (topEl === item || item.contains(topEl)) && !topEl.closest(".tv-model-star-btn")) {
              return {
                hitEl: topEl,
                textTarget,
                clientX: pt.x,
                clientY: pt.y,
                hitVerified: true,
                actualTopEl: topEl
              };
            }
          }
          const fallbackPt = candidates[0];
          return {
            hitEl: textTarget,
            textTarget,
            clientX: fallbackPt.x,
            clientY: fallbackPt.y,
            hitVerified: false,
            actualTopEl: firstActualTop
          };
        }
        /**
         * Move pointer onto a menu item (and its submenu container) and dwell briefly
         * so hover-intent & Angular/Wiz handlers settle without prematurely closing the submenu.
         */
        async hoverAndDwell(item, dwellMs = 240) {
          if (!item || !item.isConnected) return null;
          const targetInfo = this.resolveHitTarget(item);
          const { hitEl, textTarget, clientX, clientY } = targetInfo;
          const dispatchTarget = hitEl || textTarget || item;
          const submenuContainer = item.closest('.submenu-container, gem-menu, [role="menu"]');
          const fireMove = (dx = 0, dy = 0, includeEnter = false) => {
            const init = {
              bubbles: true,
              cancelable: true,
              composed: true,
              view: window,
              clientX: clientX + dx,
              clientY: clientY + dy,
              pointerType: "mouse",
              isPrimary: true
            };
            try {
              if (includeEnter) {
                if (submenuContainer && submenuContainer !== item) {
                  submenuContainer.dispatchEvent(new PointerEvent("pointerenter", { ...init, bubbles: false }));
                  submenuContainer.dispatchEvent(new MouseEvent("mouseenter", { ...init, bubbles: false }));
                }
                item.dispatchEvent(new PointerEvent("pointerenter", { ...init, bubbles: false }));
                item.dispatchEvent(new MouseEvent("mouseenter", { ...init, bubbles: false }));
                if (dispatchTarget !== item) {
                  dispatchTarget.dispatchEvent(new PointerEvent("pointerenter", { ...init, bubbles: false }));
                  dispatchTarget.dispatchEvent(new MouseEvent("mouseenter", { ...init, bubbles: false }));
                }
              }
              dispatchTarget.dispatchEvent(new PointerEvent("pointerover", init));
              dispatchTarget.dispatchEvent(new MouseEvent("mouseover", init));
              dispatchTarget.dispatchEvent(new PointerEvent("pointermove", init));
              dispatchTarget.dispatchEvent(new MouseEvent("mousemove", init));
            } catch (e) {
            }
          };
          fireMove(0, 0, true);
          const firstHalf = Math.max(60, Math.round(dwellMs * 0.55));
          const secondHalf = Math.max(60, dwellMs - firstHalf);
          await this.delay(firstHalf);
          if (item.isConnected) {
            fireMove(2, 0, false);
          }
          await this.delay(secondHalf);
          return targetInfo;
        }
        /**
         * Target and click a menu item with a single unified, coordinate-verified event stream
         * (no mismatched (0,0) .click() follow-up that can register as an outside click)
         */
        clickElementLeftBiased(item, { preferHost = false } = {}) {
          if (!item || !item.isConnected) return { hitVerified: false };
          const targetInfo = this.resolveHitTarget(item);
          const { hitEl, textTarget, clientX, clientY, hitVerified, actualTopEl } = targetInfo;
          if (!hitVerified) {
            this.warn(
              `[ClickCalib] Point (${Math.round(clientX)}, ${Math.round(clientY)}) hit ${this.describeElement(actualTopEl)} instead of ${this.describeElement(item)}`
            );
          }
          const clickTarget = preferHost ? item : hitEl || textTarget || item;
          try {
            const baseInit = {
              bubbles: true,
              cancelable: true,
              composed: true,
              view: window,
              clientX,
              clientY,
              button: 0,
              buttons: 1
            };
            clickTarget.dispatchEvent(new PointerEvent("pointerdown", { ...baseInit, pointerType: "mouse", isPrimary: true }));
            clickTarget.dispatchEvent(new MouseEvent("mousedown", baseInit));
            clickTarget.dispatchEvent(new PointerEvent("pointerup", { ...baseInit, buttons: 0, pointerType: "mouse", isPrimary: true }));
            clickTarget.dispatchEvent(new MouseEvent("mouseup", { ...baseInit, buttons: 0 }));
            clickTarget.dispatchEvent(new MouseEvent("click", { ...baseInit, buttons: 0, detail: 1 }));
          } catch (e) {
            if (typeof clickTarget.click === "function") {
              clickTarget.click();
            }
          }
          return targetInfo;
        }
        /**
         * Structural guard: detect submenu trigger items (e.g. "Thinking level ▶")
         */
        isSubmenuTrigger(item) {
          if (!item) return false;
          const hasPopup = item.getAttribute("aria-haspopup");
          if (hasPopup === "true" || hasPopup === "menu") return true;
          if (item.hasAttribute("aria-controls")) return true;
          if (item.getAttribute("value") === "thinking_level") return true;
          if (item.classList.contains("mat-mdc-menu-item-submenu-trigger")) return true;
          if (item.querySelector(
            'mat-icon[fonticon="arrow_right"], mat-icon[data-mat-icon-name="arrow_right"], mat-icon[fonticon="chevron_right"], mat-icon[data-mat-icon-name="chevron_right"]'
          )) {
            return true;
          }
          return false;
        }
        /**
         * Structural guard: detect locked/upsell/disabled items (e.g. "4 Carbon" with lock icon)
         */
        isLockedOrDisabledItem(item) {
          if (!item) return true;
          if (item.disabled || item.getAttribute("aria-disabled") === "true") return true;
          const modeId = (item.getAttribute("data-mode-id") || "").toLowerCase();
          if (modeId.startsWith("upsell_")) return true;
          if (item.querySelector(
            'mat-icon[fonticon="lock"], mat-icon[data-mat-icon-name="lock"], mat-icon[fonticon="lock_outline"], mat-icon[data-mat-icon-name="lock_outline"]'
          )) {
            return true;
          }
          return false;
        }
        /**
         * Check whether an item lives inside a nested thinking submenu
         */
        isInsideThinkingSubmenu(item) {
          if (!item) return false;
          if (item.closest(".submenu-container")) return true;
          const parentMenu = item.closest('gem-menu[id], [role="menu"][id]');
          if (parentMenu && parentMenu.id) {
            const controller = document.querySelector(`[aria-controls="${CSS.escape(parentMenu.id)}"]`);
            if (controller && (controller.getAttribute("value") === "thinking_level" || controller.closest('[data-test-id="gem-mode-menu"]'))) {
              return true;
            }
          }
          return false;
        }
        /**
         * Extract clean label & sublabel from a Gemini menu item
         */
        extractItemLabels(item) {
          const labelEl = item.querySelector(".label, .mode-title, .title, .gds-mode-title");
          const sublabelEl = item.querySelector(".sublabel, .mode-description, .description");
          const label = labelEl ? this.cleanText(labelEl) : "";
          const sublabel = sublabelEl ? this.cleanText(sublabelEl) : "";
          if (label) {
            return { label, sublabel };
          }
          const clone = item.cloneNode(true);
          clone.querySelectorAll(".tv-model-star-btn, mat-icon, gem-icon").forEach((el) => el.remove());
          const lines = (clone.textContent || "").split("\n").map((s) => s.trim()).filter(Boolean);
          return {
            label: lines[0] || "",
            sublabel: lines[1] || ""
          };
        }
        /**
         * Build lowercase matching tokens so trigger pill ("Neon", "Hydrogen", "Auto") matches saved locks
         */
        buildMatchTokens(label, sublabel) {
          const tokens = /* @__PURE__ */ new Set();
          const add = (str) => {
            const clean = (str || "").toLowerCase().trim();
            if (!clean || clean.length < 2) return;
            tokens.add(clean);
            const noVersion = clean.replace(/^(?:gemini\s+)?\d+(?:\.\d+)?\s+/i, "").trim();
            if (noVersion && noVersion.length >= 2) {
              tokens.add(noVersion);
            }
            const noGemini = clean.replace(/^gemini\s+/i, "").trim();
            if (noGemini && noGemini.length >= 2) {
              tokens.add(noGemini);
            }
          };
          add(label);
          if (sublabel && sublabel.split(/\s+/).length <= 3 && sublabel.length <= 28) {
            add(sublabel);
          }
          return Array.from(tokens);
        }
        slugify(text) {
          return (text || "").toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-").replace(/^-+|-+$/g, "");
        }
        /**
         * Legacy keyword normalizer (used only as compatibility fallback)
         */
        normalizeLegacyModelId(text) {
          const lower = (text || "").toLowerCase();
          if (lower.includes("lite")) return "lite";
          if (lower.includes("pro") && !lower.includes("flash")) return "pro";
          if (lower.includes("flash")) return "flash";
          return null;
        }
        /**
         * Normalize thinking level string ('low', 'medium', 'high')
         */
        normalizeThinkingLevel(text) {
          const lower = (text || "").toLowerCase().trim();
          if (!lower) return null;
          if (/^low\b/i.test(lower) || lower === "low" || lower === "\u4F4E" || lower.includes("fast and efficient") || lower.includes("quick and efficient") || lower.includes("\u5FEB\u901F\u9AD8\u6548")) {
            return "low";
          }
          if (/^medium\b/i.test(lower) || lower === "medium" || lower === "\u4E2D" || lower.includes("balanced depth") || lower.includes("\u5747\u8861\u6DF1\u5EA6")) {
            return "medium";
          }
          if (/^high\b/i.test(lower) || lower === "high" || lower === "\u9AD8" || lower.includes("extra thorough") || lower.includes("\u6DF1\u5EA6\u601D\u8003")) {
            return "high";
          }
          return null;
        }
        /**
         * Identify whether a selectable leaf menu item is a main model or thinking option.
         * Submenu triggers ("Thinking level ▶") and locked upsell items return null.
         */
        identifyMenuItem(item) {
          if (!item) return null;
          if (this.isSubmenuTrigger(item) || this.isLockedOrDisabledItem(item)) {
            return null;
          }
          const { label, sublabel } = this.extractItemLabels(item);
          if (this.isInsideThinkingSubmenu(item)) {
            const levelId = this.normalizeThinkingLevel(label) || this.normalizeThinkingLevel(sublabel);
            if (!levelId) return null;
            const displayName = label || levelId.charAt(0).toUpperCase() + levelId.slice(1);
            return {
              type: "thinking",
              id: levelId,
              name: displayName,
              tooltipName: displayName,
              tokens: [levelId, displayName.toLowerCase()]
            };
          }
          const hasSwitch = !!item.querySelector('mat-slide-toggle, [role="switch"], input[type="checkbox"], .mdc-switch');
          if (hasSwitch) {
            return {
              type: "thinking",
              id: "thinking",
              name: label || "Extended thinking",
              tooltipName: label || "Extended thinking",
              tokens: ["thinking"]
            };
          }
          const modeIdAttr = item.getAttribute("data-mode-id");
          const inMainModeMenu = !!item.closest('gem-menu[data-test-id="gem-mode-menu"], [data-test-id="bard-mode-desktop-gem-menu"]');
          if (modeIdAttr || inMainModeMenu) {
            if (!label && !sublabel) return null;
            const conciseSublabel = sublabel && sublabel.split(/\s+/).length <= 3 && sublabel.length <= 24 ? sublabel : "";
            const displayName = conciseSublabel || label;
            const tooltipName = conciseSublabel && label && conciseSublabel.toLowerCase() !== label.toLowerCase() ? `${label} \xB7 ${conciseSublabel}` : displayName;
            const id = modeIdAttr || this.slugify(displayName);
            const tokens = this.buildMatchTokens(label, sublabel);
            return {
              type: "model",
              id,
              name: displayName,
              tooltipName,
              tokens
            };
          }
          const standaloneLevel = this.normalizeThinkingLevel(label);
          if (standaloneLevel) {
            const displayName = label || standaloneLevel.charAt(0).toUpperCase() + standaloneLevel.slice(1);
            return {
              type: "thinking",
              id: standaloneLevel,
              name: displayName,
              tooltipName: displayName,
              tokens: [standaloneLevel, displayName.toLowerCase()]
            };
          }
          const legacyId = this.normalizeLegacyModelId(`${label} ${sublabel}`);
          if (legacyId) {
            const displayName = label || legacyId.toUpperCase();
            return {
              type: "model",
              id: legacyId,
              name: displayName,
              tooltipName: displayName,
              tokens: this.buildMatchTokens(label, sublabel)
            };
          }
          return null;
        }
        /**
         * Check whether a parsed menu item matches the currently locked model config
         */
        doesItemMatchLockedModel(typeInfo) {
          if (!typeInfo || typeInfo.type !== "model" || !this.config.lockedModel) {
            return false;
          }
          if (typeInfo.id === this.config.lockedModel) {
            return true;
          }
          const lockedLower = String(this.config.lockedModel).toLowerCase();
          if (lockedLower === "flash" || lockedLower === "pro" || lockedLower === "lite") {
            const combined = `${typeInfo.name} ${(typeInfo.tokens || []).join(" ")}`.toLowerCase();
            return this.normalizeLegacyModelId(combined) === lockedLower;
          }
          const lockedNameLower = (this.config.lockedModelName || "").toLowerCase().trim();
          if (lockedNameLower && typeInfo.name.toLowerCase().trim() === lockedNameLower) {
            return true;
          }
          return false;
        }
        /**
         * Handle user clicking a star icon
         */
        async handleStarClick(typeInfo) {
          if (typeInfo.type === "model") {
            if (this.doesItemMatchLockedModel(typeInfo)) {
              this.config.lockedModel = null;
              this.config.lockedModelName = null;
              this.config.lockedModelTokens = [];
            } else {
              this.config.lockedModel = typeInfo.id;
              this.config.lockedModelName = typeInfo.name;
              this.config.lockedModelTokens = typeInfo.tokens || [];
            }
          } else if (typeInfo.type === "thinking") {
            if (typeInfo.id === "thinking") {
              this.config.lockedThinking = !this.config.lockedThinking;
              this.config.lockedThinkingName = this.config.lockedThinking ? "Extended thinking" : null;
            } else {
              if (this.config.lockedThinking === typeInfo.id) {
                this.config.lockedThinking = null;
                this.config.lockedThinkingName = null;
              } else {
                this.config.lockedThinking = typeInfo.id;
                this.config.lockedThinkingName = typeInfo.name;
              }
            }
          }
          await this.saveConfig(this.config);
          this.updateAllOpenStars();
        }
        /**
         * Update active state of star buttons across all open menus
         */
        updateAllOpenStars() {
          document.querySelectorAll(".tv-model-star-btn").forEach((btn) => {
            const parentItem = btn.closest('gem-menu-item, [data-mode-id], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], button.mat-mdc-menu-item, .mode-item');
            if (parentItem) {
              this.updateStarState(parentItem);
            }
          });
        }
        /**
         * Refresh visual state of a star button in a menu item
         */
        updateStarState(item, precomputedInfo = null) {
          const starBtn = item.querySelector(":scope > .tv-model-star-btn");
          if (!starBtn) return;
          const info = precomputedInfo || {
            type: starBtn.dataset.itemType,
            id: starBtn.dataset.itemId,
            name: starBtn.dataset.itemName || starBtn.dataset.itemId,
            tooltipName: starBtn.dataset.tooltipName || starBtn.dataset.itemName || starBtn.dataset.itemId,
            tokens: this.safeParseJson(starBtn.dataset.matchTokens, [])
          };
          let isActive = false;
          if (info.type === "model") {
            isActive = this.doesItemMatchLockedModel(info);
          } else if (info.type === "thinking") {
            if (info.id === "thinking") {
              isActive = this.config.lockedThinking === true;
            } else {
              isActive = this.config.lockedThinking === info.id;
            }
          }
          if (isActive) {
            starBtn.classList.add("active");
            starBtn.title = `\u5DF2\u9396\u5B9A\u70BA\u9810\u8A2D\u504F\u597D (${info.tooltipName})`;
          } else {
            starBtn.classList.remove("active");
            starBtn.title = `\u9EDE\u64CA\u9396\u5B9A\u70BA\u9810\u8A2D\u504F\u597D (${info.tooltipName})`;
          }
        }
        // ==========================================
        // 3. Robust DOM Probing & Trigger State
        // ==========================================
        cleanText(el) {
          if (!el) return "";
          const raw = el.innerText || el.textContent || "";
          return raw.replace(/\b(expand_more|expand_less|arrow_drop_down|arrow_drop_up|arrow_right|chevron_right|keyboard_arrow_down|keyboard_arrow_up|chevron_down|chevron_up|more_vert|mic|tune|check|done|lock|lock_outline)\b/gi, "").replace(/[\n\r\t]+/g, " ").trim();
        }
        /**
         * Decode current data-mode-id embedded in trigger button's jslog BardVeMetadataKey (if present)
         */
        extractModeIdFromJslog(el) {
          if (!el) return null;
          try {
            const jslog = el.getAttribute("jslog") || "";
            const match = jslog.match(/BardVeMetadataKey:([A-Za-z0-9+/=_-]+)/);
            if (!match || !match[1]) return null;
            const decoded = atob(match[1].replace(/-/g, "+").replace(/_/g, "/"));
            const parsed = JSON.parse(decoded);
            const findHex = (node) => {
              if (typeof node === "string" && /^[a-f0-9]{12,32}$/i.test(node)) return node;
              if (Array.isArray(node)) {
                for (const child of node) {
                  const res = findHex(child);
                  if (res) return res;
                }
              }
              return null;
            };
            return findHex(parsed);
          } catch {
            return null;
          }
        }
        /**
         * Find Gemini's model trigger dropdown button in DOM
         */
        getModelTriggerButton() {
          const directSelectors = [
            'button[data-test-id="bard-mode-menu-button"]',
            '[data-test-id="bard-mode-menu-button"]',
            "button.input-area-switch",
            'button[data-test-id="model-selector"]',
            '[data-test-id="model-selector"]',
            "bard-mode-switcher button",
            '[class*="mode-switcher"] button',
            '[class*="model-selector"] button',
            "button.mode-pill",
            'button[data-test-id*="model"]'
          ];
          for (const sel of directSelectors) {
            const el = document.querySelector(sel);
            if (el) {
              const btn = el.closest("button") || el;
              if (this.isRealModelButton(btn)) {
                return btn;
              }
            }
          }
          const inputArea = document.querySelector('[role="textbox"], rich-textarea, textarea');
          if (inputArea) {
            const chatContainer = inputArea.closest(
              '.input-area-container, .input-wrapper, [class*="input-area"], [class*="chat-input"], form, main'
            ) || inputArea.parentElement?.parentElement?.parentElement;
            if (chatContainer) {
              const buttons = chatContainer.querySelectorAll('button, [role="button"]');
              for (const btn of buttons) {
                const realBtn = btn.closest("button") || btn;
                if (this.isRealModelButton(realBtn)) {
                  return realBtn;
                }
              }
            }
          }
          return null;
        }
        /**
         * Validate if a button is genuinely the Gemini model trigger button
         */
        isRealModelButton(btn) {
          if (!btn || !(btn instanceof Element)) return false;
          if (btn.closest('nav, aside, mat-sidenav, bard-sidenav, .sidebar, [role="navigation"], .conversation-container')) {
            return false;
          }
          if (btn.id === "thoughtful-voice-btn" || btn.id === "ai-screen-recorder-btn" || btn.id === "ai-pause-btn" || btn.closest(".tv-model-star-btn")) {
            return false;
          }
          if (btn.closest('.speech_dictation_mic_button, [class*="mic-button"], .send-button, .upload-card-button')) {
            return false;
          }
          const testId = btn.getAttribute("data-test-id") || "";
          if (testId === "bard-mode-menu-button" || testId === "model-selector") {
            return true;
          }
          if (btn.classList.contains("input-area-switch") || btn.querySelector('.picker-primary-text, [data-test-id="logo-pill-label-container"]')) {
            return true;
          }
          const cleaned = this.cleanText(btn).toLowerCase();
          const aria = (btn.getAttribute("aria-label") || "").toLowerCase();
          const textAndAria = `${cleaned} ${aria}`;
          const hasMenuPopup = btn.getAttribute("aria-haspopup") === "menu" || btn.getAttribute("aria-haspopup") === "true" || btn.classList.contains("mat-mdc-menu-trigger");
          return hasMenuPopup && (textAndAria.includes("mode picker") || textAndAria.includes("model") || textAndAria.includes("mode") || textAndAria.includes("gemini") || textAndAria.includes("\u6A21\u578B") || textAndAria.includes("pro") || textAndAria.includes("flash") || textAndAria.includes("lite"));
        }
        /**
         * Read current active model & thinking level directly from the trigger button pill
         */
        getTriggerState() {
          const triggerBtn = this.getModelTriggerButton();
          if (!triggerBtn) return null;
          const modeId = this.extractModeIdFromJslog(triggerBtn);
          const primaryEl = triggerBtn.querySelector(".picker-primary-text");
          const secondaryEl = triggerBtn.querySelector(".picker-secondary-text");
          const primaryText = primaryEl ? this.cleanText(primaryEl) : this.cleanText(triggerBtn);
          const secondaryText = secondaryEl ? this.cleanText(secondaryEl) : "";
          const ariaLabel = (triggerBtn.getAttribute("aria-label") || "").trim();
          let thinkingLevel = this.normalizeThinkingLevel(secondaryText);
          if (!thinkingLevel && ariaLabel) {
            const tailMatch = ariaLabel.match(/\b(low|medium|high)\s*$/i);
            if (tailMatch) {
              thinkingLevel = tailMatch[1].toLowerCase();
            }
          }
          this.runtimeState.mainModelId = modeId;
          this.runtimeState.mainModelText = primaryText;
          if (thinkingLevel) {
            this.runtimeState.thinkingLevel = thinkingLevel;
            this.runtimeState.thinkingActive = true;
          }
          return { triggerBtn, modeId, primaryText, secondaryText, thinkingLevel, ariaLabel };
        }
        /**
         * Validate if an overlay/menu container is genuinely the Gemini model dropdown menu
         */
        isRealModelMenuPanel(panel) {
          if (!panel || !(panel instanceof Element)) return false;
          if (panel.matches('[data-test-id="gem-mode-menu"], [data-test-id="bard-mode-desktop-gem-menu"]') || panel.querySelector('[data-test-id="gem-mode-menu"], [data-mode-id], [value="thinking_level"]')) {
            return true;
          }
          if (panel.closest(".submenu-container") || panel.querySelector(".submenu-container")) {
            const text2 = (panel.textContent || "").toLowerCase();
            if (text2.includes("low") && text2.includes("high")) return true;
          }
          const text = (panel.textContent || "").toLowerCase();
          if (text.includes("share conversation") || text.includes("delete") || text.includes("rename") || text.includes("pin")) {
            return false;
          }
          if (panel.querySelector(".mode-title")) {
            return true;
          }
          return text.includes("pro") || text.includes("flash") || text.includes("thinking") || text.includes("\u601D\u8003");
        }
        /**
         * Get currently open active main model menu panel in DOM
         */
        getActiveModelMenuPanel() {
          const directMenu = document.querySelector('gem-menu[data-test-id="gem-mode-menu"][data-visible="true"], [data-test-id="bard-mode-desktop-gem-menu"]');
          if (directMenu && directMenu.isConnected && directMenu.getBoundingClientRect().height > 0) {
            return directMenu;
          }
          const panels = document.querySelectorAll(
            '.cdk-overlay-pane, [role="menu"], .mat-mdc-menu-panel, mat-action-list.gds-mode-switch-menu-list'
          );
          for (const panel of panels) {
            if (panel.closest(".submenu-container")) continue;
            if (this.isRealModelMenuPanel(panel) && panel.isConnected && panel.getBoundingClientRect().height > 0) {
              return panel;
            }
          }
          return null;
        }
        /**
         * Locate a matching main model item inside a menu panel
         */
        findModelElement(menuPanel) {
          if (!menuPanel || !this.config.lockedModel) return null;
          const allItems = menuPanel.querySelectorAll(
            'gem-menu-item, [data-mode-id], [role="menuitemradio"], [role="menuitem"], button.mat-mdc-menu-item, button.bard-mode-list-button, .mode-item'
          );
          for (const item of allItems) {
            const typeInfo = this.identifyMenuItem(item);
            if (typeInfo && typeInfo.type === "model" && this.doesItemMatchLockedModel(typeInfo)) {
              return { item, typeInfo };
            }
          }
          return null;
        }
        /**
         * Locate the "Thinking level ▶" submenu trigger inside the main model menu
         */
        findThinkingSubmenuTrigger(menuPanel) {
          if (!menuPanel) return null;
          const direct = menuPanel.querySelector('gem-menu-item[value="thinking_level"], [value="thinking_level"]');
          if (direct) return direct;
          const triggers = menuPanel.querySelectorAll('gem-menu-item[aria-haspopup="true"], [role="menuitem"][aria-haspopup="true"], [role="menuitem"][aria-haspopup="menu"]');
          for (const el of triggers) {
            const text = (el.textContent || "").toLowerCase();
            if (text.includes("thinking") || text.includes("\u601D\u8003") || text.includes("effort")) {
              return el;
            }
          }
          return null;
        }
        /**
         * Resolve the submenu <gem-menu> controlled by a submenu trigger
         */
        getControlledSubmenu(trigger, menuPanel) {
          if (!trigger) return null;
          const controlsId = trigger.getAttribute("aria-controls");
          if (controlsId) {
            const controlled = document.getElementById(controlsId);
            if (controlled) return controlled;
          }
          return menuPanel?.querySelector('.submenu-container gem-menu, .submenu-container [role="menu"]') || null;
        }
        /**
         * Check whether a submenu element is currently visible and ready for interaction
         */
        isSubmenuVisible(submenu) {
          if (!submenu || !submenu.isConnected) return false;
          const container = submenu.closest(".submenu-container");
          if (container) {
            const containerStyle = window.getComputedStyle(container);
            if (containerStyle.display === "none" || containerStyle.visibility === "hidden") {
              return false;
            }
          }
          if (submenu.getAttribute("data-visible") === "false") return false;
          return this.isElementInteractable(submenu);
        }
        /**
         * Open the nested Thinking Level submenu reliably:
         * 1. Wait for trigger rect to stabilize, hover and dwell (handles hover-intent delay)
         * 2. Re-dwell once if site is still hydrating
         * 3. Only fall back to click or ArrowRight separately so they don't toggle open->closed
         * 4. Once visible, wait for the submenu's bounding box to stop moving before returning
         */
        async openThinkingSubmenu(trigger, menuPanel, maxWaitMs = 2e3) {
          if (!trigger) return null;
          let submenu = this.getControlledSubmenu(trigger, menuPanel);
          if (this.isSubmenuVisible(submenu)) {
            await this.waitForRectStable(submenu, { timeoutMs: 600, settleMs: 60 });
            return submenu;
          }
          await this.waitForRectStable(trigger, { timeoutMs: 700, settleMs: 60 });
          await this.hoverAndDwell(trigger, 280);
          const start = Date.now();
          let retriedHover = false;
          let triedClickFallback = false;
          let triedKeyFallback = false;
          while (Date.now() - start < maxWaitMs) {
            submenu = this.getControlledSubmenu(trigger, menuPanel);
            if (this.isSubmenuVisible(submenu)) {
              await this.waitForRectStable(submenu, { timeoutMs: 700, settleMs: 65 });
              return submenu;
            }
            const elapsed = Date.now() - start;
            if (!retriedHover && elapsed > 380) {
              retriedHover = true;
              await this.hoverAndDwell(trigger, 260);
              continue;
            }
            if (!triedClickFallback && elapsed > 860) {
              triedClickFallback = true;
              this.log("[Submenu] Hover did not open submenu yet; trying calibrated click fallback...");
              this.clickElementLeftBiased(trigger);
              await this.delay(220);
              continue;
            }
            if (!triedKeyFallback && elapsed > 1300) {
              triedKeyFallback = true;
              this.log("[Submenu] Trying ArrowRight keyboard fallback...");
              trigger.focus?.();
              trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", code: "ArrowRight", keyCode: 39, bubbles: true }));
              await this.delay(200);
              continue;
            }
            await this.delay(55);
          }
          submenu = this.getControlledSubmenu(trigger, menuPanel);
          return this.isSubmenuVisible(submenu) ? submenu : null;
        }
        /**
         * Zero-coordinate keyboard selection inside an open Thinking submenu
         */
        async selectThinkingItemByKeyboard(submenuTrigger, submenu, targetItem) {
          if (!targetItem || !targetItem.isConnected) return false;
          const focusable = targetItem.matches('button, [tabindex], [role^="menuitem"]') ? targetItem : targetItem.querySelector('button, [tabindex], [role^="menuitem"]') || targetItem;
          if (!this.isSubmenuVisible(submenu) && submenuTrigger?.isConnected) {
            submenuTrigger.focus?.();
            submenuTrigger.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", code: "ArrowRight", keyCode: 39, bubbles: true }));
            await this.delay(180);
          }
          focusable.focus?.();
          await this.delay(80);
          if (document.activeElement !== focusable && !targetItem.contains(document.activeElement) && submenu?.isConnected) {
            for (let i = 0; i < 6; i++) {
              const active = document.activeElement || submenu;
              active.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", code: "ArrowDown", keyCode: 40, bubbles: true }));
              await this.delay(60);
              if (document.activeElement === focusable || targetItem.contains(document.activeElement)) {
                break;
              }
            }
          }
          const keyTarget = document.activeElement && (document.activeElement === targetItem || targetItem.contains(document.activeElement)) ? document.activeElement : focusable;
          const fireKey = (key, code, keyCode) => {
            const init = { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true, composed: true };
            keyTarget.dispatchEvent(new KeyboardEvent("keydown", init));
            keyTarget.dispatchEvent(new KeyboardEvent("keypress", init));
            keyTarget.dispatchEvent(new KeyboardEvent("keyup", init));
          };
          fireKey("Enter", "Enter", 13);
          await this.delay(140);
          if (this.getActiveModelMenuPanel() && targetItem.isConnected && !this.isItemChecked(targetItem)) {
            fireKey(" ", "Space", 32);
          }
          return true;
        }
        /**
         * Select a Thinking Level inside the nested submenu with tiered strategies:
         * - Attempt 1: Rect-stabilized + elementFromPoint-verified hover & single click
         * - Attempt 2: Extended settle + host-targeted single click
         * - Attempt 3: Zero-coordinate keyboard navigation (ArrowRight -> focus -> Enter/Space)
         */
        async alignSubmenuThinkingLevel(targetLevel, maxAttempts = 3) {
          for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            const preCheck = this.getTriggerState();
            if (typeof targetLevel === "string" && preCheck?.thinkingLevel === targetLevel) {
              this.runtimeState.thinkingLevel = targetLevel;
              this.runtimeState.thinkingActive = true;
              await this.closeMenuCleanly();
              return { status: "already_aligned", switched: false, verified: true };
            }
            const mainMenu = await this.openDropdownMenu(2500);
            if (!mainMenu) {
              this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: failed to open main model menu.`);
              await this.delay(220);
              continue;
            }
            await this.waitForRectStable(mainMenu, { timeoutMs: 700, settleMs: 60 });
            const submenuTrigger = this.findThinkingSubmenuTrigger(mainMenu);
            if (!submenuTrigger) {
              return { status: "no_submenu_trigger", mainMenu, switched: false, verified: false };
            }
            if (targetLevel === true) {
              this.warn("[Cycle 2] Clearing legacy boolean thinking lock on 3-tier Thinking level menu.");
              await this.saveConfig({ lockedThinking: null, lockedThinkingName: null });
              await this.closeMenuCleanly();
              return { status: "cleared_legacy", switched: false, verified: true };
            }
            let submenu = await this.openThinkingSubmenu(submenuTrigger, mainMenu, 2e3);
            if (!submenu || !this.isSubmenuVisible(submenu)) {
              this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: thinking submenu did not become visible. Retrying...`);
              await this.closeMenuCleanly();
              await this.delay(260);
              continue;
            }
            let targetItem = this.findThinkingElement(submenu, targetLevel);
            if (!targetItem) {
              await this.delay(180);
              submenu = this.getControlledSubmenu(submenuTrigger, mainMenu);
              targetItem = this.findThinkingElement(submenu || mainMenu, targetLevel);
            }
            if (!targetItem) {
              this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: thinking item '${targetLevel}' not found in submenu.`);
              await this.closeMenuCleanly();
              await this.delay(240);
              continue;
            }
            if (this.isItemChecked(targetItem)) {
              this.log(`[Cycle 2] Submenu item '${targetLevel}' is already checked.`);
              await this.closeMenuCleanly();
              this.runtimeState.thinkingLevel = targetLevel;
              this.runtimeState.thinkingActive = true;
              return { status: "already_aligned", switched: false, verified: true };
            }
            await this.waitForRectStable(targetItem, { timeoutMs: 800, settleMs: 65 });
            if (attempt < maxAttempts) {
              const dwellMs = attempt === 1 ? 220 : 340;
              this.log(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: hovering (${dwellMs}ms) then calibrated click on '${targetLevel}'...`);
              await this.hoverAndDwell(targetItem, dwellMs);
              if (!targetItem.isConnected || !this.isSubmenuVisible(submenu)) {
                this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: submenu closed during hover dwell. Retrying...`);
                await this.closeMenuCleanly();
                await this.delay(220);
                continue;
              }
              await this.waitForRectStable(targetItem, { timeoutMs: 350, settleMs: 50 });
              const clickRes = this.clickElementLeftBiased(targetItem, { preferHost: attempt === 2 });
              this.log(
                `[Cycle 2] Attempt ${attempt}/${maxAttempts} click at (${Math.round(clickRes.clientX || 0)}, ${Math.round(clickRes.clientY || 0)}) hitVerified=${clickRes.hitVerified} top=${this.describeElement(clickRes.actualTopEl)}`
              );
            } else {
              this.log(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: using zero-coordinate keyboard route for '${targetLevel}'...`);
              await this.selectThinkingItemByKeyboard(submenuTrigger, submenu, targetItem);
            }
            const verifyStart = Date.now();
            let verified = false;
            let closedNaturally = false;
            while (Date.now() - verifyStart < 1100) {
              const liveState = this.getTriggerState();
              if (liveState?.thinkingLevel === targetLevel) {
                verified = true;
                break;
              }
              if (!this.getActiveModelMenuPanel()) {
                closedNaturally = true;
                await this.delay(240);
                const afterCloseState = this.getTriggerState();
                if (afterCloseState?.thinkingLevel === targetLevel) {
                  verified = true;
                } else if (!afterCloseState?.secondaryText && !afterCloseState?.thinkingLevel) {
                  verified = true;
                }
                break;
              }
              if (targetItem.isConnected && this.isItemChecked(targetItem)) {
                verified = true;
                break;
              }
              await this.delay(60);
            }
            if (verified) {
              this.log(`[Cycle 2] Verified thinking level '${targetLevel}' on attempt ${attempt}.`);
              await this.closeMenuCleanly();
              this.runtimeState.thinkingLevel = targetLevel;
              this.runtimeState.thinkingActive = true;
              return { status: "switched", switched: true, verified: true };
            }
            this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts} did not confirm thinking level '${targetLevel}' (closedNaturally=${closedNaturally}). Retrying...`);
            await this.closeMenuCleanly();
            await this.delay(280);
          }
          return { status: "failed", switched: false, verified: false };
        }
        /**
         * Locate a thinking level or legacy switch inside a menu or submenu container
         */
        findThinkingElement(container, targetLevel = null) {
          if (!container) return null;
          const allItems = container.querySelectorAll(
            'gem-menu-item, [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], button.mat-mdc-menu-item, .mode-item'
          );
          for (const item of allItems) {
            const typeInfo = this.identifyMenuItem(item);
            if (typeInfo && typeInfo.type === "thinking") {
              if (!targetLevel || targetLevel === true || targetLevel === "thinking") {
                return item;
              }
              if (typeInfo.id === targetLevel) {
                return item;
              }
            }
          }
          return null;
        }
        /**
         * Check whether a menu item or thinking switch is currently ON / selected
         */
        isItemChecked(item) {
          if (!item) return false;
          if (item.getAttribute("aria-checked") === "true" || item.getAttribute("aria-selected") === "true") {
            return true;
          }
          if (item.classList.contains("selected") || item.classList.contains("checked")) {
            return true;
          }
          const switchEl = item.querySelector('mat-slide-toggle, [role="switch"], .mdc-switch, input[type="checkbox"]');
          if (switchEl) {
            if (switchEl.getAttribute("aria-checked") === "true") return true;
            if (switchEl.classList.contains("mat-mdc-slide-toggle-checked") || switchEl.classList.contains("mdc-switch--selected") || switchEl.classList.contains("mat-checked")) return true;
            const input = switchEl.querySelector("input") || (switchEl.tagName === "INPUT" ? switchEl : null);
            if (input && input.checked) return true;
          }
          const icons = item.querySelectorAll('mat-icon, i, [role="img"], svg');
          for (const icon of icons) {
            if (icon.closest(".tv-model-star-btn")) continue;
            const iconName = (icon.getAttribute("data-mat-icon-name") || icon.getAttribute("fonticon") || icon.textContent || "").trim().toLowerCase();
            if (iconName === "check" || iconName === "done") return true;
          }
          const text = (item.innerText || item.textContent || "").trim();
          if (/^[\u2713\u2714\u2705]/.test(text)) {
            return true;
          }
          return false;
        }
        getClickableThinkingTarget(thinkingItem) {
          if (!thinkingItem) return null;
          const switchEl = thinkingItem.querySelector('button[role="switch"], [role="switch"], mat-slide-toggle button, mat-slide-toggle, .mdc-switch, input[type="checkbox"]');
          return switchEl || thinkingItem;
        }
        /**
         * Open Gemini model dropdown menu reliably with active confirmation & retry
         */
        async openDropdownMenu(maxWaitMs = 2500) {
          const start = Date.now();
          let attempts = 0;
          while (Date.now() - start < maxWaitMs) {
            attempts++;
            const existingPanel = this.getActiveModelMenuPanel();
            if (existingPanel && existingPanel.children.length > 0) {
              await this.delay(100);
              return existingPanel;
            }
            const triggerBtn = this.getModelTriggerButton();
            if (triggerBtn && !triggerBtn.disabled) {
              this.log(`[OpenMenu] Attempt ${attempts}: clicking trigger button...`);
              const realBtn = triggerBtn.closest("button") || triggerBtn;
              realBtn.click();
              const pollStart = Date.now();
              while (Date.now() - pollStart < 350) {
                const panel = this.getActiveModelMenuPanel();
                if (panel && panel.children.length > 0) {
                  await this.delay(100);
                  return panel;
                }
                await this.delay(40);
              }
            } else {
              await this.delay(100);
            }
          }
          this.warn("[OpenMenu] Failed to open menu within timeout:", maxWaitMs);
          return null;
        }
        async waitForMenuToClose(timeoutMs = 1500) {
          const start = Date.now();
          while (Date.now() - start < timeoutMs) {
            if (!this.getActiveModelMenuPanel()) {
              return true;
            }
            await this.delay(40);
          }
          return false;
        }
        async closeMenuCleanly() {
          if (!this.getActiveModelMenuPanel()) return;
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, bubbles: true }));
          await this.waitForMenuToClose(600);
        }
        // ==========================================
        // 4. State Verification & 0-Delay Gate
        // ==========================================
        /**
         * Check whether the trigger pill currently matches this.config.lockedModel
         */
        isModelCurrentlyActive(triggerState) {
          if (!this.config.lockedModel) return true;
          if (!triggerState) return false;
          const lockedId = String(this.config.lockedModel);
          const isHexModeId = /^[a-f0-9]{12,32}$/i.test(lockedId);
          if (triggerState.modeId && isHexModeId) {
            return triggerState.modeId === lockedId;
          }
          const primaryLower = (triggerState.primaryText || "").toLowerCase().trim();
          const ariaLower = (triggerState.ariaLabel || "").toLowerCase();
          if (primaryLower) {
            const tokens = this.config.lockedModelTokens || [];
            if (tokens.some((t) => t === primaryLower || primaryLower.includes(t) || t.includes(primaryLower))) {
              return true;
            }
            const nameLower = (this.config.lockedModelName || "").toLowerCase().trim();
            if (nameLower && (nameLower === primaryLower || nameLower.includes(primaryLower) || primaryLower.includes(nameLower))) {
              return true;
            }
            if (this.normalizeLegacyModelId(primaryLower) === lockedId.toLowerCase()) {
              return true;
            }
          }
          if (ariaLower && this.config.lockedModelTokens?.length) {
            if (this.config.lockedModelTokens.some((t) => t.length >= 3 && ariaLower.includes(t))) {
              return true;
            }
          }
          return false;
        }
        /**
         * Check if active page state is fully aligned with user lock preferences
         */
        isStateSynced() {
          const hasModelLock = !!this.config.lockedModel;
          const hasThinkingLock = !!this.config.lockedThinking;
          if (!hasModelLock && !hasThinkingLock) {
            return true;
          }
          const triggerState = this.getTriggerState();
          if (!triggerState) {
            return this.runtimeState.isSynced;
          }
          if (hasModelLock && !this.isModelCurrentlyActive(triggerState)) {
            this.runtimeState.isSynced = false;
            return false;
          }
          if (hasThinkingLock) {
            const currentModelKey = triggerState.modeId || triggerState.primaryText || "unknown";
            if (this.runtimeState.thinkingUnsupportedFor === currentModelKey) {
              this.runtimeState.isSynced = true;
              return true;
            }
            if (typeof this.config.lockedThinking === "string") {
              if (triggerState.thinkingLevel) {
                if (triggerState.thinkingLevel !== this.config.lockedThinking) {
                  this.runtimeState.isSynced = false;
                  return false;
                }
              } else if (this.runtimeState.thinkingLevel !== this.config.lockedThinking) {
                this.runtimeState.isSynced = false;
                return false;
              }
            } else {
              if (this.runtimeState.thinkingActive !== true) {
                this.runtimeState.isSynced = false;
                return false;
              }
            }
          }
          this.runtimeState.isSynced = true;
          return true;
        }
        needsInterception() {
          if (this.isBypassSend || this.isHandlingSend) return false;
          if (!this.config.lockedModel && !this.config.lockedThinking) return false;
          if (this.isSwitching) return true;
          return !this.isStateSynced();
        }
        // ==========================================
        // 4.5 Typing Activity Guard (Zero Typing Interruption)
        // ==========================================
        isChatInputNode(node) {
          if (!node || !(node instanceof Element)) return false;
          return node.getAttribute("role") === "textbox" || node.tagName === "TEXTAREA" || node.isContentEditable || !!node.closest('[role="textbox"], rich-textarea');
        }
        getChatInputElement() {
          return document.querySelector('rich-textarea [contenteditable="true"], [role="textbox"], textarea');
        }
        getChatInputText() {
          const el = this.getChatInputElement();
          if (!el) return "";
          const raw = el.tagName === "TEXTAREA" || el.tagName === "INPUT" ? el.value || "" : el.innerText || el.textContent || "";
          return raw.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
        }
        initTypingTracker() {
          const markTyping = (e) => {
            if (!this.isChatInputNode(e.target)) return;
            if (e.type === "keydown") {
              if (e.key === "Enter" || e.key === "Escape" || e.key === "Tab" || e.ctrlKey || e.metaKey || e.altKey) {
                return;
              }
            }
            this.lastTypingAt = Date.now();
            this.updateDeferredTypingStatus();
          };
          window.addEventListener("compositionstart", (e) => {
            if (this.isChatInputNode(e.target)) {
              this.isUserComposing = true;
              this.lastTypingAt = Date.now();
              this.updateDeferredTypingStatus();
            }
          }, true);
          window.addEventListener("compositionend", (e) => {
            if (this.isChatInputNode(e.target)) {
              this.isUserComposing = false;
              this.lastTypingAt = Date.now();
              this.updateDeferredTypingStatus();
            }
          }, true);
          window.addEventListener("input", markTyping, true);
          window.addEventListener("keydown", markTyping, true);
          window.addEventListener("paste", markTyping, true);
        }
        /**
         * Return true when the user is actively typing, composing IME, drafting text, or recording voice/screen
         */
        isUserTypingOrDrafting() {
          if (this.isUserComposing) return true;
          if (this.getChatInputText().length > 0) return true;
          if (Date.now() - this.lastTypingAt < 3500) return true;
          if (document.querySelector("#thoughtful-voice-btn.recording, #ai-screen-recorder-btn.recording")) return true;
          return false;
        }
        /**
         * Return true whenever proactively opening the dropdown would disturb the user
         */
        isUserActivelyTyping() {
          if (this.isUserTypingOrDrafting()) return true;
          if (this.getActiveModelMenuPanel()) return true;
          return false;
        }
        /**
         * Describe which locked model / thinking level is currently pending alignment
         */
        getPendingLockSummary() {
          const hasModelLock = !!this.config.lockedModel;
          const hasThinkingLock = !!this.config.lockedThinking;
          if (!hasModelLock && !hasThinkingLock) return null;
          const state = this.getTriggerState();
          if (!state) return null;
          const needModel = !!(hasModelLock && !this.isModelCurrentlyActive(state));
          const currentModelKey = state.modeId || state.primaryText || "unknown";
          let needThinking = false;
          if (hasThinkingLock && this.runtimeState.thinkingUnsupportedFor !== currentModelKey) {
            if (typeof this.config.lockedThinking === "string") {
              if (state.thinkingLevel) {
                needThinking = state.thinkingLevel !== this.config.lockedThinking;
              } else {
                needThinking = this.runtimeState.thinkingLevel !== this.config.lockedThinking;
              }
            } else {
              needThinking = this.runtimeState.thinkingActive !== true;
            }
          }
          if (!needModel && !needThinking) return null;
          const modelName = needModel ? this.formatPillModelName(this.config.lockedModelName, this.config.lockedModel) : this.formatPillModelName(state.primaryText);
          const thinkingLabel = needThinking ? this.formatThinkingLabel(this.config.lockedThinking) : null;
          return { needModel, needThinking, modelName, thinkingLabel };
        }
        /**
         * Keep a clear, non-intrusive HUD indicator visible while alignment is deferred for typing
         */
        updateDeferredTypingStatus() {
          if (this.isHandlingSend || this.isSwitching) return;
          const pending = this.getPendingLockSummary();
          if (!pending) {
            this.hasDeferredAlignment = false;
            if (this.isWaitingPillVisible) {
              this.hidePill();
            }
            return;
          }
          if (this.getActiveModelMenuPanel()) {
            if (this.isWaitingPillVisible) {
              this.hidePill();
            }
            return;
          }
          if (this.isUserTypingOrDrafting()) {
            this.hasDeferredAlignment = true;
            this.showPill({
              mode: "waiting",
              action: pending.needModel ? "\u7B49\u5F85\u4F60\u6253\u5B8C\u5B57 \xB7 \u767C\u9001\u6642\u5207\u63DB\u81F3" : "\u7B49\u5F85\u4F60\u6253\u5B8C\u5B57 \xB7 \u767C\u9001\u6642\u5207\u63DB\u601D\u8003",
              modelName: pending.modelName,
              thinkingLabel: pending.thinkingLabel
            });
            return;
          }
          if (this.isWaitingPillVisible) {
            this.hidePill();
          }
          if (this.hasDeferredAlignment) {
            this.hasDeferredAlignment = false;
            this.log("User cleared draft and went idle; running deferred background alignment...");
            this.ensureTargetModelSelected({ fromSend: false });
          }
        }
        /**
         * Periodically reconcile waiting pill visibility (e.g. when draft is cleared or user manually aligns model)
         */
        initWaitingStatusWatcher() {
          if (this.waitingStatusTimer) return;
          this.waitingStatusTimer = setInterval(() => {
            this.updateDeferredTypingStatus();
          }, 700);
        }
        // ==========================================
        // 5. Two-Cycle Multi-Level Switching Pipeline
        // ==========================================
        /**
         * Ensure target model (Cycle 1) and Thinking Level submenu (Cycle 2) are aligned.
         * When `fromSend` is false (proactive background check), aborts immediately if the user starts typing.
         */
        async ensureTargetModelSelected({ fromSend = false } = {}) {
          if (this.activeSwitchPromise) {
            return this.activeSwitchPromise;
          }
          const run = async () => {
            this.isSwitching = true;
            const result = {
              switchedModel: false,
              switchedThinking: false,
              thinkingFailed: false,
              modelMissing: false,
              missingModelLabel: null,
              abortedForTyping: false
            };
            try {
              if (!fromSend && this.isUserActivelyTyping()) {
                result.abortedForTyping = true;
                this.runtimeState.isSynced = false;
                this.log("Deferring proactive alignment until send (user is typing/composing).");
                return result;
              }
              this.log(`Executing model & thinking alignment pipeline (fromSend=${fromSend}). Config:`, this.config);
              const initialState = this.getTriggerState();
              const needMainSwitch = !!(this.config.lockedModel && !this.isModelCurrentlyActive(initialState));
              if (needMainSwitch) {
                if (!fromSend && this.isUserActivelyTyping()) {
                  result.abortedForTyping = true;
                  this.runtimeState.isSynced = false;
                  return result;
                }
                this.log(`[Cycle 1] Switching main model to ${this.config.lockedModelName || this.config.lockedModel}...`);
                const menuPanel = await this.openDropdownMenu(2e3);
                if (menuPanel) {
                  await this.waitForRectStable(menuPanel, { timeoutMs: 600, settleMs: 60 });
                  const match = this.findModelElement(menuPanel);
                  if (match) {
                    if (!this.isItemChecked(match.item)) {
                      this.log("[Cycle 1] Hovering & clicking target model item:", match.typeInfo.name);
                      await this.waitForRectStable(match.item, { timeoutMs: 600, settleMs: 60 });
                      await this.hoverAndDwell(match.item, 140);
                      this.clickElementLeftBiased(match.item);
                      await this.waitForMenuToClose(1500);
                      await this.delay(380);
                      this.runtimeState.thinkingUnsupportedFor = null;
                      result.switchedModel = true;
                    } else {
                      this.log("[Cycle 1] Target model already selected in menu.");
                      if (!this.config.lockedThinking) {
                        await this.closeMenuCleanly();
                      }
                    }
                  } else {
                    const staleLabel = this.formatPillModelName(this.config.lockedModelName, this.config.lockedModel) || String(this.config.lockedModel);
                    this.warn("[Cycle 1] Locked model not found in dropdown:", staleLabel);
                    result.modelMissing = true;
                    result.missingModelLabel = staleLabel;
                    const hasModernModes = menuPanel.querySelectorAll("[data-mode-id]").length > 0;
                    if (hasModernModes) {
                      this.warn(`[Cycle 1] Clearing obsolete lockedModel '${this.config.lockedModel}' so future sends won't misfire.`);
                      await this.saveConfig({
                        lockedModel: null,
                        lockedModelName: null,
                        lockedModelTokens: []
                      });
                    }
                    if (!this.config.lockedThinking) {
                      await this.closeMenuCleanly();
                    }
                  }
                }
              }
              if (this.config.lockedThinking) {
                if (!fromSend && this.isUserActivelyTyping()) {
                  result.abortedForTyping = true;
                  this.runtimeState.isSynced = false;
                  return result;
                }
                const postModelState = this.getTriggerState();
                const targetLevel = this.config.lockedThinking;
                if (typeof targetLevel === "string" && postModelState?.thinkingLevel === targetLevel) {
                  this.log(`[Cycle 2] Trigger pill already at thinking level '${targetLevel}'. Skipping menu.`);
                  await this.closeMenuCleanly();
                  this.runtimeState.thinkingLevel = targetLevel;
                  this.runtimeState.thinkingActive = true;
                } else {
                  this.log("[Cycle 2] Aligning Thinking Level with hover-dwell & verification...", targetLevel);
                  const submenuResult = await this.alignSubmenuThinkingLevel(targetLevel, 3);
                  if (submenuResult.status === "switched") {
                    result.switchedThinking = true;
                  } else if (submenuResult.status === "no_submenu_trigger") {
                    const mainMenu = submenuResult.mainMenu;
                    const flatItem = this.findThinkingElement(mainMenu, targetLevel);
                    if (flatItem) {
                      if (!this.isItemChecked(flatItem)) {
                        const target = this.getClickableThinkingTarget(flatItem);
                        await this.waitForElementInteractable(target, 500);
                        await this.hoverAndDwell(target, 200);
                        this.clickElementLeftBiased(target);
                        await this.waitForMenuToClose(1200);
                        await this.delay(220);
                        result.switchedThinking = true;
                      } else {
                        await this.closeMenuCleanly();
                      }
                      this.runtimeState.thinkingLevel = typeof targetLevel === "string" ? targetLevel : "high";
                      this.runtimeState.thinkingActive = true;
                    } else {
                      const currentModelKey = postModelState?.modeId || postModelState?.primaryText || "unknown";
                      this.runtimeState.thinkingUnsupportedFor = currentModelKey;
                      this.log(`[Cycle 2] Current model (${currentModelKey}) does not expose thinking level. Closing menu.`);
                      await this.closeMenuCleanly();
                    }
                  } else if (submenuResult.status === "failed") {
                    result.thinkingFailed = true;
                    this.warn(`[Cycle 2] Could not confirm thinking level '${targetLevel}' after retries.`);
                  }
                  await this.closeMenuCleanly();
                }
              }
              this.runtimeState.isSynced = !result.thinkingFailed;
              if (fromSend) {
                const chatInput = this.getChatInputElement();
                chatInput?.focus?.();
              }
              this.log("Model & thinking alignment completed.", result);
              return result;
            } catch (e) {
              this.error("Error during model switch:", e);
              return result;
            } finally {
              this.isSwitching = false;
              this.activeSwitchPromise = null;
              if (result.abortedForTyping) {
                this.updateDeferredTypingStatus();
              }
            }
          };
          this.activeSwitchPromise = run();
          return this.activeSwitchPromise;
        }
        // ==========================================
        // 6. Zero-Delay Send Interceptor (Safety Guard)
        // ==========================================
        getSendButton() {
          const selectors = [
            'button[aria-label*="Send" i]',
            'button[aria-label*="\u767C\u9001" i]',
            'button[aria-label*="\u50B3\u9001" i]',
            'button[aria-label*="Submit" i]',
            ".send-button",
            "button.send-button-container",
            'button[mattooltip*="Send" i]'
          ];
          for (const sel of selectors) {
            const btn = document.querySelector(sel);
            if (btn && !btn.disabled && btn.offsetParent !== null) {
              return btn;
            }
          }
          return null;
        }
        initSendInterceptor() {
          window.addEventListener("keydown", async (e) => {
            if (e.key !== "Enter" || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) {
              return;
            }
            if (!this.isChatInputNode(e.target)) return;
            if (!this.getChatInputText() && !this.getSendButton()) return;
            if (!this.needsInterception()) return;
            this.log("Send (Enter) intercepted: model alignment required before dispatch...");
            e.preventDefault();
            e.stopImmediatePropagation();
            e.stopPropagation();
            await this.executeInterceptedSend();
          }, true);
          window.addEventListener("click", async (e) => {
            if (!this.needsInterception()) return;
            const sendBtn = this.getSendButton();
            const isSendClick = sendBtn && (e.target === sendBtn || sendBtn.contains(e.target)) || e.target instanceof Element && !!e.target.closest('button[aria-label*="Send" i], button[aria-label*="\u767C\u9001" i], button[aria-label*="\u50B3\u9001" i], button.send-button');
            if (!isSendClick) return;
            this.log("Send (Click) intercepted: model alignment required before dispatch...");
            e.preventDefault();
            e.stopImmediatePropagation();
            e.stopPropagation();
            await this.executeInterceptedSend();
          }, true);
        }
        formatPillModelName(rawName, rawId = null) {
          const clean = (rawName || "").replace(/^Gemini\s+/i, "").trim();
          if (clean && !/^[a-f0-9]{12,32}$/i.test(clean)) {
            return clean;
          }
          const idStr = (rawId || "").trim();
          if (idStr && !/^[a-f0-9]{12,32}$/i.test(idStr)) {
            return idStr.charAt(0).toUpperCase() + idStr.slice(1);
          }
          return null;
        }
        formatThinkingLabel(level) {
          if (!level) return null;
          if (typeof level === "string") {
            return level.charAt(0).toUpperCase() + level.slice(1);
          }
          return "Extended Thinking";
        }
        async executeInterceptedSend() {
          if (this.isHandlingSend) return;
          this.isHandlingSend = true;
          try {
            const beforeState = this.getTriggerState();
            const needModel = !!(this.config.lockedModel && !this.isModelCurrentlyActive(beforeState));
            const needThinking = !!(this.config.lockedThinking && !(typeof this.config.lockedThinking === "string" && beforeState?.thinkingLevel === this.config.lockedThinking));
            const targetModelLabel = needModel ? this.formatPillModelName(this.config.lockedModelName, this.config.lockedModel) : this.formatPillModelName(beforeState?.primaryText);
            const targetThinkingLabel = needThinking ? this.formatThinkingLabel(this.config.lockedThinking) : null;
            this.hasDeferredAlignment = false;
            this.showPill({
              mode: "switching",
              action: needModel ? "\u5207\u63DB\u81F3" : needThinking ? "\u5207\u63DB\u601D\u8003" : "\u6E96\u5099\u767C\u9001",
              modelName: targetModelLabel,
              thinkingLabel: targetThinkingLabel
            });
            if (this.activeSwitchPromise) {
              await this.activeSwitchPromise;
            }
            let switchResult = null;
            if (!this.isStateSynced()) {
              switchResult = await this.ensureTargetModelSelected({ fromSend: true });
            }
            const afterState = this.getTriggerState();
            const actualModel = this.formatPillModelName(afterState?.primaryText) || this.formatPillModelName(this.config.lockedModelName);
            const actualThinking = afterState?.thinkingLevel ? this.formatThinkingLabel(afterState.thinkingLevel) : null;
            if (switchResult?.modelMissing) {
              this.showPill({
                mode: "switching",
                action: "\u5DF2\u7565\u904E\u820A\u9396\u5B9A\uFF0C\u4F7F\u7528",
                modelName: actualModel || "\u76EE\u524D\u6A21\u578B",
                thinkingLabel: actualThinking
              });
              await this.delay(450);
            } else if (switchResult?.thinkingFailed) {
              this.showPill({
                mode: "switching",
                action: "\u601D\u8003\u7B49\u7D1A\u672A\u80FD\u78BA\u8A8D\uFF0C\u4F7F\u7528",
                modelName: actualModel || "\u76EE\u524D\u6A21\u578B",
                thinkingLabel: actualThinking
              });
              await this.delay(500);
            } else if (actualModel || actualThinking) {
              this.showPill({
                mode: "switching",
                action: "\u767C\u9001\u4E2D",
                modelName: actualModel,
                thinkingLabel: actualThinking
              });
              await this.delay(160);
            } else {
              await this.delay(100);
            }
            this.hidePill();
            this.isBypassSend = true;
            try {
              const sendBtn = this.getSendButton();
              if (sendBtn) {
                this.log("Dispatching formal send button click...");
                sendBtn.click();
              } else {
                const textbox = this.getChatInputElement();
                textbox?.focus?.();
              }
            } finally {
              setTimeout(() => {
                this.isBypassSend = false;
              }, 350);
            }
          } finally {
            this.isHandlingSend = false;
          }
        }
        // ==========================================
        // 7. Background Proactive Alignment & Route Watcher
        // ==========================================
        /**
         * Proactively align on initial load ONLY when user is idle (never interrupts typing)
         */
        initProactiveCheck() {
          let attempts = 0;
          const interval = setInterval(async () => {
            attempts++;
            const hasLock = !!this.config.lockedModel || !!this.config.lockedThinking;
            if (attempts > 20 || !hasLock) {
              clearInterval(interval);
              return;
            }
            if (this.isUserActivelyTyping()) {
              clearInterval(interval);
              this.log("User is typing on load; deferring model alignment until Send.");
              this.updateDeferredTypingStatus();
              return;
            }
            const triggerBtn = this.getModelTriggerButton();
            if (triggerBtn) {
              clearInterval(interval);
              if (!this.isStateSynced() && !this.isUserActivelyTyping()) {
                this.log("Proactively aligning model in background on idle page load...");
                await this.ensureTargetModelSelected({ fromSend: false });
              } else {
                this.updateDeferredTypingStatus();
              }
            }
          }, 300);
        }
        /**
         * Watch SPA route changes; only align proactively when user is idle (never interrupts typing)
         */
        initRouteWatcher() {
          let lastUrl = window.location.href;
          setInterval(() => {
            const currentUrl = window.location.href;
            if (currentUrl !== lastUrl) {
              lastUrl = currentUrl;
              this.runtimeState.isSynced = false;
              this.runtimeState.thinkingUnsupportedFor = null;
              const hasLock = !!this.config.lockedModel || !!this.config.lockedThinking;
              if (hasLock) {
                setTimeout(() => {
                  if (!this.isStateSynced() && !this.isUserActivelyTyping()) {
                    this.ensureTargetModelSelected({ fromSend: false });
                  } else {
                    this.updateDeferredTypingStatus();
                  }
                }, 450);
              }
            }
          }, 600);
        }
        // ==========================================
        // 8. Dynamic Island Minimalist HUD
        // ==========================================
        isDarkTheme() {
          if (document.documentElement.classList.contains("dark-theme") || document.body.classList.contains("dark-theme")) return true;
          if (document.documentElement.getAttribute("data-theme") === "dark" || document.body.getAttribute("data-theme") === "dark") return true;
          if (document.documentElement.classList.contains("light-theme") || document.body.classList.contains("light-theme")) return false;
          if (document.documentElement.getAttribute("data-theme") === "light" || document.body.getAttribute("data-theme") === "light") return false;
          try {
            const bg = window.getComputedStyle(document.body).backgroundColor;
            const rgb = bg.match(/\d+/g);
            if (rgb && rgb.length >= 3) {
              const luminance = 0.299 * +rgb[0] + 0.587 * +rgb[1] + 0.114 * +rgb[2];
              return luminance < 128;
            }
          } catch (e) {
          }
          return !(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches);
        }
        syncTheme() {
          if (!this.pillEl) return;
          const isDark = this.isDarkTheme();
          this.pillEl.classList.toggle("tv-theme-dark", isDark);
          this.pillEl.classList.toggle("tv-theme-light", !isDark);
        }
        createPill() {
          if (document.getElementById("tv-gemini-lock-pill")) return;
          const pill = document.createElement("div");
          pill.id = "tv-gemini-lock-pill";
          pill.className = "tv-lock-pill";
          pill.innerHTML = `
            <div class="tv-island-indicator">
                <svg class="tv-island-sparkle" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" fill="currentColor"/>
                </svg>
                <span class="tv-island-dot"></span>
                <div class="tv-island-pulse-ring"></div>
            </div>
            <div class="tv-island-label">
                <span class="tv-island-model">Gemini</span>
            </div>
        `;
          document.body.appendChild(pill);
          this.pillEl = pill;
        }
        escapeHtml(str) {
          return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        }
        showPill(optsOrModel, legacyThinking = null) {
          if (!this.pillEl) this.createPill();
          this.syncTheme();
          const opts = optsOrModel && typeof optsOrModel === "object" ? optsOrModel : {
            mode: "switching",
            action: "\u5207\u63DB\u81F3",
            modelName: this.formatPillModelName(optsOrModel),
            thinkingLabel: this.formatThinkingLabel(legacyThinking)
          };
          const mode = opts.mode || "switching";
          const isWaiting = mode === "waiting";
          const signature = `${mode}|${opts.action || ""}|${opts.modelName || ""}|${opts.thinkingLabel || ""}`;
          if (this.pillEl?.classList.contains("show") && this.lastPillSignature === signature) {
            return;
          }
          this.lastPillSignature = signature;
          this.pillEl?.classList.toggle("tv-pill-waiting", isWaiting);
          this.isWaitingPillVisible = isWaiting;
          const labelEl = this.pillEl?.querySelector(".tv-island-label");
          if (labelEl) {
            let html = "";
            if (opts.action) {
              html += `<span class="tv-island-action">${this.escapeHtml(opts.action)}</span>`;
            }
            if (opts.modelName) {
              html += `<span class="tv-island-model">${this.escapeHtml(opts.modelName)}</span>`;
            }
            if (opts.thinkingLabel) {
              if (opts.modelName) {
                html += `<span class="tv-island-divider">\xB7</span>`;
              }
              html += `<span class="tv-island-tag">Thinking ${this.escapeHtml(opts.thinkingLabel)}</span>`;
            }
            if (!html) {
              html = `<span class="tv-island-model">\u5C0D\u9F4A\u6A21\u578B\u4E2D</span>`;
            }
            labelEl.innerHTML = html;
          }
          this.pillEl?.classList.add("show");
        }
        hidePill() {
          this.isWaitingPillVisible = false;
          this.lastPillSignature = "";
          if (this.pillEl) {
            this.pillEl.classList.remove("show", "tv-pill-waiting");
          }
        }
        initCapsuleResponsiveness() {
          const checkCapsule = () => {
            const triggerBtn = this.getModelTriggerButton();
            if (!triggerBtn) return;
            const inputContainer = triggerBtn.closest('.input-area-container, [class*="input-area"], form, main');
            const containerWidth = inputContainer ? inputContainer.getBoundingClientRect().width : window.innerWidth;
            const isCompact = containerWidth > 0 && containerWidth < 760;
            triggerBtn.classList.toggle("tv-compact-capsule", isCompact);
          };
          window.addEventListener("resize", checkCapsule, { passive: true });
          setInterval(checkCapsule, 1500);
        }
        delay(ms) {
          return new Promise((resolve) => setTimeout(resolve, ms));
        }
      };
    }
  });

  // src/content/strategies/gemini.js
  var GeminiStrategy;
  var init_gemini = __esm({
    "src/content/strategies/gemini.js"() {
      init_base_strategy();
      init_gemini_model_manager();
      GeminiStrategy = class extends BaseStrategy {
        constructor() {
          super("Gemini");
          this.modelManager = new GeminiModelManager();
          this.modelManager.init();
        }
        // ========== Helper Methods ==========
        /**
         * Check if an element is inside navigation/sidebar or a temporary popup.
         * Prevents matching sidebar conversation items whose titles contain "mic" or "voice"
         * (e.g., a chat titled "Thoughtful-Voice ...").
         * NOTE: Must never match document.body (which carries classes like "chat-app-side-nav-open"
         * and "sidenav-mavatar-migration-enabled").
         * @param {HTMLElement} element
         * @returns {boolean}
         */
        _isExcludedElement(element) {
          if (!element || !(element instanceof Element)) return true;
          if (this._isTemporaryPopup(element)) return true;
          const excludedSelector = [
            "bard-sidenav",
            "side-navigation-content",
            "side-nav-action-button",
            "conversations-list",
            "conversation-list-item",
            ".conversation-items-container",
            ".conversations-container",
            '[data-test-id="actions-menu-button"]',
            "nav",
            "aside",
            '[role="navigation"]'
          ].join(", ");
          const excludedAncestor = element.closest(excludedSelector);
          return Boolean(
            excludedAncestor && excludedAncestor !== document.body && excludedAncestor !== document.documentElement
          );
        }
        /**
         * Find the prompt input container so button lookups stay strictly inside the chat input box
         * @returns {HTMLElement|null}
         */
        _getInputContainer() {
          const inputArea = this.getInputElement();
          if (inputArea) {
            const container = inputArea.closest(
              ".text-input-field, fieldset.input-area-fieldset, .input-area, input-area-v2, .input-area-container, input-container, fieldset, form"
            );
            if (container && !this._isExcludedElement(container) && container.querySelector("button")) {
              return container;
            }
            const buttonAncestor = this._findParent(inputArea, (el) => {
              if (this._isExcludedElement(el)) return false;
              if (el === document.body || el === document.documentElement) return false;
              return el.querySelectorAll("button").length >= 1;
            }, 8);
            if (buttonAncestor) {
              return buttonAncestor;
            }
          }
          const directContainer = document.querySelector(
            ".text-input-field, fieldset.input-area-fieldset, .input-area, input-area-v2, .input-area-container, input-container"
          );
          if (directContainer && !this._isExcludedElement(directContainer)) {
            return directContainer;
          }
          return null;
        }
        /**
         * Find the first non-excluded element matching selectors in strict priority order
         * (Unlike comma-separated querySelector, earlier selectors always take precedence over DOM order)
         * @param {ParentNode} root
         * @param {string[]} selectors
         * @returns {HTMLElement|null}
         */
        _queryFirstValid(root, selectors) {
          if (!root) return null;
          for (const selector of selectors) {
            const matches = root.querySelectorAll(selector);
            for (const el of matches) {
              if (!this._isExcludedElement(el)) {
                return el;
              }
            }
          }
          return null;
        }
        // ========== Required Implementations ==========
        async waitForDOM() {
          return new Promise((resolve) => {
            const check = () => {
              if (this.getInjectionTarget() || this.getInputElement()) {
                console.log("Thoughtful Voice: Gemini DOM elements ready for injection");
                resolve();
                return;
              }
              setTimeout(check, 500);
            };
            check();
          });
        }
        getInjectionTarget() {
          if (this._hasOverlayHost()) {
            return null;
          }
          const inputContainer = this._getInputContainer();
          const searchRoot = inputContainer || document.querySelector("main, chat-window") || document;
          const trailingActions = this._queryFirstValid(searchRoot, [
            ".trailing-actions-wrapper"
          ]);
          if (trailingActions) {
            const modelPicker = trailingActions.querySelector(
              ":scope > .model-picker-container, :scope > bard-mode-switcher"
            );
            return {
              container: trailingActions,
              insertBefore: modelPicker || trailingActions.firstElementChild || null
            };
          }
          const modelPickerFallback = this._queryFirstValid(searchRoot, [
            ".model-picker-container",
            "bard-mode-switcher"
          ]);
          if (modelPickerFallback?.parentElement && !this._isExcludedElement(modelPickerFallback.parentElement)) {
            return {
              container: modelPickerFallback.parentElement,
              insertBefore: modelPickerFallback
            };
          }
          const toolsContainer = this._queryFirstValid(searchRoot, [".toolbox-drawer-button-container"]);
          if (toolsContainer?.parentElement && !this._isExcludedElement(toolsContainer.parentElement)) {
            return {
              container: toolsContainer.parentElement,
              insertBefore: toolsContainer.nextSibling
            };
          }
          const actionButtonsRow = this._queryFirstValid(searchRoot, [
            '[class*="action-button-row"]',
            '[class*="input-area-tools"]',
            ".input-buttons-wrapper-bottom",
            ".leading-actions-wrapper"
          ]);
          if (actionButtonsRow) {
            return {
              container: actionButtonsRow,
              insertBefore: null
            };
          }
          let micButton = this._queryFirstValid(searchRoot, [
            ".speech_dictation_mic_button",
            'button[class*="mic-button"]',
            'gem-icon-button[class*="mic-button"]'
          ]);
          if (!micButton && inputContainer) {
            micButton = this._queryFirstValid(inputContainer, [
              'button[aria-label*="dictate" i]',
              'button[aria-label*="microphone" i]',
              'button[aria-label*="mic" i]',
              'button[aria-label*="\u9EA5\u514B\u98A8"]',
              'button[aria-label*="\u9EA6\u514B\u98CE"]',
              'button[aria-label*="voice" i]',
              'button[aria-label*="\u8A9E\u97F3"]',
              'button[aria-label*="\u8BED\u97F3"]'
            ]);
          }
          if (micButton?.parentElement && !this._isExcludedElement(micButton.parentElement)) {
            return {
              container: micButton.parentElement,
              insertBefore: micButton
            };
          }
          const uploadButtons = searchRoot.querySelectorAll('.upload-card-button, [class*="upload-button"]');
          for (const btn of uploadButtons) {
            if (!this._isExcludedElement(btn)) {
              const parent = this._findParent(btn, (el) => {
                if (this._isExcludedElement(el)) return false;
                const buttonChildren = el.querySelectorAll('button, [role="button"]');
                return buttonChildren.length > 1;
              });
              if (parent && !this._isExcludedElement(parent)) {
                return { container: parent, insertBefore: null };
              }
              if (btn.parentElement && !this._isExcludedElement(btn.parentElement)) {
                return { container: btn.parentElement, insertBefore: null };
              }
            }
          }
          const inputArea = this.getInputElement();
          if (inputArea?.parentElement && !this._isExcludedElement(inputArea)) {
            const target = inputContainer || inputArea.closest('.input-area-container, .input-wrapper, rich-textarea, [class*="input-area"]') || inputArea.parentElement.parentElement;
            if (target && !this._isExcludedElement(target)) {
              return { container: target, insertBefore: null };
            }
          }
          return null;
        }
        getInputElement() {
          return this._queryFirstValid(document, [
            'rich-textarea [role="textbox"]',
            'input-area-v2 [role="textbox"]',
            '.input-area [role="textbox"]',
            '[role="textbox"][contenteditable="true"]',
            '[role="textbox"]'
          ]);
        }
        // ========== Optional Overrides ==========
        getUploadStrategies() {
          return ["paste", "dragAndDrop"];
        }
        getDropZone() {
          return this.getInputElement() || document.body;
        }
      };
    }
  });

  // src/content/strategies/chatgpt.js
  var ChatGPTStrategy;
  var init_chatgpt = __esm({
    "src/content/strategies/chatgpt.js"() {
      init_base_strategy();
      ChatGPTStrategy = class extends BaseStrategy {
        constructor() {
          super("ChatGPT");
        }
        // ========== Required Implementations ==========
        async waitForDOM() {
          return new Promise((resolve) => {
            const check = () => {
              if (document.getElementById("prompt-textarea")) {
                console.log("Thoughtful Voice: ChatGPT prompt textarea found");
                resolve();
              } else {
                setTimeout(check, 500);
              }
            };
            check();
          });
        }
        getInjectionTarget() {
          if (this._hasOverlayHost()) {
            return null;
          }
          console.log("Thoughtful Voice: Looking for ChatGPT injection target...");
          const attachCandidates = [
            document.querySelector('button[aria-label="Attach files"]'),
            document.querySelector('button[aria-label="Add photos"]'),
            ...Array.from(document.querySelectorAll("button")).filter((b) => b.innerText?.includes("Attach"))
          ];
          const attachButton = attachCandidates.find((b) => b?.parentElement && !this._isTemporaryPopup(b));
          if (attachButton?.parentElement && !this._isTemporaryPopup(attachButton.parentElement)) {
            console.log("Thoughtful Voice: Found attach button, aria-label:", attachButton.getAttribute("aria-label"));
            return {
              container: attachButton.parentElement,
              insertBefore: attachButton
              // Insert before the attach button
            };
          }
          const buttonRow = document.querySelector(".flex.min-w-fit.items-center");
          if (buttonRow && !this._isTemporaryPopup(buttonRow)) {
            const firstButton = buttonRow.querySelector("button");
            if (firstButton) {
              console.log("Thoughtful Voice: Found button row container");
              return {
                container: buttonRow,
                insertBefore: firstButton
              };
            }
          }
          const textarea = document.getElementById("prompt-textarea");
          if (textarea && !this._isTemporaryPopup(textarea)) {
            const inputWrapper = textarea.closest(".flex.items-end");
            if (inputWrapper && !this._isTemporaryPopup(inputWrapper)) {
              const firstButton = inputWrapper.querySelector("button");
              if (firstButton) {
                console.log("Thoughtful Voice: Found input wrapper with buttons");
                return {
                  container: inputWrapper,
                  insertBefore: firstButton.nextSibling
                };
              }
            }
          }
          console.warn("Thoughtful Voice: No suitable injection target found for ChatGPT");
          return null;
        }
        getInputElement() {
          return document.getElementById("prompt-textarea");
        }
        // ========== Optional Overrides ==========
        getUploadStrategies() {
          return ["paste"];
        }
      };
    }
  });

  // src/content/strategies/ai-studio.js
  var AIStudioStrategy;
  var init_ai_studio = __esm({
    "src/content/strategies/ai-studio.js"() {
      init_base_strategy();
      AIStudioStrategy = class extends BaseStrategy {
        constructor() {
          super("AI Studio");
        }
        // ========== Required Implementations ==========
        async waitForDOM() {
          return new Promise((resolve) => {
            const check = () => {
              const insertButton = document.querySelector('button[aria-label="Insert images, videos, audio, or files"]');
              const textarea = document.querySelector("textarea");
              if (insertButton || textarea) {
                console.log("Thoughtful Voice: AI Studio page elements found, ready to inject");
                resolve();
              } else {
                setTimeout(check, 500);
              }
            };
            check();
          });
        }
        getInjectionTarget() {
          console.log("Thoughtful Voice: Looking for AI Studio injection target...");
          const insertButton = document.querySelector('button[aria-label="Insert images, videos, audio, or files"]');
          if (insertButton && !this._isTemporaryPopup(insertButton)) {
            console.log("Thoughtful Voice: Found Insert button");
            const insertButtonWrapper = insertButton.parentElement;
            if (insertButtonWrapper?.parentElement && !this._isTemporaryPopup(insertButtonWrapper.parentElement)) {
              console.log("Thoughtful Voice: Injecting at Insert button wrapper level");
              return {
                container: insertButtonWrapper.parentElement,
                insertBefore: insertButtonWrapper.nextElementSibling
              };
            }
          }
          const textarea = document.querySelector('textarea[aria-label="Enter a prompt"], textarea');
          if (textarea && !this._isTemporaryPopup(textarea)) {
            console.log("Thoughtful Voice: Fallback to textarea area");
            const container = this._findParent(textarea, (el) => {
              if (this._isTemporaryPopup(el)) return false;
              const buttons = el.querySelectorAll("button");
              return buttons.length > 1;
            });
            if (container && !this._isTemporaryPopup(container)) {
              const runButton = Array.from(container.querySelectorAll("button")).find(
                (btn) => btn.textContent?.includes("Run")
              );
              return {
                container,
                insertBefore: runButton || null
              };
            }
            if (textarea.parentElement && !this._isTemporaryPopup(textarea.parentElement)) {
              return {
                container: textarea.parentElement,
                insertBefore: null
              };
            }
          }
          console.warn("Thoughtful Voice: No suitable injection target found for AI Studio");
          return null;
        }
        getInputElement() {
          return document.querySelector('textarea[aria-label="Enter a prompt"], textarea[placeholder*="prompt" i], textarea');
        }
        // ========== Optional Overrides ==========
        getUploadStrategies() {
          return ["fileInput", "paste", "dragAndDrop"];
        }
        getDropZone() {
          return document.querySelector('textarea, [class*="prompt" i], .input-area') || document.body;
        }
      };
    }
  });

  // src/content/strategies/perplexity.js
  var PerplexityStrategy;
  var init_perplexity = __esm({
    "src/content/strategies/perplexity.js"() {
      init_base_strategy();
      PerplexityStrategy = class extends BaseStrategy {
        constructor() {
          super("Perplexity");
        }
        // ========== Required Implementations ==========
        async waitForDOM() {
          return new Promise((resolve) => {
            const check = () => {
              const input = document.getElementById("ask-input") || document.querySelector('[role="textbox"]');
              const attachButton = document.querySelector('button[aria-label*="Attach"]');
              if (input && attachButton) {
                console.log("Thoughtful Voice: Perplexity DOM ready (found input and attach button)");
                resolve();
              } else if (input && document.readyState === "complete") {
                console.log("Thoughtful Voice: Perplexity input found but toolbar search continuing...");
                resolve();
              } else {
                setTimeout(check, 500);
              }
            };
            check();
          });
        }
        getInjectionTarget() {
          console.log("Thoughtful Voice: Looking for Perplexity injection target...");
          const input = this.getInputElement();
          if (!input || this._isTemporaryPopup(input)) return null;
          const container = input.closest('div.bg-raised, div.border, .rounded-2xl, [class*="SearchBox"]');
          const attachParent = document.querySelector('button[aria-label*="Attach"]')?.parentElement;
          const rightGroupCandidate = container?.querySelector(".justify-self-end.col-start-3, .col-start-3.justify-self-end") || document.querySelector(".justify-self-end.col-start-3, .col-start-3.justify-self-end") || attachParent;
          const rightGroup = rightGroupCandidate && !this._isTemporaryPopup(rightGroupCandidate) ? rightGroupCandidate : null;
          if (rightGroup) {
            console.log("Thoughtful Voice: Found Perplexity right group, injecting at the start");
            let wrapper = rightGroup.querySelector("#thoughtful-voice-perplexity-wrapper");
            if (!wrapper) {
              wrapper = document.createElement("div");
              wrapper.id = "thoughtful-voice-perplexity-wrapper";
              wrapper.className = "flex items-center gap-1.5 mr-1";
              wrapper.style.display = "contents";
              rightGroup.prepend(wrapper);
            }
            return {
              container: wrapper,
              insertBefore: null
            };
          }
          console.warn("Thoughtful Voice: No injection target found for Perplexity");
          return null;
        }
        getInputElement() {
          return document.getElementById("ask-input") || document.querySelector('[role="textbox"]');
        }
        // ========== Optional Overrides ==========
        getUploadStrategies() {
          return ["paste", "dragAndDrop"];
        }
        getDropZone() {
          const inputEl = this.getInputElement();
          if (inputEl) {
            return inputEl.closest(".bg-raised, .border") || inputEl;
          }
          return document.body;
        }
      };
    }
  });

  // src/content/strategies/poe.js
  var PoeStrategy;
  var init_poe = __esm({
    "src/content/strategies/poe.js"() {
      init_base_strategy();
      PoeStrategy = class extends BaseStrategy {
        constructor() {
          super("Poe");
        }
        // ========== Required Implementations ==========
        async waitForDOM() {
          return new Promise((resolve) => {
            const check = () => {
              const textarea = document.querySelector('textarea[class*="ChatMessageInputContainer"], textarea[class*="GrowingTextArea"], textarea[placeholder]');
              const footer = document.querySelector('[class*="ChatMessageInputFooter"], [class*="InputFooter"]');
              const actionButtons = document.querySelectorAll('button[aria-label*="Attach"], button[aria-label*="Mention"], button[aria-label*="attachment"]');
              if (textarea && (footer || actionButtons.length > 0)) {
                console.log("Thoughtful Voice: Poe DOM ready (found textarea and footer/buttons)");
                resolve();
              } else if (document.readyState === "complete") {
                setTimeout(() => {
                  const retryTextarea = document.querySelector("textarea");
                  if (retryTextarea) {
                    console.log("Thoughtful Voice: Poe DOM ready (fallback - found basic textarea)");
                    resolve();
                  } else {
                    setTimeout(check, 500);
                  }
                }, 1e3);
              } else {
                setTimeout(check, 500);
              }
            };
            check();
          });
        }
        getInjectionTarget() {
          console.log("Thoughtful Voice: Looking for Poe injection target...");
          const leftButtonsContainer = document.querySelector('[class*="leftButtons"], [class*="LeftButtons"]');
          if (leftButtonsContainer && !this._isTemporaryPopup(leftButtonsContainer)) {
            console.log("Thoughtful Voice: Found Poe leftButtons container directly");
            let wrapper = leftButtonsContainer.querySelector("#thoughtful-voice-poe-wrapper");
            if (!wrapper) {
              wrapper = document.createElement("div");
              wrapper.id = "thoughtful-voice-poe-wrapper";
              wrapper.className = "thoughtful-voice-poe-container";
              wrapper.style.cssText = "display: contents;";
              leftButtonsContainer.appendChild(wrapper);
            }
            return {
              container: wrapper,
              insertBefore: null
            };
          }
          const mentionBtn = document.querySelector('button[aria-label*="Mention"], button[aria-label*="mention"]');
          const attachBtn = document.querySelector('button[aria-label*="Attach"], button[aria-label*="attach"], button[aria-label*="attachment"]');
          const referenceBtn = [mentionBtn, attachBtn].find((b) => b && !this._isTemporaryPopup(b));
          if (referenceBtn) {
            console.log("Thoughtful Voice: Found reference button, injecting in same container");
            const btnContainer = referenceBtn.parentElement;
            if (btnContainer && !this._isTemporaryPopup(btnContainer)) {
              const style = window.getComputedStyle(btnContainer);
              const isFlexContainer = style.display === "flex" || style.display === "inline-flex";
              if (isFlexContainer) {
                console.log("Thoughtful Voice: Parent is flex container, injecting inside");
                let wrapper = btnContainer.querySelector("#thoughtful-voice-poe-wrapper");
                if (!wrapper) {
                  wrapper = document.createElement("div");
                  wrapper.id = "thoughtful-voice-poe-wrapper";
                  wrapper.className = "thoughtful-voice-poe-container";
                  wrapper.style.cssText = "display: contents;";
                  btnContainer.appendChild(wrapper);
                }
                return {
                  container: wrapper,
                  insertBefore: null
                };
              } else {
                const grandParent = btnContainer.parentElement;
                if (grandParent && !this._isTemporaryPopup(grandParent)) {
                  const gpStyle = window.getComputedStyle(grandParent);
                  if (gpStyle.display === "flex" || gpStyle.display === "inline-flex") {
                    let wrapper = grandParent.querySelector("#thoughtful-voice-poe-wrapper");
                    if (!wrapper) {
                      wrapper = document.createElement("div");
                      wrapper.id = "thoughtful-voice-poe-wrapper";
                      wrapper.className = "thoughtful-voice-poe-container";
                      wrapper.style.cssText = "display: contents;";
                      grandParent.appendChild(wrapper);
                    }
                    return {
                      container: wrapper,
                      insertBefore: null
                    };
                  }
                }
              }
            }
          }
          const footer = document.querySelector('[class*="ChatMessageInputFooter"], [class*="InputFooter"], [class*="footer"]');
          if (footer && !this._isTemporaryPopup(footer)) {
            console.log("Thoughtful Voice: Found Poe footer, looking for button group");
            const leftButtonGroup = this._findLeftButtonGroup(footer);
            if (leftButtonGroup && !this._isTemporaryPopup(leftButtonGroup)) {
              let wrapper = leftButtonGroup.querySelector("#thoughtful-voice-poe-wrapper");
              if (!wrapper) {
                wrapper = document.createElement("div");
                wrapper.id = "thoughtful-voice-poe-wrapper";
                wrapper.className = "thoughtful-voice-poe-container";
                wrapper.style.cssText = "display: contents;";
                leftButtonGroup.appendChild(wrapper);
              }
              return {
                container: wrapper,
                insertBefore: null
              };
            }
          }
          const textarea = this.getInputElement();
          if (textarea && !this._isTemporaryPopup(textarea)) {
            const inputContainer = textarea.closest('[class*="ChatMessageInput"], [class*="InputContainer"], form');
            if (inputContainer && !this._isTemporaryPopup(inputContainer)) {
              console.log("Thoughtful Voice: Using input container fallback for Poe");
              const flexContainers = inputContainer.querySelectorAll("div");
              for (const container of flexContainers) {
                const style = window.getComputedStyle(container);
                if ((style.display === "flex" || style.display === "inline-flex") && container.querySelectorAll("button").length >= 2) {
                  let wrapper = container.querySelector("#thoughtful-voice-poe-wrapper");
                  if (!wrapper) {
                    wrapper = document.createElement("div");
                    wrapper.id = "thoughtful-voice-poe-wrapper";
                    wrapper.className = "thoughtful-voice-poe-container";
                    wrapper.style.cssText = "display: contents;";
                    container.appendChild(wrapper);
                  }
                  return {
                    container: wrapper,
                    insertBefore: null
                  };
                }
              }
            }
          }
          console.warn("Thoughtful Voice: No injection target found for Poe");
          return null;
        }
        /**
         * Find the left button group by looking for containers with multiple buttons
         */
        _findLeftButtonGroup(footer) {
          const divs = footer.querySelectorAll("div");
          for (const div of divs) {
            const buttons = div.querySelectorAll("button");
            if (buttons.length >= 2 && buttons.length <= 5) {
              const style = window.getComputedStyle(div);
              if (style.display === "flex" || style.display === "inline-flex") {
                return div;
              }
            }
          }
          return null;
        }
        getInputElement() {
          return document.querySelector('textarea[class*="ChatMessageInputContainer"]') || document.querySelector('textarea[class*="GrowingTextArea"]') || document.querySelector('textarea[placeholder*="Message"]') || document.querySelector('textarea[placeholder*="chat"]') || document.querySelector('[class*="ChatMessageInput"] textarea') || document.querySelector("textarea");
        }
        // ========== Optional Overrides ==========
        getUploadStrategies() {
          return ["paste", "dragAndDrop", "fileInput"];
        }
        getDropZone() {
          const textarea = this.getInputElement();
          if (textarea) {
            return textarea.closest('[class*="ChatMessageInput"], [class*="InputContainer"], form') || textarea;
          }
          return document.body;
        }
        getFileInputElement() {
          return document.querySelector('input[type="file"][accept*="image"]') || document.querySelector('input[type="file"]');
        }
      };
    }
  });

  // src/content/strategies/vertex-ai-search.js
  var VertexAISearchStrategy;
  var init_vertex_ai_search = __esm({
    "src/content/strategies/vertex-ai-search.js"() {
      init_base_strategy();
      VertexAISearchStrategy = class extends BaseStrategy {
        constructor() {
          super("Vertex AI Search");
        }
        // ========== Helper Methods ==========
        /**
         * Recursively query elements across Light DOM and open Shadow DOMs
         * @param {string} selector
         * @param {ParentNode} root
         * @returns {HTMLElement[]}
         */
        _queryAllDeep(selector, root = document) {
          const results = [];
          const visited = /* @__PURE__ */ new Set();
          const traverse = (node) => {
            if (!node || visited.has(node)) return;
            visited.add(node);
            if (typeof node.querySelectorAll === "function") {
              try {
                const matches = node.querySelectorAll(selector);
                for (const el of matches) {
                  results.push(el);
                }
              } catch {
              }
              const allElements = node.querySelectorAll("*");
              for (const el of allElements) {
                if (el.shadowRoot) {
                  traverse(el.shadowRoot);
                }
              }
            }
          };
          traverse(root);
          return results;
        }
        /**
         * Check if an element is visible in the viewport / layout
         * @param {HTMLElement} el
         * @returns {boolean}
         */
        _isVisible(el) {
          if (!el || !(el instanceof Element)) return false;
          const style = window.getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
            return false;
          }
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        }
        /**
         * Check if an element is inside navigation/sidebar or a temporary popup
         * @param {HTMLElement} element
         * @returns {boolean}
         */
        _isExcludedElement(element) {
          if (!element || !(element instanceof Element)) return true;
          if (this._isTemporaryPopup(element)) return true;
          const excludedSelector = [
            "nav",
            "aside",
            '[role="navigation"]',
            "header"
          ].join(", ");
          const excludedAncestor = element.closest(excludedSelector);
          return Boolean(
            excludedAncestor && excludedAncestor !== document.body && excludedAncestor !== document.documentElement
          );
        }
        /**
         * Find first valid matching element (Light DOM first, then Shadow DOM)
         * @param {string[]} selectors
         * @param {boolean} requireVisible
         * @returns {HTMLElement|null}
         */
        _findFirstDeep(selectors, requireVisible = true) {
          for (const selector of selectors) {
            const matches = this._queryAllDeep(selector, document);
            for (const el of matches) {
              if (this._isExcludedElement(el)) continue;
              if (!requireVisible || this._isVisible(el)) {
                return el;
              }
            }
          }
          return null;
        }
        // ========== Required Implementations ==========
        async waitForDOM() {
          return new Promise((resolve) => {
            const startTime = Date.now();
            const maxWait = 15e3;
            const check = () => {
              if (this.getInputElement() || this.getInjectionTarget()) {
                console.log("Thoughtful Voice: Vertex AI Search DOM elements ready");
                resolve();
                return;
              }
              if (Date.now() - startTime > maxWait) {
                console.log("Thoughtful Voice: Vertex AI Search wait timeout, proceeding with fallback");
                resolve();
                return;
              }
              setTimeout(check, 500);
            };
            check();
          });
        }
        _hasGantryShell() {
          return Boolean(document.getElementById("gantry-shell-host"));
        }
        async _gantryBridgeUpload(file) {
          if (!this._hasGantryShell()) return false;
          return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const requestId = `tv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
              let settled = false;
              const timer = setTimeout(() => {
                if (settled) return;
                settled = true;
                window.removeEventListener("message", onAck);
                resolve(false);
              }, 8e3);
              const onAck = (ev) => {
                if (ev.source !== window || ev.data?.type !== "TV_ATTACH_FILE_ACK" || ev.data.requestId !== requestId) return;
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                window.removeEventListener("message", onAck);
                resolve(Boolean(ev.data.ok));
              };
              window.addEventListener("message", onAck);
              window.postMessage({
                type: "TV_ATTACH_FILE",
                requestId,
                fileName: file.name,
                fileType: file.type,
                lastModified: file.lastModified,
                fileData: reader.result
              }, "*");
            };
            reader.onerror = () => resolve(false);
            reader.readAsDataURL(file);
          });
        }
        async _tryUploadStrategy(strategyName, file) {
          if (strategyName === "gantryBridge") {
            return await this._gantryBridgeUpload(file);
          }
          return await super._tryUploadStrategy(strategyName, file);
        }
        getInjectionTarget() {
          if (this._hasGantryShell()) {
            return null;
          }
          const lightInput = document.querySelector(
            '.ProseMirror[contenteditable="true"], [role="textbox"][contenteditable="true"], textarea[placeholder], textarea'
          );
          if (lightInput && !this._isExcludedElement(lightInput)) {
            const container = this._findParent(lightInput, (el) => {
              if (this._isExcludedElement(el)) return false;
              if (el === document.body || el === document.documentElement) return false;
              return el.querySelectorAll("button").length >= 1;
            }, 8);
            if (container) {
              const sendBtn = container.querySelector(
                'button[aria-label*="Send" i], button[aria-label*="Submit" i], button[aria-label*="\u50B3\u9001"], button[aria-label*="\u53D1\u9001"], button[type="submit"]'
              );
              if (sendBtn?.parentElement && !this._isExcludedElement(sendBtn.parentElement)) {
                return {
                  container: sendBtn.parentElement,
                  insertBefore: sendBtn
                };
              }
              return {
                container,
                insertBefore: null
              };
            }
          }
          return null;
        }
        getInputElement() {
          return this._findFirstDeep([
            '.ProseMirror[contenteditable="true"]',
            '[role="textbox"][contenteditable="true"]',
            'div[contenteditable="true"]',
            "textarea[aria-label]",
            "textarea",
            '[role="textbox"]'
          ], true);
        }
        // ========== Optional Overrides ==========
        getFileInputElement() {
          const inputs = this._queryAllDeep('input[type="file"]', document);
          return inputs.length > 0 ? inputs[0] : null;
        }
        getUploadStrategies() {
          return ["gantryBridge", "paste", "fileInput", "dragAndDrop"];
        }
        getDropZone() {
          return this.getInputElement() || document.body;
        }
      };
    }
  });

  // src/content/strategies/index.js
  function isUrlSupported(url) {
    try {
      const hostname = new URL(url).hostname;
      return STRATEGIES.some(({ pattern }) => pattern.test(hostname));
    } catch {
      return false;
    }
  }
  var STRATEGIES;
  var init_strategies = __esm({
    "src/content/strategies/index.js"() {
      init_gemini();
      init_chatgpt();
      init_ai_studio();
      init_perplexity();
      init_poe();
      init_vertex_ai_search();
      STRATEGIES = [
        {
          pattern: /gemini\.google\.com/,
          Strategy: GeminiStrategy,
          name: "Gemini"
        },
        {
          pattern: /chatgpt\.com|chat\.openai\.com/,
          Strategy: ChatGPTStrategy,
          name: "ChatGPT"
        },
        {
          pattern: /aistudio\.google\.com/,
          Strategy: AIStudioStrategy,
          name: "AI Studio"
        },
        {
          pattern: /perplexity\.ai/,
          Strategy: PerplexityStrategy,
          name: "Perplexity"
        },
        {
          pattern: /poe\.com/,
          Strategy: PoeStrategy,
          name: "Poe"
        },
        {
          pattern: /vertexaisearch\.cloud\.google\.com/,
          Strategy: VertexAISearchStrategy,
          name: "Vertex AI Search"
        }
        // ========== Add new platforms below ==========
        // Example:
        // {
        //     pattern: /claude\.ai/,
        //     Strategy: ClaudeStrategy,
        //     name: 'Claude'
        // },
        // {
        //     pattern: /poe\.com/,
        //     Strategy: PoeStrategy,
        //     name: 'Poe'
        // },
        // {
        //     pattern: /grok\.x\.ai|x\.com/,
        //     Strategy: GrokStrategy,
        //     name: 'Grok'
        // },
      ];
    }
  });

  // src/popup/achievements.js
  var AchievementSystem;
  var init_achievements = __esm({
    "src/popup/achievements.js"() {
      AchievementSystem = class {
        constructor() {
          this.modal = null;
          this.stats = {
            lifetimeAudioMs: 0,
            lifetimeVideoMs: 0,
            totalRecordings: 0
          };
          this.milestones = [
            { id: "first", name: "Sound Engineer", req: "1st Recording Uploaded", check: (s) => s.totalRecordings >= 1 },
            { id: "audio", name: "Analog Lover", req: "100 Minutes Audio Record", check: (s) => s.lifetimeAudioMs >= 6e6 },
            { id: "video", name: "Cinematographer", req: "100 Minutes Video Record", check: (s) => s.lifetimeVideoMs >= 6e6 },
            { id: "veteran", name: "Studio Veteran", req: "500 Minutes Total Usage", check: (s) => s.lifetimeAudioMs + s.lifetimeVideoMs >= 3e7 },
            { id: "legend", name: "Legendary Producer", req: "24 Hours Total Studio Time", check: (s) => s.lifetimeAudioMs + s.lifetimeVideoMs >= 864e5 }
          ];
          this.init();
        }
        async init() {
          await this.loadStats();
          this.createModal();
          this.attachTrigger();
          this.updateBadge();
        }
        async loadStats() {
          const result = await chrome.storage.local.get(["stats", "recordings"]);
          if (result.stats) {
            this.stats = {
              lifetimeAudioMs: result.stats.lifetimeAudioMs || 0,
              lifetimeVideoMs: result.stats.lifetimeVideoMs || 0,
              totalRecordings: result.stats.totalRecordings || 0
            };
          } else if (result.recordings && result.recordings.length > 0) {
            let audioMs = 0;
            let videoMs = 0;
            result.recordings.forEach((rec) => {
              if (rec.type === "audio") audioMs += rec.durationMs || 0;
              else if (rec.type === "video") videoMs += rec.durationMs || 0;
            });
            this.stats = {
              lifetimeAudioMs: audioMs,
              lifetimeVideoMs: videoMs,
              totalRecordings: result.recordings.length
            };
            await chrome.storage.local.set({ stats: this.stats });
          }
        }
        updateBadge() {
          const rankText = document.getElementById("badge-rank-text");
          if (rankText) {
            const rank = this.calculateRank();
            rankText.textContent = rank.name;
          }
        }
        calculateRank() {
          const totalMinutes = (this.stats.lifetimeAudioMs + this.stats.lifetimeVideoMs) / 6e4;
          if (totalMinutes >= 1440) return { name: "PRO-ENGINEER", level: 4 };
          if (totalMinutes >= 300) return { name: "STUDIO-MASTER", level: 3 };
          if (totalMinutes >= 60) return { name: "SOUND-ARTIST", level: 2 };
          return { name: "JUNIOR-OP", level: 1 };
        }
        createModal() {
          if (document.getElementById("achievement-modal")) return;
          this.modal = document.createElement("div");
          this.modal.id = "achievement-modal";
          this.modal.className = "modal-container";
          const rank = this.calculateRank();
          const audioTime = this.formatTime(this.stats.lifetimeAudioMs);
          const videoTime = this.formatTime(this.stats.lifetimeVideoMs);
          this.modal.innerHTML = `
            <div class="achievement-content-wrapper" style="margin: 0 auto; max-width: 360px; border-radius: 12px; overflow: hidden; position: relative;">
                <!-- Hero Section -->
                <div class="achievement-hero">
                    <!-- Premium Cyber-Knob Badge -->
                    <a href="https://github.com/NolanEYeee/Thoughtful-Voice" target="_blank" class="studio-badge-large" style="width: 100px; height: 100px; border-radius: 50%;">
                        <div class="lens-chamber"></div>
                        <div class="lens-reflection"></div>
                        
                        <!-- Center Icon -->
                        <div class="badge-icon-container">
                            <div class="badge-icon-glow"></div>
                            <img src="../../icons/Thoughtful_Voice_icon.png" class="app-icon-badge" />
                        </div>
                        
                        <!-- Studio Label -->
                        <div class="studio-tag">
                            STUDIO
                        </div>
                    </a>

                    <div class="achievement-rank-title" style="margin-top: 15px; color: #ff6b00; font-family: 'Arial Black', sans-serif; font-size: 18px; letter-spacing: 4px; text-shadow: 0 0 20px rgba(255,107,0,0.4);">
                        ${rank.name}
                    </div>
                </div>

                <!-- Content Area -->
                <div style="padding: 20px;">
                    <div class="stats-grid">
                        <div class="stat-item">
                            <div class="stat-label">
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" style="vertical-align: middle; margin-right: 4px;"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>
                                Audio Session
                            </div>
                            <div class="stat-value">${audioTime}</div>
                        </div>
                        <div class="stat-item">
                            <div class="stat-label">
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" style="vertical-align: middle; margin-right: 4px;"><path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"/></svg>
                                Video Session
                            </div>
                            <div class="stat-value">${videoTime}</div>
                        </div>
                    </div>

                    <div style="margin-top: 25px;">
                        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 15px;">
                            <div style="height: 1px; flex: 1; background: #333;"></div>
                            <div style="font-size: 8px; color: #555; text-transform: uppercase; letter-spacing: 2px; font-weight: bold;">Milestones</div>
                            <div style="height: 1px; flex: 1; background: #333;"></div>
                        </div>
                        
                        <div class="achievement-list">
                            ${this.renderMilestones()}
                        </div>
                    </div>

                    <button id="close-achievements" class="retro-btn primary" style="width: 100%; height: 40px; margin-top: 25px; font-size: 12px; letter-spacing: 2px;">EJECT STATION</button>
                </div>
            </div>
        `;
          document.body.appendChild(this.modal);
          const closeBtn = this.modal.querySelector("#close-achievements");
          if (closeBtn) {
            closeBtn.addEventListener("click", () => this.hide());
          }
          this.modal.addEventListener("click", (e) => {
            if (e.target === this.modal) this.hide();
          });
        }
        renderMilestones() {
          return this.milestones.map((m) => {
            const unlocked = m.check(this.stats);
            return `
                <div class="milestone-item ${unlocked ? "unlocked" : ""}">
                    <div class="milestone-icon">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                            ${unlocked ? '<path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>' : '<path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM9 6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9V6z"/>'}
                        </svg>
                    </div>
                    <div class="milestone-info">
                        <div class="milestone-name">${m.name}</div>
                        <div class="milestone-requirement">${m.req}</div>
                    </div>
                </div>
            `;
          }).join("");
        }
        formatTime(ms) {
          const totalSeconds = Math.floor(ms / 1e3);
          const h = Math.floor(totalSeconds / 3600);
          const m = Math.floor(totalSeconds % 3600 / 60);
          const s = totalSeconds % 60;
          if (h > 0) return `${h}h ${m}m ${s}s`;
          return `${m}m ${s}s`;
        }
        attachTrigger() {
          const trigger = document.getElementById("achievement-trigger");
          if (trigger) {
            trigger.addEventListener("click", () => this.show());
          }
        }
        async show() {
          await this.loadStats();
          this.updateModalContent();
          this.modal.classList.add("active");
          this.modal.classList.remove("hiding");
        }
        hide() {
          this.modal.classList.add("hiding");
          setTimeout(() => {
            this.modal.classList.remove("active");
            this.modal.classList.remove("hiding");
          }, 300);
        }
        updateModalContent() {
          const rank = this.calculateRank();
          const audioTime = this.formatTime(this.stats.lifetimeAudioMs);
          const videoTime = this.formatTime(this.stats.lifetimeVideoMs);
          const statValues = this.modal.querySelectorAll(".stat-value");
          if (statValues[0]) statValues[0].textContent = audioTime;
          if (statValues[1]) statValues[1].textContent = videoTime;
          const rankTitle = this.modal.querySelector(".achievement-rank-title");
          if (rankTitle) rankTitle.textContent = rank.name;
          const list = this.modal.querySelector(".achievement-list");
          if (list) {
            list.innerHTML = this.renderMilestones();
          }
          this.updateBadge();
        }
      };
    }
  });

  // src/popup/popup.js
  var require_popup = __commonJS({
    "src/popup/popup.js"() {
      init_storage();
      init_strategies();
      init_achievements();
      var initialDataPromise = chrome.storage.local.get(["recordings", "settings"]);
      var isShiftPressed = false;
      var allRecordings = [];
      var displayedCount = 0;
      var loadMoreCount = 7;
      var isLoading = false;
      var hasMoreToLoad = false;
      var modalTimeout = null;
      var DEFAULT_SETTINGS = {
        promptText: "Please answer based on this audio",
        maxRecordings: 10,
        uiStyle: "aesthetic",
        autoUpdateCheck: false,
        video: { codec: "vp9", resolution: "1080p", bitrate: 4e3, fps: 60, timeslice: 1e3, mutedByDefault: true },
        audio: { sampleRate: 44100, bufferSize: 4096, systemAudioEnabled: true }
      };
      function getMergedSettings(stored) {
        const settings2 = stored || {};
        return {
          promptText: settings2.promptText || DEFAULT_SETTINGS.promptText,
          maxRecordings: settings2.maxRecordings || DEFAULT_SETTINGS.maxRecordings,
          uiStyle: settings2.uiStyle || DEFAULT_SETTINGS.uiStyle,
          autoUpdateCheck: settings2.autoUpdateCheck !== void 0 ? settings2.autoUpdateCheck : DEFAULT_SETTINGS.autoUpdateCheck,
          video: { ...DEFAULT_SETTINGS.video, ...settings2.video || {} },
          audio: { ...DEFAULT_SETTINGS.audio, ...settings2.audio || {} }
        };
      }
      var storageQueue = Promise.resolve();
      async function queueStorageOperation(operation) {
        storageQueue = storageQueue.then(async () => {
          try {
            await operation();
          } catch (err) {
            console.error("Storage operation failed:", err);
          }
        });
        return storageQueue;
      }
      var isProcessingReveal = false;
      var processRevealTick = () => {
        const pending = Array.from(document.querySelectorAll(
          '.tape-card[data-ready="true"]:not(.revealed):not(.revealed-complete), .crt-card[data-ready="true"]:not(.revealed):not(.revealed-complete)'
        ));
        if (pending.length === 0) {
          isProcessingReveal = false;
          return;
        }
        isProcessingReveal = true;
        pending.sort((a, b) => {
          const position = a.compareDocumentPosition(b);
          if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
          if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
          return 0;
        });
        const nextToReveal = pending[0];
        delete nextToReveal.dataset.ready;
        requestAnimationFrame(() => {
          if (nextToReveal) {
            nextToReveal.classList.add("revealed");
            let hasCompleted = false;
            const completeReveal = () => {
              if (hasCompleted) return;
              hasCompleted = true;
              nextToReveal.classList.remove("revealed");
              nextToReveal.classList.add("revealed-complete");
            };
            nextToReveal.addEventListener("animationend", completeReveal, { once: true });
            setTimeout(completeReveal, 700);
          }
          setTimeout(processRevealTick, 60);
        });
      };
      var revealObserver = new IntersectionObserver((entries) => {
        let triggered = false;
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.dataset.ready = "true";
            revealObserver.unobserve(entry.target);
            triggered = true;
          }
        });
        if (triggered && !isProcessingReveal) {
          processRevealTick();
        }
      }, {
        threshold: 0.01,
        rootMargin: "0px 0px 300px 0px"
        // Massive buffer to collect sorted items before they hit the eye
      });
      function updateShiftKeyFeedback() {
        const deleteButtons = document.querySelectorAll(".retro-btn.delete");
        deleteButtons.forEach((btn) => {
          if (isShiftPressed) {
            btn.classList.add("shift-ready");
            btn.title = "Click to delete immediately (Shift held)";
          } else {
            btn.classList.remove("shift-ready");
            btn.title = "Delete (Hold Shift for quick delete)";
          }
        });
      }
      document.addEventListener("keydown", (e) => {
        if (e.key === "Shift" && !isShiftPressed) {
          isShiftPressed = true;
          updateShiftKeyFeedback();
        }
      });
      document.addEventListener("keyup", (e) => {
        if (e.key === "Shift") {
          isShiftPressed = false;
          updateShiftKeyFeedback();
        }
      });
      window.addEventListener("blur", () => {
        isShiftPressed = false;
        updateShiftKeyFeedback();
      });
      function showConfirmModal(message, onConfirm, onCancel) {
        let modal = document.getElementById("confirm-modal");
        if (!modal) {
          modal = document.createElement("div");
          modal.id = "confirm-modal";
          modal.className = "modal-container";
          modal.innerHTML = `
            <div class="modal-box" style="max-width: 320px; top: 20%;">
                <div class="modal-hero" style="padding: 20px;">
                    <div class="confirm-icon" style="color: #ff6b00; margin-bottom: 10px;">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
                        </svg>
                    </div>
                    <h2 style="font-size: 14px; color: #eee; letter-spacing: 1px;">CONFIRM ACTION</h2>
                </div>
                <div class="modal-body" style="padding: 20px; text-align: center;">
                    <div class="confirm-message" style="color: #999; font-size: 11px; line-height: 1.6; margin-bottom: 20px;"></div>
                    <div style="display: flex; gap: 10px;">
                        <button class="retro-btn cancel" style="flex: 1; height: 36px;">NO, CANCEL</button>
                        <button class="retro-btn primary confirm" style="flex: 1; height: 36px;">YES, EJECT</button>
                    </div>
                </div>
            </div>
        `;
          document.body.appendChild(modal);
        }
        const messageEl = modal.querySelector(".confirm-message");
        const confirmBtn = modal.querySelector(".confirm");
        const cancelBtn = modal.querySelector(".cancel");
        messageEl.textContent = message;
        modal.classList.add("active");
        modal.classList.remove("hiding");
        const newConfirmBtn = confirmBtn.cloneNode(true);
        const newCancelBtn = cancelBtn.cloneNode(true);
        confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
        cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
        const closeModal = () => {
          if (modalTimeout) clearTimeout(modalTimeout);
          modal.classList.add("hiding");
          modalTimeout = setTimeout(() => {
            modal.classList.remove("active");
            modal.classList.remove("hiding");
            modalTimeout = null;
          }, 300);
        };
        if (modalTimeout) {
          clearTimeout(modalTimeout);
          modalTimeout = null;
        }
        newConfirmBtn.addEventListener("click", () => {
          closeModal();
          if (onConfirm) onConfirm();
        });
        newCancelBtn.addEventListener("click", () => {
          closeModal();
          if (onCancel) onCancel();
        });
        modal.addEventListener("click", (e) => {
          if (e.target === modal) {
            closeModal();
            if (onCancel) onCancel();
          }
        });
      }
      async function loadRecordings(dataOverride = null) {
        let isOnSupportedSite = false;
        try {
          const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
          const currentUrl = activeTab?.url || activeTab?.pendingUrl || "";
          if (currentUrl) {
            isOnSupportedSite = isUrlSupported(currentUrl);
          } else if (activeTab?.id) {
            try {
              const pingRes = await chrome.tabs.sendMessage(activeTab.id, { action: "ping" });
              isOnSupportedSite = Boolean(pingRes?.ok);
            } catch {
              isOnSupportedSite = false;
            }
          }
          console.log("Current tab supported for insertion:", isOnSupportedSite, currentUrl);
        } catch (error) {
          console.warn("Failed to detect current tab:", error);
        }
        window.isOnSupportedSite = isOnSupportedSite;
        if (dataOverride) {
          recordings = dataOverride.recordings || [];
          settings = getMergedSettings(dataOverride.settings);
        } else {
          const result = await chrome.storage.local.get(["recordings", "settings"]);
          recordings = result.recordings || [];
          settings = getMergedSettings(result.settings);
        }
        window.settings = settings;
        document.body.classList.remove("ui-style-simple", "ui-style-aesthetic", "ui-style-aesthetic-old");
        document.body.classList.add(`ui-style-${settings.uiStyle || "aesthetic"}`);
        recordings.sort((a, b) => b.timestamp - a.timestamp);
        allRecordings = recordings;
        displayedCount = 0;
        const list = document.getElementById("list");
        list.innerHTML = "";
        const priorityCount = Math.min(5, recordings.length);
        if (priorityCount > 0) {
          await renderBatch(0, priorityCount, 0);
        } else {
          list.innerHTML = getEmptyStateHTML();
        }
        requestAnimationFrame(() => {
          const maxToKeep = settings.maxRecordings || 10;
          loadMoreCount = Math.max(1, maxToKeep - 5);
          const deferMethod = window.requestIdleCallback || ((cb) => setTimeout(cb, 200));
          deferMethod(() => {
            if (recordings.some((r) => r.audioData)) {
              migrateToSplitStorage(recordings);
            }
            if (typeof window.initSecondarySystems === "function") {
              try {
                window.initSecondarySystems();
              } catch (err) {
                console.error("Failed to initialize secondary systems:", err);
              }
            }
            isLoading = true;
            const fillCount = Math.max(0, recordings.length - priorityCount);
            if (fillCount > 0) {
              renderBatch(priorityCount, Math.min(fillCount, 10), 30).then(() => {
                isLoading = false;
              }).catch((err) => {
                console.error("Batch render error:", err);
                isLoading = false;
              });
            } else {
              isLoading = false;
            }
          });
          setupScrollListener();
        });
      }
      function base64ToBlob(base64, type) {
        const parts = base64.split(";base64,");
        const contentType = parts[0].split(":")[1];
        const raw = window.atob(parts[1]);
        const rawLength = raw.length;
        const uInt8Array = new Uint8Array(rawLength);
        for (let i = 0; i < rawLength; ++i) {
          uInt8Array[i] = raw.charCodeAt(i);
        }
        return new Blob([uInt8Array], { type: contentType || type });
      }
      var objectUrls = /* @__PURE__ */ new Set();
      function cleanupObjectUrls() {
        objectUrls.forEach((url) => URL.revokeObjectURL(url));
        objectUrls.clear();
      }
      window.addEventListener("unload", cleanupObjectUrls);
      async function renderBatch(startIndex, count, customDelay = 30) {
        const list = document.getElementById("list");
        const endIndex = Math.min(startIndex + count, allRecordings.length);
        for (let i = startIndex; i < endIndex; i++) {
          const item = allRecordings[i];
          const date = new Date(item.timestamp);
          const dateKey = date.toLocaleDateString();
          let groupContainer = document.getElementById(`group-${dateKey.replace(/\//g, "-")}`);
          if (!groupContainer) {
            groupContainer = document.createElement("div");
            groupContainer.className = "recording-group";
            groupContainer.id = `group-${dateKey.replace(/\//g, "-")}`;
            list.appendChild(groupContainer);
          }
          const el = createRecordingElement(item, i, true);
          groupContainer.appendChild(el);
          revealObserver.observe(el);
          const mediaElem = el.querySelector("audio, video");
          const downloadBtn = el.querySelector("a.retro-btn[download]");
          const injectData = async () => {
            if (el.dataset.mediaLoaded === "true" || el.dataset.loading === "true") return;
            el.dataset.loading = "true";
            try {
              let finalData = item.audioData;
              if (!finalData) {
                const dataResult = await chrome.storage.local.get(`rec_data_${item.timestamp}`);
                finalData = dataResult[`rec_data_${item.timestamp}`];
              }
              if (finalData) {
                const { mimeType } = resolveRecordingMediaMeta(item);
                const blob = base64ToBlob(finalData, mimeType);
                const objectUrl = URL.createObjectURL(blob);
                objectUrls.add(objectUrl);
                if (mediaElem) {
                  mediaElem.src = objectUrl;
                  mediaElem.dataset.originalBase64 = "true";
                }
                if (downloadBtn) {
                  downloadBtn.href = objectUrl;
                }
                el.dataset.mediaLoaded = "true";
                if (mediaElem) mediaElem.load();
              }
            } catch (err) {
              console.error("Failed to inject media data:", err);
            } finally {
              el.dataset.loading = "false";
            }
          };
          el.injectMediaData = injectData;
          if (item.type === "audio") {
            const backgroundLoadDelay = 1e3 + i * 200;
            setTimeout(injectData, backgroundLoadDelay);
          } else {
          }
          attachListenersToElement(el, allRecordings, injectData);
          displayedCount = i + 1;
          hasMoreToLoad = displayedCount < allRecordings.length;
          if (i < endIndex - 1 && customDelay > 0) {
            await new Promise((resolve) => setTimeout(resolve, customDelay));
          }
        }
      }
      function setupScrollListener() {
        const scrollContainer = document.querySelector(".content-scroll");
        if (!scrollContainer) return;
        scrollContainer.removeEventListener("scroll", handleScroll);
        scrollContainer.addEventListener("scroll", handleScroll);
      }
      function handleScroll(e) {
        checkAndLoadMore();
      }
      async function checkAndLoadMore() {
        const scrollContainer = document.querySelector(".content-scroll");
        if (!scrollContainer || isLoading || !hasMoreToLoad) return;
        const scrollTop = scrollContainer.scrollTop;
        const scrollHeight = scrollContainer.scrollHeight;
        const clientHeight = scrollContainer.clientHeight;
        const distanceToBottom = scrollHeight - scrollTop - clientHeight;
        if (distanceToBottom < 150 || scrollHeight <= clientHeight) {
          await loadMoreRecordings();
        }
      }
      async function loadMoreRecordings() {
        if (!hasMoreToLoad || isLoading) return;
        isLoading = true;
        const countToLoad = Math.min(loadMoreCount, allRecordings.length - displayedCount);
        await renderBatch(displayedCount, countToLoad, 100);
        isLoading = false;
      }
      function createRecordingElement(rec, index, lazyMedia = false) {
        const isVideo = rec.type === "video";
        const date = new Date(rec.timestamp);
        const mediaSrc = lazyMedia ? "" : rec.audioData;
        const dateStr = date.toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" });
        const timeStr = date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
        const div = document.createElement("div");
        if (isVideo) {
          div.className = "crt-card";
          div.dataset.id = rec.timestamp;
          const siteName = (rec.site || "VIDEO").toUpperCase();
          const siteLabel = rec.url ? `<a href="${rec.url}" target="_blank" class="site-link" title="Open ${siteName} chat">\u{1F4F9} ${siteName}</a>` : `<span>\u{1F4F9} ${siteName}</span>`;
          div.innerHTML = `
            <div class="viewfinder-label">
                <div class="label-left">${siteLabel}</div>
                <div class="label-right">${dateStr}</div>
            </div>
            <div class="crt-screen">
                <div class="crt-overlay"></div>
                <div class="crt-play-overlay">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="white" style="opacity: 0.8; filter: drop-shadow(0 0 10px rgba(0,0,0,0.5));">
                        <path d="M8 5v14l11-7z"/>
                    </svg>
                </div>
                <div class="crt-loader">
                    <div class="spinner"></div>
                    <span>Buffering Video...</span>
                </div>
                <video ${window.settings?.video?.mutedByDefault ? "muted" : ""} src="${mediaSrc}" poster="${rec.thumbnail || ""}" preload="metadata"></video>
            </div>
            <div class="crt-controls">
                <div class="time-info">
                    <span class="time-display">${timeStr}</span>
                    <span class="time-display duration">${rec.durationString || "00:00"}</span>
                </div>
                <div class="control-group">
                    <a class="retro-btn" href="${mediaSrc}" download="${rec.filename || `video_${Date.now()}.${resolveRecordingMediaMeta(rec).format}`}" title="Download">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z"/>
                        </svg>
                    </a>
                    <button class="retro-btn insert" data-id="${rec.timestamp}" title="${window.isOnSupportedSite ? "Insert to current AI chat page" : "Only available on AI websites (Gemini, ChatGPT, etc.)"}" ${!window.isOnSupportedSite ? "disabled" : ""}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z"/>
                        </svg>
                    </button>
                    <button class="retro-btn delete" data-id="${rec.timestamp}" title="Delete">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
                        </svg>
                    </button>
                </div>
            </div>
        `;
        } else {
          div.className = "tape-card";
          div.dataset.id = rec.timestamp;
          const audioId = `audio-${index}`;
          const siteName = (rec.site || "AUDIO").toUpperCase();
          const siteLabel = rec.url ? `<a href="${rec.url}" target="_blank" class="site-link" title="Open ${siteName} chat">\u{1F399}\uFE0F ${siteName}</a>` : `\u{1F399}\uFE0F ${siteName}`;
          div.innerHTML = `
            <div class="tape-label">
                <div class="label-left">
                    <span class="tape-site-name">${siteLabel}</span>
                </div>
                <div class="label-right">${dateStr}</div>
            </div>
            <div class="tape-window" id="tape-win-${index}">
                 <div class="reel"></div>
                 <div class="reel"></div>
            </div>
            <div class="tape-controls">
                <audio id="${audioId}" src="${mediaSrc}" style="display:none;"></audio>
                <div class="time-info">
                    <span class="time-display">${timeStr}</span>
                    <span class="time-display duration">${rec.durationString || "00:00"}</span>
                </div>
                <div class="control-group">
                    <button class="retro-btn primary play-btn" data-id="${audioId}" data-win="tape-win-${index}" title="Play">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M8 5v14l11-7z"/>
                        </svg>
                    </button>
                    <a class="retro-btn" href="${rec.audioData || ""}" download="${rec.filename || `audio_${Date.now()}.${resolveRecordingMediaMeta(rec).format}`}" title="Download">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z"/>
                        </svg>
                    </a>
                    <button class="retro-btn insert" data-id="${rec.timestamp}" title="${window.isOnSupportedSite ? "Insert to current AI chat page" : "Only available on AI websites (Gemini, ChatGPT, etc.)"}" ${!window.isOnSupportedSite ? "disabled" : ""}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z"/>
                        </svg>
                    </button>
                    <button class="retro-btn delete" data-id="${rec.timestamp}" title="Delete">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
                        </svg>
                    </button>
                </div>
            </div>
        `;
        }
        return div;
      }
      function attachListenersToElement(element, recordings2, injectDataFallback) {
        const deleteBtn = element.querySelector(".retro-btn.delete");
        if (deleteBtn) {
          deleteBtn.title = "Delete (Hold Shift for quick delete)";
          deleteBtn.onclick = async (e) => {
            const timestamp = parseInt(deleteBtn.dataset.id);
            if (isNaN(timestamp)) return;
            const performDelete = async () => {
              const card = deleteBtn.closest(".tape-card, .crt-card");
              const isVideoCard = card?.classList.contains("crt-card");
              const group = card?.parentElement;
              const storagePromise = timestamp ? queueStorageOperation(async () => {
                const result = await chrome.storage.local.get(["recordings", "stats"]);
                const currentRecordings = result.recordings || [];
                const foundIndex = currentRecordings.findIndex((r) => r.timestamp === timestamp);
                if (foundIndex !== -1) {
                  currentRecordings.splice(foundIndex, 1);
                  const stats = result.stats || {};
                  if (stats.totalRecordings > 0) stats.totalRecordings -= 1;
                  const removePayload = [`rec_data_${timestamp}`];
                  await chrome.storage.local.remove(removePayload);
                  await chrome.storage.local.set({ recordings: currentRecordings, stats });
                  allRecordings = currentRecordings;
                  displayedCount = Math.max(0, displayedCount - 1);
                  hasMoreToLoad = displayedCount < allRecordings.length;
                }
              }) : Promise.resolve();
              const isLastInGroup = group && group.querySelectorAll(".tape-card, .crt-card").length === 1;
              if (card) {
                const height = card.offsetHeight;
                card.style.maxHeight = height + "px";
                card.style.transition = "all 0.5s cubic-bezier(0.4, 0, 0.2, 1)";
                if (isLastInGroup) {
                  group.style.transition = "margin-bottom 0.5s cubic-bezier(0.4, 0, 0.2, 1)";
                }
                void card.offsetHeight;
                card.classList.add("recording-deleting");
                card.style.maxHeight = "0px";
                card.style.marginBottom = "0px";
                card.style.marginTop = "0px";
                card.style.paddingTop = "0px";
                card.style.paddingBottom = "0px";
                card.style.opacity = "0";
                if (isLastInGroup) {
                  group.style.marginBottom = "0px";
                }
                await Promise.all([
                  new Promise((resolve) => setTimeout(resolve, 650)),
                  storagePromise
                ]);
              } else {
                await storagePromise;
              }
              if (card) {
                card.remove();
                if (group && group.classList.contains("recording-group") && group.querySelectorAll(".tape-card, .crt-card").length === 0) {
                  group.remove();
                }
              }
              const list = document.getElementById("list");
              if (allRecordings.length === 0 && list) {
                list.style.transition = "opacity 0.3s ease-out";
                list.style.opacity = "0";
                setTimeout(() => {
                  list.innerHTML = getEmptyStateHTML();
                  requestAnimationFrame(() => {
                    list.style.opacity = "1";
                  });
                }, 350);
              } else if (hasMoreToLoad) {
                requestAnimationFrame(() => {
                  checkAndLoadMore();
                });
              }
            };
            if (e.shiftKey) {
              await performDelete();
            } else {
              showConfirmModal("Eject and destroy this tape?", performDelete);
            }
          };
        }
        const videoElem = element.querySelector("video");
        if (videoElem) {
          const playOverlay = element.querySelector(".crt-play-overlay");
          let isDataTriggeredPlay = false;
          const triggerLoadAndPlay = async () => {
            if (element.dataset.mediaLoaded === "true" || element.dataset.loading === "true") return;
            element.classList.add("loading-data");
            if (playOverlay) playOverlay.style.display = "none";
            try {
              await injectDataFallback();
              videoElem.controls = true;
              isDataTriggeredPlay = true;
              await videoElem.play();
            } catch (err) {
              console.warn("Playback after load failed:", err);
            } finally {
              element.classList.remove("loading-data");
              isDataTriggeredPlay = false;
            }
          };
          const crtScreen = element.querySelector(".crt-screen");
          const handleScreenClick = (e) => {
            if (element.dataset.mediaLoaded === "true") {
              return;
            }
            triggerLoadAndPlay();
          };
          if (crtScreen) {
            crtScreen.addEventListener("click", handleScreenClick);
          }
          videoElem.addEventListener("play", async (e) => {
            if (element.dataset.mediaLoaded !== "true" && !isDataTriggeredPlay) {
              videoElem.pause();
              await triggerLoadAndPlay();
            } else if (element.dataset.mediaLoaded === "true") {
              if (playOverlay) playOverlay.style.display = "none";
            }
          });
          if (element.dataset.mediaLoaded === "true") {
            videoElem.controls = true;
            if (playOverlay) playOverlay.style.display = "none";
          }
        }
        const playBtn = element.querySelector(".play-btn");
        if (playBtn) {
          playBtn.onclick = async (e) => {
            if (injectDataFallback && element.dataset.mediaLoaded !== "true") {
              await injectDataFallback();
            }
            const audioId = playBtn.dataset.id;
            const winId = playBtn.dataset.win;
            const audio = document.getElementById(audioId);
            const tapeWindow = document.getElementById(winId);
            if (audio.paused) {
              document.querySelectorAll("audio").forEach((a) => {
                if (a !== audio) {
                  a.pause();
                  a.currentTime = 0;
                }
              });
              document.querySelectorAll(".tape-window").forEach((w) => w.classList.remove("playing"));
              document.querySelectorAll(".play-btn").forEach((b) => {
                b.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
              });
              audio.play();
              tapeWindow.classList.add("playing");
              playBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
            } else {
              audio.pause();
              tapeWindow.classList.remove("playing");
              playBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
            }
            audio.onended = () => {
              tapeWindow.classList.remove("playing");
              playBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
            };
          };
        }
        const downloadBtn = element.querySelector("a.retro-btn[download]");
        if (downloadBtn) {
          downloadBtn.onclick = async (e) => {
            if (element.dataset.mediaLoaded !== "true") {
              e.preventDefault();
              await injectDataFallback();
              downloadBtn.click();
            }
          };
        }
        const insertBtn = element.querySelector(".retro-btn.insert");
        if (insertBtn) {
          const defaultInsertIcon = insertBtn.innerHTML;
          insertBtn.onclick = async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const timestamp = parseInt(insertBtn.dataset.id);
            const recording = allRecordings.find((r) => r.timestamp === timestamp) || recordings2.find((r) => r.timestamp === timestamp);
            if (!recording) {
              console.error("Recording not found:", timestamp);
              return;
            }
            insertBtn.classList.remove("success", "error");
            insertBtn.classList.add("loading");
            insertBtn.disabled = true;
            insertBtn.innerHTML = `<svg class="insert-spin" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 2a10 10 0 1 0 10 10"/></svg>`;
            const finishFeedback = (state, tooltip) => {
              insertBtn.classList.remove("loading");
              insertBtn.classList.add(state);
              insertBtn.disabled = false;
              insertBtn.innerHTML = state === "success" ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>` : `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>`;
              if (tooltip) insertBtn.title = tooltip;
              setTimeout(() => {
                insertBtn.classList.remove(state);
                insertBtn.innerHTML = defaultInsertIcon;
                insertBtn.title = "Insert to current AI chat page";
              }, 2e3);
            };
            try {
              let fileData = recording.audioData || null;
              if (!fileData) {
                const dataKey = `rec_data_${timestamp}`;
                const dataResult = await chrome.storage.local.get(dataKey);
                fileData = dataResult[dataKey] || null;
              }
              if (!fileData) {
                const mediaElem = element.querySelector("audio, video");
                if (mediaElem && mediaElem.src && mediaElem.src.startsWith("blob:")) {
                  const response2 = await fetch(mediaElem.src);
                  const blob = await response2.blob();
                  fileData = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(blob);
                  });
                }
              }
              if (!fileData) {
                console.error("No file data available for insertion (quota may have evicted raw media)");
                finishFeedback("error", "Media data missing in storage");
                return;
              }
              const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
              if (!activeTab?.id) {
                finishFeedback("error", "No active tab found");
                return;
              }
              const { format: resolvedFormat, mimeType: resolvedMimeType } = resolveRecordingMediaMeta(recording);
              const response = await chrome.tabs.sendMessage(activeTab.id, {
                action: "insertFile",
                fileData,
                fileType: resolvedMimeType,
                filename: recording.filename || `recording_${timestamp}.${resolvedFormat}`
              });
              if (response && response.success) {
                finishFeedback("success", "Inserted!");
              } else {
                console.error("Insert failed:", response?.error || "Unknown error");
                finishFeedback("error", response?.error || "Upload failed");
              }
            } catch (err) {
              console.error("Failed to send insert message:", err);
              finishFeedback("error", "Please refresh the AI tab and try again");
            }
          };
        }
        updateShiftKeyFeedback();
      }
      async function migrateToSplitStorage(recordings2) {
        console.log("Initiating background migration to split storage...");
        const updatedRecordings = [...recordings2];
        let migratedAny = false;
        for (let i = 0; i < updatedRecordings.length; i++) {
          const rec = updatedRecordings[i];
          if (rec.audioData) {
            const dataKey = `rec_data_${rec.timestamp}`;
            const payload = { [dataKey]: rec.audioData };
            try {
              await chrome.storage.local.set(payload);
              delete rec.audioData;
              migratedAny = true;
              console.log(`Migrated recording ${rec.timestamp} to separate key.`);
            } catch (err) {
              console.error("Migration failed for item:", rec.timestamp, err);
            }
          }
        }
        if (migratedAny) {
          await chrome.storage.local.set({ recordings: updatedRecordings });
          allRecordings = updatedRecordings;
          console.log("Split storage migration complete.");
        }
      }
      document.addEventListener("DOMContentLoaded", () => {
        window.initSecondarySystems = () => {
          try {
            window.achievementSystem = new AchievementSystem();
            setupSettings();
          } catch (err) {
            console.error("Secondary systems init error:", err);
          }
          delete window.initSecondarySystems;
        };
        loadRecordings();
      });
      async function setupSettings() {
        const settingsBtn = document.getElementById("settings-btn");
        const modal = document.getElementById("settings-modal");
        const cancelBtn = document.getElementById("cancel-settings");
        const saveBtn = document.getElementById("save-settings");
        const resetBtn = document.getElementById("reset-settings");
        const clearAllBtn = document.getElementById("clear-all-recordings");
        const promptInput = document.getElementById("prompt-text");
        const videoCodec = document.getElementById("video-codec");
        const videoResolution = document.getElementById("video-resolution");
        const audioFormat = document.getElementById("audio-format");
        const audioSampleRate = document.getElementById("audio-sample-rate");
        const maxRecordingsInput = document.getElementById("max-recordings");
        const uiStyleSelect = document.getElementById("ui-style");
        const videoBitrate = document.getElementById("video-bitrate");
        const videoFps = document.getElementById("video-fps");
        const videoTimeslice = document.getElementById("video-timeslice");
        const audioBufferSize = document.getElementById("audio-buffer-size");
        const systemAudioEnabled = document.getElementById("system-audio-enabled");
        const autoUpdateCheck = document.getElementById("auto-update-check");
        const videoMutedDefault = document.getElementById("video-muted-default");
        if (videoBitrate) {
          videoBitrate.oninput = () => {
            const bitrateValue = document.getElementById("bitrate-value");
            if (bitrateValue) bitrateValue.textContent = videoBitrate.value;
          };
        }
        if (maxRecordingsInput) {
          maxRecordingsInput.oninput = () => {
            if (maxRecordingsInput.value > 25) {
              maxRecordingsInput.value = 25;
            } else if (maxRecordingsInput.value < 1 && maxRecordingsInput.value !== "") {
              maxRecordingsInput.value = 1;
            }
          };
        }
        async function loadSettings() {
          const result = await chrome.storage.local.get(["settings"]);
          const merged = getMergedSettings(result.settings);
          if (promptInput) promptInput.value = merged.promptText;
          if (maxRecordingsInput) maxRecordingsInput.value = merged.maxRecordings;
          if (videoCodec) videoCodec.value = merged.video.codec || "mp4";
          if (videoResolution) videoResolution.value = merged.video.resolution;
          if (audioFormat) audioFormat.value = merged.audio.format || "wav";
          if (audioSampleRate) audioSampleRate.value = merged.audio.sampleRate;
          if (uiStyleSelect) uiStyleSelect.value = merged.uiStyle;
          const bitrateValue = document.getElementById("bitrate-value");
          if (bitrateValue && videoBitrate) {
            videoBitrate.value = merged.video.bitrate;
            bitrateValue.textContent = merged.video.bitrate;
          }
          if (videoFps) videoFps.value = merged.video.fps;
          if (videoTimeslice) videoTimeslice.value = merged.video.timeslice;
          if (audioBufferSize) audioBufferSize.value = merged.audio.bufferSize;
          if (systemAudioEnabled) systemAudioEnabled.checked = merged.audio.systemAudioEnabled !== false;
          if (autoUpdateCheck) autoUpdateCheck.checked = merged.autoUpdateCheck === true;
          if (videoMutedDefault) videoMutedDefault.checked = merged.video.mutedByDefault !== false;
          window.settings = merged;
        }
        async function saveSettings() {
          let maxVal = parseInt(maxRecordingsInput?.value) || 10;
          if (maxVal > 25) maxVal = 25;
          const settings2 = {
            promptText: promptInput.value,
            maxRecordings: maxVal,
            uiStyle: uiStyleSelect?.value || "aesthetic",
            autoUpdateCheck: !!autoUpdateCheck?.checked,
            video: {
              codec: videoCodec.value,
              resolution: videoResolution.value,
              bitrate: parseInt(videoBitrate.value),
              fps: parseInt(videoFps.value),
              timeslice: parseInt(videoTimeslice.value),
              mutedByDefault: !!videoMutedDefault?.checked
            },
            audio: {
              format: audioFormat?.value || "wav",
              sampleRate: parseInt(audioSampleRate.value),
              bufferSize: parseInt(audioBufferSize.value),
              systemAudioEnabled: systemAudioEnabled?.checked !== false
            }
          };
          loadMoreCount = Math.max(1, settings2.maxRecordings - 1);
          window.settings = settings2;
          document.querySelectorAll(".crt-card video").forEach((v) => {
            v.muted = settings2.video.mutedByDefault;
          });
          document.body.classList.remove("ui-style-simple", "ui-style-aesthetic", "ui-style-aesthetic-old");
          document.body.classList.add(`ui-style-${settings2.uiStyle || "aesthetic"}`);
          await queueStorageOperation(async () => {
            await chrome.storage.local.set({ settings: settings2 });
            const result = await chrome.storage.local.get(["recordings"]);
            const recordings2 = result.recordings || [];
            if (recordings2.length > maxVal) {
              const toRemove = recordings2.slice(maxVal);
              const trimmedRecordings = recordings2.slice(0, maxVal);
              const removeKeys = toRemove.map((r) => `rec_data_${r.timestamp}`);
              await chrome.storage.local.remove(removeKeys);
              await chrome.storage.local.set({ recordings: trimmedRecordings });
              allRecordings = trimmedRecordings;
              setTimeout(() => loadRecordings(true), 10);
            }
          });
        }
        function openModal(modal2) {
          modal2.classList.add("active");
          modal2.classList.remove("hiding");
        }
        function closeModal(modal2) {
          modal2.classList.add("hiding");
          setTimeout(() => {
            modal2.classList.remove("active");
            modal2.classList.remove("hiding");
          }, 300);
        }
        if (settingsBtn) {
          settingsBtn.addEventListener("click", async () => {
            await loadSettings();
            if (clearAllBtn) {
              if (allRecordings.length === 0) {
                clearAllBtn.classList.add("disabled");
                clearAllBtn.innerText = "NO RECORDS TO PURGE";
              } else {
                clearAllBtn.classList.remove("disabled");
                clearAllBtn.innerText = "PURGE ALL STORAGE";
              }
            }
            openModal(modal);
          });
        }
        if (cancelBtn) {
          cancelBtn.addEventListener("click", () => {
            closeModal(modal);
          });
        }
        if (saveBtn) {
          saveBtn.addEventListener("click", async () => {
            await saveSettings();
            closeModal(modal);
          });
        }
        if (resetBtn) {
          resetBtn.addEventListener("click", async () => {
            showConfirmModal("Reset all settings to defaults?", async () => {
              await chrome.storage.local.remove(["settings"]);
              await loadSettings();
            });
          });
        }
        if (clearAllBtn) {
          clearAllBtn.addEventListener("click", () => {
            showConfirmModal("\u26A0\uFE0F Delete ALL recordings? This cannot be undone!", () => {
              showConfirmModal("Are you absolutely sure? All recordings will be permanently deleted!", async () => {
                const list = document.getElementById("list");
                if (list) {
                  list.style.transition = "opacity 0.4s ease-out, transform 0.4s ease-out";
                  list.style.opacity = "0";
                  list.style.transform = "translateY(15px)";
                }
                await queueStorageOperation(async () => {
                  const allKeysResult = await chrome.storage.local.get(null);
                  const allKeys = Object.keys(allKeysResult);
                  const keysToRemove = allKeys.filter((k) => k.startsWith("rec_data_") || k === "recordings" || k === "stats");
                  await chrome.storage.local.remove(keysToRemove);
                  const emptyStats = { totalRecordings: 0, lifetimeAudioMs: 0, lifetimeVideoMs: 0 };
                  await chrome.storage.local.set({
                    recordings: [],
                    stats: emptyStats
                  });
                  allRecordings = [];
                  displayedCount = 0;
                  hasMoreToLoad = false;
                  console.log("Storage purged successfully - Absolute Wipe");
                  if (window.achievementSystem) {
                    await window.achievementSystem.loadStats();
                    window.achievementSystem.updateBadge();
                    window.achievementSystem.updateModalContent?.();
                  }
                });
                if (list) {
                  setTimeout(() => {
                    list.innerHTML = getEmptyStateHTML();
                    list.style.opacity = "1";
                    list.style.transform = "translateY(0)";
                  }, 400);
                }
                closeModal(modal);
              });
            });
          });
        }
        const currentVersionEl = document.getElementById("current-version");
        if (currentVersionEl) {
          const version = chrome.runtime.getManifest().version;
          currentVersionEl.textContent = `v${version}`;
        }
        const manualUpdateBtn = document.getElementById("manual-update-check");
        if (manualUpdateBtn) {
          manualUpdateBtn.addEventListener("click", async () => {
            manualUpdateBtn.disabled = true;
            manualUpdateBtn.textContent = "CHECKING...";
            manualUpdateBtn.classList.add("loading");
            try {
              const hasUpdate = await checkForUpdatesManual();
              if (!hasUpdate) {
                manualUpdateBtn.textContent = "YOU'RE UP TO DATE!";
                manualUpdateBtn.classList.remove("loading");
                manualUpdateBtn.classList.add("success");
                setTimeout(() => {
                  manualUpdateBtn.textContent = "CHECK FOR UPDATES";
                  manualUpdateBtn.classList.remove("success");
                  manualUpdateBtn.disabled = false;
                }, 2e3);
              } else {
                manualUpdateBtn.textContent = "UPDATE AVAILABLE!";
                manualUpdateBtn.classList.remove("loading");
                manualUpdateBtn.classList.add("primary");
              }
            } catch (err) {
              console.error("Manual update check failed:", err);
              manualUpdateBtn.textContent = "CHECK FAILED";
              manualUpdateBtn.classList.remove("loading");
              manualUpdateBtn.classList.add("error");
              setTimeout(() => {
                manualUpdateBtn.textContent = "CHECK FOR UPDATES";
                manualUpdateBtn.classList.remove("error");
                manualUpdateBtn.disabled = false;
              }, 2e3);
            }
          });
        }
        const resultCheck = await chrome.storage.local.get(["settings"]);
        if (resultCheck.settings?.autoUpdateCheck === true) {
          checkForUpdates();
        }
        modal.addEventListener("click", (e) => {
          if (e.target == modal) closeModal(modal);
        });
      }
      async function checkForUpdates() {
        try {
          const response = await fetch("https://api.github.com/repos/NolanEYeee/Thoughtful-Voice/releases/latest");
          if (!response.ok) return;
          const data = await response.json();
          const latestVersion = data.tag_name.replace("v", "");
          const currentVersion = chrome.runtime.getManifest().version;
          if (compareVersions(latestVersion, currentVersion) > 0) {
            showUpdateBanner(data.tag_name, data.html_url);
          }
        } catch (err) {
          console.error("Update check failed:", err);
        }
      }
      async function checkForUpdatesManual() {
        const response = await fetch("https://api.github.com/repos/NolanEYeee/Thoughtful-Voice/releases/latest");
        if (!response.ok) throw new Error("Failed to fetch releases");
        const data = await response.json();
        const latestVersion = data.tag_name.replace("v", "");
        const currentVersion = chrome.runtime.getManifest().version;
        if (compareVersions(latestVersion, currentVersion) > 0) {
          showUpdateBanner(data.tag_name, data.html_url);
          return true;
        }
        return false;
      }
      function compareVersions(v1, v2) {
        const parts1 = v1.split(".").map(Number);
        const parts2 = v2.split(".").map(Number);
        for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
          const p1 = parts1[i] || 0;
          const p2 = parts2[i] || 0;
          if (p1 > p2) return 1;
          if (p1 < p2) return -1;
        }
        return 0;
      }
      function showUpdateBanner(tagName, url) {
        const container = document.getElementById("update-notification");
        if (!container) return;
        container.innerHTML = `
        <div class="settings-card" style="border: 1px solid var(--walkman-accent); background: rgba(255,107,0,0.1); position: relative; overflow: hidden; animation: contentPopIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;">
            <div style="position: absolute; top: 0; left: 0; width: 3px; height: 100%; background: var(--walkman-accent);"></div>
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px;">
                <div style="flex: 1;">
                    <div style="font-size: 11px; font-weight: bold; color: var(--walkman-accent); margin-bottom: 2px;">NEW RELEASE: ${tagName}</div>
                    <div style="font-size: 10px; color: #888; font-family: 'Arial Narrow', sans-serif;">A newer version of Thoughtful Voice is ready.</div>
                </div>
                <div style="display: flex; gap: 6px;">
                    <a href="${url}" target="_blank" class="retro-btn primary" style="height: 28px; min-width: 50px; font-size: 9px;">GET</a>
                    <button id="close-update-banner" class="retro-btn" style="height: 28px; width: 28px; padding: 0; font-size: 14px;">\xD7</button>
                </div>
            </div>
        </div>
    `;
        container.style.display = "block";
        const closeBtn = document.getElementById("close-update-banner");
        if (closeBtn) {
          closeBtn.onclick = () => {
            container.style.animation = "contentPopOut 0.2s ease-in forwards";
            setTimeout(() => {
              container.style.display = "none";
            }, 200);
          };
        }
      }
      function getEmptyStateHTML() {
        return `
        <div class="empty-deck" style="opacity: 0; transform: scale(0.98); transition: all 0.6s cubic-bezier(0.2, 0, 0.2, 1); animation: emptyFadeIn 0.8s forwards;">
            <style>
                @keyframes emptyFadeIn {
                    to { opacity: 1; transform: scale(1); }
                }
            </style>
            <!-- Subtle Grid Background -->
            <div class="bg-grid"></div>

            <!-- Floating Particles -->
            <div class="particle-field">
                <div class="particle" style="top: 20%; left: 15%; animation-delay: 0s;"></div>
                <div class="particle" style="top: 60%; left: 75%; animation-delay: -4s;"></div>
                <div class="particle" style="top: 40%; left: 50%; animation-delay: -8s;"></div>
            </div>

            <!-- 1. RETRO TV -->
            <div class="floating-tv">
                <div class="tv-antenna">
                    <div class="antenna-rod"></div>
                    <div class="antenna-rod"></div>
                </div>
                <div class="tv-screen">
                    <div class="tv-static"></div>
                    <div class="tv-scanlines"></div>
                    <div class="tv-scan-beam"></div>
                    <div class="tv-content">NO SIGNAL</div>
                    <div class="tv-reflection"></div>
                </div>
                <div class="tv-knob-panel">
                    <div class="tv-knob"></div>
                    <div class="tv-knob"></div>
                </div>
            </div>

            <!-- Floating Camera (Upper Right) -->
            <div class="floating-camera">
                <div class="camera-body">
                    <div class="camera-flash"></div>
                    <div class="camera-viewfinder"></div>
                    <div class="lens-barrel">
                        <div class="lens-ring">
                            <div class="lens-glass"></div>
                        </div>
                    </div>
                    <div class="camera-grip"></div>
                    <div class="rec-indicator"></div>
                </div>
            </div>

            <!-- Central Master Deck -->
            <a href="https://github.com/NolanEYeee/Thoughtful-Voice" target="_blank" class="master-deck" style="text-decoration: none;">
                <div class="vu-strip">
                    <div class="vu-bar"></div>
                    <div class="vu-bar"></div>
                    <div class="vu-bar"></div>
                    <div class="vu-bar"></div>
                    <div class="vu-bar"></div>
                    <div class="vu-bar"></div>
                    <div class="vu-bar"></div>
                    <div class="vu-bar"></div>
                </div>
                <div class="void-window">
                    <div class="reel-container">
                        <div class="void-reel"></div>
                        <div class="void-reel"></div>
                    </div>
                </div>
                <div class="void-label">AUTO-REC</div>
            </a>

            <!-- Status -->
            <div class="status-block">
                <div class="status-main">[ DECK EMPTY ]</div>
                <div class="status-sub">Start recording to fill the archive</div>
                <div class="platform-pills">
                    <a href="https://gemini.google.com/" target="_blank" class="platform-pill">Gemini</a>
                    <a href="https://aistudio.google.com/" target="_blank" class="platform-pill">AI Studio</a>
                    <a href="https://chatgpt.com/" target="_blank" class="platform-pill">ChatGPT</a>
                    <a href="https://vertexaisearch.cloud.google.com/" target="_blank" class="platform-pill">Vertex AI</a>
                    <a href="https://poe.com/" target="_blank" class="platform-pill">Poe</a>
                </div>
            </div>

        </div>
    `;
      }
    }
  });
  require_popup();
})();
