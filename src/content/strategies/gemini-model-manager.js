/**
 * GeminiModelManager - Thoughtful Voice
 * 
 * High-craft, robust management for Gemini model selection:
 * 1. Native Star (⭐/☆) locking button injection in dropdown menu items.
 * 2. Persistent configuration in chrome.storage.local with independent decoupled states.
 * 3. Extended Thinking (思考模式) switch probing & reliable activation.
 * 4. Zero-delay Send Guarantee: Prompts pass through natively with 0ms delay
 *    when model and thinking mode are already aligned.
 * 5. Minimalist Safety Guard: Intervenes only during the brief transitional
 *    window when a switch is actively pending.
 */

export class GeminiModelManager {
    constructor() {
        this.storageKey = 'geminiModelLock';
        this.isBypassSend = false;
        this.isSwitching = false;
        this.pillEl = null;

        // Independent, decoupled lock preferences
        this.config = {
            lockedModel: null,       // 'flash' | 'pro' | 'lite' | null
            lockedModelName: null,   // e.g. 'Gemini 2.5 Flash'
            lockedThinking: false    // true if Extended thinking is locked
        };

        // Runtime state on active page
        this.runtimeState = {
            mainModel: null,       // 'flash', 'pro', 'lite'
            thinkingActive: false, // boolean
            isSynced: false        // true if DOM matches this.config
        };
    }

    /**
     * Initialize Gemini Model Manager
     */
    async init() {
        await this.loadConfig();
        this.listenToStorageChanges();
        this.createPill();
        this.initMenuObserver();
        this.initSendInterceptor();
        this.initRouteWatcher();
        this.initProactiveCheck();
        this.log("Initialized successfully with config:", this.config);
    }

    /**
     * Internal loggers with distinct prefix
     */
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

    /**
     * Load locked configuration from chrome.storage.local (with backward compatibility)
     */
    async loadConfig() {
        try {
            const result = await chrome.storage.local.get([this.storageKey]);
            if (result && result[this.storageKey]) {
                const stored = result[this.storageKey];
                this.config = {
                    lockedModel: stored.lockedModel ?? (stored.locked ? stored.targetModel : null),
                    lockedModelName: stored.lockedModelName ?? (stored.locked ? stored.targetModelName : null),
                    lockedThinking: stored.lockedThinking ?? (stored.thinking === true)
                };
                this.updateAllOpenStars();
            }
        } catch (e) {
            this.warn("Failed to load configuration from storage:", e);
        }
    }

    /**
     * Save configuration to chrome.storage.local
     */
    async saveConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
        this.runtimeState.isSynced = false;
        try {
            await chrome.storage.local.set({ [this.storageKey]: this.config });
            this.log("Saved model lock configuration:", this.config);
        } catch (e) {
            this.error("Failed to save configuration:", e);
        }
    }

    /**
     * Listen for storage changes across tabs
     */
    listenToStorageChanges() {
        try {
            chrome.storage.onChanged.addListener((changes, areaName) => {
                if (areaName === 'local' && changes[this.storageKey]) {
                    const newVal = changes[this.storageKey].newValue || {};
                    this.config = {
                        lockedModel: newVal.lockedModel ?? null,
                        lockedModelName: newVal.lockedModelName ?? null,
                        lockedThinking: newVal.lockedThinking ?? false
                    };
                    this.runtimeState.isSynced = false;
                    this.updateAllOpenStars();
                }
            });
        } catch (e) {
            this.warn("Could not register storage change listener:", e);
        }
    }

    // ==========================================
    // 2. Dropdown Star Buttons (In-situ UI)
    // ==========================================

    /**
     * Observe DOM for Gemini model dropdown overlay
     */
    initMenuObserver() {
        const observer = new MutationObserver(() => {
            this.checkAndInjectStars();
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    /**
     * Query potential menu panels and inject star buttons
     */
    checkAndInjectStars() {
        const menuPanels = document.querySelectorAll(
            '.cdk-overlay-pane, [role="menu"], .mat-mdc-menu-panel, mat-action-list.gds-mode-switch-menu-list, [class*="mode-switcher-menu"], [class*="model-menu"]'
        );

        if (!menuPanels || menuPanels.length === 0) return;

        menuPanels.forEach(panel => {
            if (!this.isRealModelMenuPanel(panel)) return;

            const allItems = panel.querySelectorAll(
                '[data-mode-id], gem-menu-item, [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], button.mat-mdc-menu-item, button.bard-mode-list-button, [class*="menu-item"], .mode-item'
            );

            if (allItems.length === 0) return;

            // Deduplicate to avoid nested item wrappers
            const items = Array.from(allItems).filter(item => {
                return !Array.from(allItems).some(other => other !== item && other.contains(item));
            });

            items.forEach(item => {
                this.injectStarToMenuItem(item);
            });
        });
    }

    /**
     * Inject star button into a single menu item with isolated event stopping
     */
    injectStarToMenuItem(item) {
        const typeInfo = this.identifyMenuItem(item);
        if (!typeInfo) return;

        const existingBtn = item.querySelector('.tv-model-star-btn');
        if (existingBtn) {
            // Update dataset in case item changed dynamically
            existingBtn.dataset.itemType = typeInfo.type;
            existingBtn.dataset.itemId = typeInfo.id;
            existingBtn.dataset.itemName = typeInfo.name;
            this.updateStarState(item);
            return;
        }

        // Position parent container with generous safety padding on the right
        item.style.position = 'relative';
        item.style.paddingRight = '60px';

        const starBtn = document.createElement('button');
        starBtn.type = 'button';
        starBtn.className = 'tv-model-star-btn';
        starBtn.dataset.itemType = typeInfo.type; // 'model' or 'thinking'
        starBtn.dataset.itemId = typeInfo.id;     // 'flash', 'pro', 'lite', 'thinking'
        starBtn.dataset.itemName = typeInfo.name;

        starBtn.innerHTML = `
            <svg viewBox="0 0 24 24">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" stroke-linejoin="round" stroke-linecap="round"/>
            </svg>
        `;

        // Strictly isolate all pointer & mouse events to prevent Angular CDK from closing menu or triggering item selection
        const stopAndHandle = async (e) => {
            e.stopPropagation();
            e.stopImmediatePropagation();
            e.preventDefault();
            if (e.type === 'click') {
                await this.handleStarClick(typeInfo);
            }
        };

        starBtn.addEventListener('pointerdown', stopAndHandle, true);
        starBtn.addEventListener('mousedown', stopAndHandle, true);
        starBtn.addEventListener('click', stopAndHandle, true);

        item.appendChild(starBtn);
        this.updateStarState(item);
    }

    /**
     * Target and click a menu item firmly on its leftmost text area
     */
    clickElementLeftBiased(item) {
        if (!item) return;

        // Prefer the leftmost title / label element
        const textTarget = item.querySelector(
            '.mode-title, .title, .title-and-description, .mat-mdc-menu-item-text, .gds-mode-title, [class*="title"], span, div'
        ) || item.firstElementChild || item;

        try {
            const rect = (textTarget || item).getBoundingClientRect();
            // Force click coordinates to the left safety zone (+30px from left)
            const clientX = rect.left > 0 ? rect.left + Math.min(35, Math.max(10, rect.width / 4)) : 0;
            const clientY = rect.top > 0 ? rect.top + rect.height / 2 : 0;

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

            textTarget.dispatchEvent(new PointerEvent('pointerdown', { ...baseInit, isPrimary: true }));
            textTarget.dispatchEvent(new MouseEvent('mousedown', baseInit));
            textTarget.dispatchEvent(new PointerEvent('pointerup', { ...baseInit, buttons: 0, isPrimary: true }));
            textTarget.dispatchEvent(new MouseEvent('mouseup', { ...baseInit, buttons: 0 }));
        } catch (e) {}

        // Direct native node click
        if (typeof textTarget.click === 'function') {
            textTarget.click();
        } else if (typeof item.click === 'function') {
            item.click();
        }
    }

    /**
     * Robust semantic model normalizer
     */
    normalizeModelId(text) {
        const lower = (text || '').toLowerCase();
        if (lower.includes('lite')) return 'lite';
        if (lower.includes('pro') && !lower.includes('flash')) return 'pro';
        if (lower.includes('flash')) return 'flash';
        return null;
    }

    /**
     * Identify whether a menu item is a main model or thinking switch
     */
    identifyMenuItem(item) {
        if (!item) return null;
        const text = (item.textContent || '').trim();
        const lower = text.toLowerCase();

        // 1. Extended Thinking row
        const hasSwitch = !!item.querySelector('mat-slide-toggle, [role="switch"], input[type="checkbox"], .mdc-switch');
        const hasThinkingText = lower.includes('extended thinking') || lower.includes('thinking') || lower.includes('思考') || item.getAttribute('value') === 'thinking_level';

        if (hasSwitch || hasThinkingText) {
            return { type: 'thinking', id: 'thinking', name: 'Extended thinking' };
        }

        // 2. Primary Model item
        const normId = this.normalizeModelId(lower);
        if (normId) {
            const rawTitle = item.querySelector('.mode-title, .title, [class*="title"]')?.textContent?.trim() || text.split('\n')[0].trim();
            return { type: 'model', id: normId, name: rawTitle || normId.toUpperCase() };
        }

        return null;
    }

    /**
     * Handle user clicking a star icon
     */
    async handleStarClick(typeInfo) {
        if (typeInfo.type === 'model') {
            if (this.config.lockedModel === typeInfo.id) {
                // Toggle off / unlock model
                this.config.lockedModel = null;
                this.config.lockedModelName = null;
            } else {
                // Lock new model
                this.config.lockedModel = typeInfo.id;
                this.config.lockedModelName = typeInfo.name;
            }
        } else if (typeInfo.type === 'thinking') {
            // Toggle thinking independently
            this.config.lockedThinking = !this.config.lockedThinking;
        }

        await this.saveConfig(this.config);
        this.updateAllOpenStars();
    }

    /**
     * Update active state of star buttons across all open menus
     */
    updateAllOpenStars() {
        document.querySelectorAll('.tv-model-star-btn').forEach(btn => {
            const parentItem = btn.closest('[data-mode-id], gem-menu-item, [role="menuitem"], [role="menuitemcheckbox"], button.mat-mdc-menu-item, [class*="menu-item"], .mode-item');
            if (parentItem) {
                this.updateStarState(parentItem);
            }
        });
    }

    /**
     * Refresh visual state of a star button in a menu item
     */
    updateStarState(item) {
        const starBtn = item.querySelector('.tv-model-star-btn');
        if (!starBtn) return;

        const itemType = starBtn.dataset.itemType;
        const itemId = starBtn.dataset.itemId;
        const itemName = starBtn.dataset.itemName || itemId;

        let isActive = false;
        if (itemType === 'model') {
            isActive = (this.config.lockedModel === itemId);
        } else if (itemType === 'thinking') {
            isActive = (this.config.lockedThinking === true);
        }

        if (isActive) {
            starBtn.classList.add('active');
            starBtn.title = `已鎖定為預設偏好 (${itemName})`;
        } else {
            starBtn.classList.remove('active');
            starBtn.title = `點擊鎖定為預設偏好 (${itemName})`;
        }
    }

    // ==========================================
    // 3. Robust DOM Probing & Thinking Detection
    // ==========================================

    /**
     * Clean element text by removing Material icon ligatures
     */
    cleanText(el) {
        if (!el) return '';
        const raw = (el.innerText || el.textContent || '');
        return raw.replace(/\b(expand_more|expand_less|arrow_drop_down|arrow_drop_up|keyboard_arrow_down|keyboard_arrow_up|chevron_down|chevron_up|more_vert|mic|tune|check|done)\b/gi, '')
                  .replace(/[\n\r\t]+/g, ' ')
                  .trim();
    }

    /**
     * Find Gemini's model trigger dropdown button in DOM
     */
    getModelTriggerButton() {
        const directSelectors = [
            'button[data-test-id="bard-mode-menu-button"]',
            '[data-test-id="bard-mode-menu-button"]',
            'button.input-area-switch',
            'button[data-test-id="model-selector"]',
            '[data-test-id="model-selector"]',
            'bard-mode-switcher button',
            '[class*="mode-switcher"] button',
            '[class*="model-selector"] button',
            'button.mode-pill',
            'button[data-test-id*="model"]',
            'button[aria-haspopup="menu"].mat-mdc-menu-trigger',
            'button.mat-mdc-menu-trigger'
        ];

        for (const sel of directSelectors) {
            const el = document.querySelector(sel);
            if (el) {
                const btn = el.closest('button') || el;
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
                    const realBtn = btn.closest('button') || btn;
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
        if (btn.id === 'thoughtful-voice-btn' || btn.id === 'ai-screen-recorder-btn' || btn.id === 'ai-pause-btn' || btn.closest('.tv-model-star-btn')) {
            return false;
        }
        if (btn.closest('.speech_dictation_mic_button, [class*="mic-button"], .send-button, .upload-card-button')) {
            return false;
        }

        const cleaned = this.cleanText(btn).toLowerCase();
        const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
        const textAndAria = `${cleaned} ${aria}`;

        const hasModelKeywords = (
            textAndAria.includes('pro') ||
            textAndAria.includes('flash') ||
            textAndAria.includes('lite') ||
            textAndAria.includes('fast') ||
            textAndAria.includes('2.5') ||
            textAndAria.includes('3.7') ||
            textAndAria.includes('3.1') ||
            textAndAria.includes('模型')
        );

        if (hasModelKeywords && textAndAria.length < 50) return true;

        const hasMenuPopup = (
            btn.getAttribute('aria-haspopup') === 'menu' ||
            btn.getAttribute('aria-haspopup') === 'true' ||
            btn.classList.contains('mat-mdc-menu-trigger') ||
            btn.classList.contains('input-area-switch')
        );

        return hasMenuPopup && (textAndAria.includes('model') || textAndAria.includes('mode') || textAndAria.includes('gemini') || hasModelKeywords);
    }

    /**
     * Get active main model from DOM trigger button ('flash', 'pro', 'lite')
     */
    getActiveMainModel() {
        const triggerBtn = this.getModelTriggerButton();
        if (!triggerBtn) return null;

        const text = this.cleanText(triggerBtn).toLowerCase();
        const aria = (triggerBtn.getAttribute('aria-label') || '').toLowerCase();
        const combined = `${text} ${aria}`;

        const id = this.normalizeModelId(combined);
        this.runtimeState.mainModel = id;
        return id;
    }

    /**
     * Validate if an overlay panel is genuinely the Gemini model dropdown menu
     */
    isRealModelMenuPanel(panel) {
        if (!panel || !(panel instanceof Element)) return false;
        const text = (panel.textContent || '').toLowerCase();

        if (text.includes('share conversation') || text.includes('delete') || text.includes('rename') || text.includes('pin')) {
            return false;
        }

        if (panel.querySelector('[data-mode-id]') || panel.querySelector('.mode-title') || panel.querySelector('[value="thinking_level"]')) {
            return true;
        }

        return (text.includes('pro') || text.includes('flash') || text.includes('thinking') || text.includes('思考'));
    }

    /**
     * Get currently open active model menu panel in DOM
     */
    getActiveModelMenuPanel() {
        const panels = document.querySelectorAll(
            '.cdk-overlay-pane, [role="menu"], .mat-mdc-menu-panel, mat-action-list.gds-mode-switch-menu-list'
        );
        for (const panel of panels) {
            if (this.isRealModelMenuPanel(panel) && panel.isConnected && panel.getBoundingClientRect().height > 0) {
                return panel;
            }
        }
        return null;
    }

    /**
     * Locate the Extended Thinking toggle element inside a menu panel
     */
    findThinkingElement(menuPanel) {
        if (!menuPanel) return null;

        const allItems = menuPanel.querySelectorAll(
            '[data-mode-id], gem-menu-item, [role="menuitem"], [role="menuitemcheckbox"], [value="thinking_level"], button.mat-mdc-menu-item, [class*="menu-item"], .mode-item'
        );

        for (const item of allItems) {
            const text = (item.textContent || '').toLowerCase();
            const value = (item.getAttribute('value') || '').toLowerCase();
            const modeId = (item.getAttribute('data-mode-id') || '').toLowerCase();
            const hasSwitch = !!item.querySelector('mat-slide-toggle, [role="switch"], input[type="checkbox"], .mdc-switch');

            if (text.includes('extended thinking') || text.includes('thinking') || text.includes('思考') || value === 'thinking_level' || modeId.includes('thinking') || hasSwitch) {
                return item;
            }
        }
        return null;
    }

    /**
     * Check whether the Thinking switch is currently ON (checked)
     */
    isThinkingChecked(thinkingItem) {
        if (!thinkingItem) return false;

        const switchEl = thinkingItem.querySelector('mat-slide-toggle, [role="switch"], .mdc-switch, input[type="checkbox"]');
        if (switchEl) {
            if (switchEl.getAttribute('aria-checked') === 'true') return true;
            if (switchEl.classList.contains('mat-mdc-slide-toggle-checked') || switchEl.classList.contains('mdc-switch--selected') || switchEl.classList.contains('mat-checked')) return true;
            const input = switchEl.querySelector('input') || (switchEl.tagName === 'INPUT' ? switchEl : null);
            if (input && input.checked) return true;
        }

        if (thinkingItem.getAttribute('aria-checked') === 'true' || thinkingItem.classList.contains('checked') || thinkingItem.classList.contains('selected')) {
            return true;
        }

        return false;
    }

    /**
     * Resolve the precise clickable target of Thinking switch
     */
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
            
            // Check if already open and stable
            const existingPanel = this.getActiveModelMenuPanel();
            if (existingPanel && existingPanel.children.length > 0) {
                await this.delay(120); // Settle animation
                return existingPanel;
            }

            const triggerBtn = this.getModelTriggerButton();
            if (triggerBtn && !triggerBtn.disabled) {
                this.log(`[OpenMenu] Attempt ${attempts}: clicking trigger button...`);
                
                const realBtn = triggerBtn.closest('button') || triggerBtn;
                realBtn.click();

                // Wait up to 350ms to see if menu appears
                const pollStart = Date.now();
                while (Date.now() - pollStart < 350) {
                    const panel = this.getActiveModelMenuPanel();
                    if (panel && panel.children.length > 0) {
                        await this.delay(120); // Settle animation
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

    /**
     * Wait dynamically until active model menu panel is closed
     */
    async waitForMenuToClose(timeoutMs = 1500) {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
            const panel = this.getActiveModelMenuPanel();
            if (!panel) {
                return true;
            }
            await this.delay(40);
        }
        return false;
    }

    // ==========================================
    // 4. State Verification & 0-Delay Gate
    // ==========================================

    /**
     * Check if active page state is fully aligned with user lock preferences
     */
    isStateSynced() {
        const hasModelLock = !!this.config.lockedModel;
        const hasThinkingLock = this.config.lockedThinking === true;

        if (!hasModelLock && !hasThinkingLock) {
            return true;
        }

        if (this.runtimeState.isSynced) {
            return true;
        }

        // Verify Model
        if (hasModelLock) {
            const activeModel = this.getActiveMainModel();
            if (!activeModel || activeModel !== this.config.lockedModel) {
                return false;
            }
        }

        // Verify Thinking
        if (hasThinkingLock) {
            if (this.runtimeState.thinkingActive !== true) {
                return false;
            }
        }

        this.runtimeState.isSynced = true;
        return true;
    }

    /**
     * Check if a send action requires interception
     */
    needsInterception() {
        if (this.isBypassSend || this.isSwitching) return false;
        const hasModelLock = !!this.config.lockedModel;
        const hasThinkingLock = this.config.lockedThinking === true;
        if (!hasModelLock && !hasThinkingLock) return false;

        return !this.isStateSynced();
    }

    // ==========================================
    // 5. Seamless Multi-Phase Switching Pipeline
    // ==========================================

    /**
     * Ensure the target model and Extended Thinking are precisely selected (Strict Two-Cycle)
     */
    async ensureTargetModelSelected(maxWaitMs = 5000) {
        if (this.isSwitching) return false;
        this.isSwitching = true;

        try {
            this.log("Executing strict two-cycle model alignment pipeline. Config:", this.config);

            const currentMain = this.getActiveMainModel();
            const needMainSwitch = (this.config.lockedModel && currentMain !== this.config.lockedModel);

            // ==========================================
            // Cycle 1: Switch Main Model (Auto-dismisses menu)
            // ==========================================
            if (needMainSwitch) {
                this.log(`[Cycle 1] Switching main model from ${currentMain} to ${this.config.lockedModel}...`);

                const menuPanel = await this.openDropdownMenu(2000);

                if (menuPanel) {
                    const allItems = menuPanel.querySelectorAll(
                        '[data-mode-id], gem-menu-item, [role="menuitem"], [role="menuitemradio"], button.mat-mdc-menu-item, button.bard-mode-list-button, [class*="menu-item"], .mode-item'
                    );

                    for (const item of allItems) {
                        const typeInfo = this.identifyMenuItem(item);
                        if (typeInfo && typeInfo.type === 'model' && typeInfo.id === this.config.lockedModel) {
                            this.log("[Cycle 1] Clicking target model item with left-bias:", typeInfo.name);
                            // Pure left-biased node targeting (immune to right icons and animation drift)
                            this.clickElementLeftBiased(item);
                            
                            // Wait for menu to fully close and destroy
                            await this.waitForMenuToClose(1500);
                            // Generous delay for Angular component re-creation and network dispatch
                            await this.delay(380);
                            break;
                        }
                    }
                }
            }

            // ==========================================
            // Cycle 2: Switch Extended Thinking (Separate cycle)
            // ==========================================
            if (this.config.lockedThinking) {
                this.log("[Cycle 2] Verifying & Aligning Extended Thinking...");

                // Reliably open menu for Cycle 2 with active retry
                const thinkingMenu = await this.openDropdownMenu(2500);

                if (thinkingMenu) {
                    const thinkingItem = this.findThinkingElement(thinkingMenu);
                    if (thinkingItem) {
                        const isChecked = this.isThinkingChecked(thinkingItem);
                        this.log("[Cycle 2] Thinking current checked status:", isChecked);

                        if (!isChecked) {
                            this.log("[Cycle 2] Activating Extended Thinking switch directly on node...");
                            const target = this.getClickableThinkingTarget(thinkingItem);
                            target.click();
                            // Clicking switch in Gemini auto-closes menu
                            await this.waitForMenuToClose(1200);
                            await this.delay(200);
                        }
                        this.runtimeState.thinkingActive = true;
                    }

                    // If menu still somehow open, close it cleanly
                    if (this.getActiveModelMenuPanel()) {
                        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
                        await this.waitForMenuToClose(600);
                    }
                }
            }

            this.runtimeState.isSynced = true;
            if (this.config.lockedModel) {
                this.runtimeState.mainModel = this.config.lockedModel;
            }

            // Refocus input box
            const chatInput = document.querySelector('[role="textbox"], rich-textarea [contenteditable="true"], textarea');
            chatInput?.focus?.();

            this.log("Strict two-cycle model alignment completed successfully!");
            return true;
        } catch (e) {
            this.error("Error during model switch:", e);
            return false;
        } finally {
            this.isSwitching = false;
        }
    }

    // ==========================================
    // 6. Zero-Delay Send Interceptor (Safety Guard)
    // ==========================================

    /**
     * Get Gemini's send button in DOM
     */
    getSendButton() {
        const selectors = [
            'button[aria-label*="Send" i]',
            'button[aria-label*="發送" i]',
            'button[aria-label*="傳送" i]',
            'button[aria-label*="Submit" i]',
            '.send-button',
            'button.send-button-container',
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

    /**
     * Intercept Enter key & Send button clicks during capture phase ONLY when unsynced
     */
    initSendInterceptor() {
        // 1. Keydown Interception (Enter on prompt textbox)
        window.addEventListener('keydown', async (e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) {
                return;
            }

            const target = e.target;
            const isTextbox = target && (
                target.getAttribute?.('role') === 'textbox' ||
                target.tagName === 'TEXTAREA' ||
                target.tagName === 'INPUT' ||
                target.isContentEditable ||
                target.closest?.('[role="textbox"]') ||
                target.closest?.('rich-textarea')
            );

            if (!isTextbox) return;

            // ZERO-DELAY GATE: If state already matches target, pass through natively!
            if (!this.needsInterception()) return;

            // --- INTERCEPT (Transitional Safety Guard) ---
            this.log("Send (Enter) intercepted: model alignment required before dispatch...");
            e.preventDefault();
            e.stopImmediatePropagation();
            e.stopPropagation();

            await this.executeInterceptedSend();
        }, true); // Capture phase

        // 2. Click Interception (Send Button)
        window.addEventListener('click', async (e) => {
            if (!this.needsInterception()) return;

            const sendBtn = this.getSendButton();
            const isSendClick = (sendBtn && (e.target === sendBtn || sendBtn.contains(e.target))) ||
                (e.target instanceof Element && !!e.target.closest('button[aria-label*="Send" i], button[aria-label*="發送" i], button[aria-label*="傳送" i], button.send-button'));

            if (!isSendClick) return;

            // --- INTERCEPT ---
            this.log("Send (Click) intercepted: model alignment required before dispatch...");
            e.preventDefault();
            e.stopImmediatePropagation();
            e.stopPropagation();

            await this.executeInterceptedSend();
        }, true); // Capture phase
    }

    /**
     * Execute intercepted send workflow: show sleek Dynamic Island HUD -> switch model -> formal send
     */
    async executeInterceptedSend() {
        const modelName = this.config.lockedModelName || (this.config.lockedModel ? this.config.lockedModel.toUpperCase() : null);
        const hasThinking = this.config.lockedThinking === true;

        this.showPill(modelName, hasThinking);

        await this.ensureTargetModelSelected();
        await this.delay(100);
        this.hidePill();

        // Formal Send Dispatch
        this.isBypassSend = true;
        try {
            const sendBtn = this.getSendButton();
            if (sendBtn) {
                this.log("Dispatching formal send button click...");
                sendBtn.click();
            } else {
                const textbox = document.querySelector('[role="textbox"], rich-textarea [contenteditable="true"]');
                if (textbox) {
                    textbox.focus();
                }
            }
        } finally {
            setTimeout(() => {
                this.isBypassSend = false;
            }, 300);
        }
    }

    // ==========================================
    // 7. Background Proactive Alignment & Route Watcher
    // ==========================================

    /**
     * Proactively align model in background on initial load
     */
    initProactiveCheck() {
        let attempts = 0;
        const interval = setInterval(async () => {
            attempts++;
            const hasLock = !!this.config.lockedModel || this.config.lockedThinking;
            if (attempts > 20 || !hasLock) {
                clearInterval(interval);
                return;
            }

            const triggerBtn = this.getModelTriggerButton();
            if (triggerBtn) {
                clearInterval(interval);
                if (!this.isStateSynced()) {
                    this.log("Proactively aligning model in background on page load...");
                    await this.ensureTargetModelSelected();
                }
            }
        }, 300);
    }

    /**
     * Watch for SPA route changes (e.g. clicking 'New Chat')
     */
    initRouteWatcher() {
        let lastUrl = window.location.href;
        setInterval(() => {
            const currentUrl = window.location.href;
            if (currentUrl !== lastUrl) {
                lastUrl = currentUrl;
                this.runtimeState.isSynced = false;
                const hasLock = !!this.config.lockedModel || this.config.lockedThinking;
                if (hasLock) {
                    setTimeout(() => {
                        if (!this.isStateSynced()) {
                            this.ensureTargetModelSelected();
                        }
                    }, 400);
                }
            }
        }, 600);
    }

    // ==========================================
    // 8. Dynamic Island Minimalist HUD
    // ==========================================

    isDarkTheme() {
        if (document.documentElement.classList.contains('dark-theme') || document.body.classList.contains('dark-theme')) return true;
        if (document.documentElement.getAttribute('data-theme') === 'dark' || document.body.getAttribute('data-theme') === 'dark') return true;
        if (document.documentElement.classList.contains('light-theme') || document.body.classList.contains('light-theme')) return false;
        if (document.documentElement.getAttribute('data-theme') === 'light' || document.body.getAttribute('data-theme') === 'light') return false;

        try {
            const bg = window.getComputedStyle(document.body).backgroundColor;
            const rgb = bg.match(/\d+/g);
            if (rgb && rgb.length >= 3) {
                const luminance = 0.299 * (+rgb[0]) + 0.587 * (+rgb[1]) + 0.114 * (+rgb[2]);
                return luminance < 128;
            }
        } catch (e) {}

        return !(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
    }

    syncTheme() {
        if (!this.pillEl) return;
        const isDark = this.isDarkTheme();
        if (isDark) {
            this.pillEl.classList.remove('tv-theme-light');
            this.pillEl.classList.add('tv-theme-dark');
        } else {
            this.pillEl.classList.remove('tv-theme-dark');
            this.pillEl.classList.add('tv-theme-light');
        }
    }

    createPill() {
        if (document.getElementById('tv-gemini-lock-pill')) return;

        const pill = document.createElement('div');
        pill.id = 'tv-gemini-lock-pill';
        pill.className = 'tv-lock-pill';
        pill.innerHTML = `
            <div class="tv-island-indicator">
                <svg class="tv-island-sparkle" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" fill="currentColor"/>
                </svg>
                <div class="tv-island-pulse-ring"></div>
            </div>
            <div class="tv-island-label">
                <span class="tv-island-model">Gemini</span>
            </div>
        `;
        document.body.appendChild(pill);
        this.pillEl = pill;
    }

    showPill(modelName, hasThinking) {
        if (!this.pillEl) this.createPill();
        this.syncTheme();
        const labelEl = this.pillEl?.querySelector('.tv-island-label');
        if (labelEl) {
            let html = '';
            if (modelName) {
                const cleanModel = modelName.replace(/^Gemini\s+/i, '');
                html += `<span class="tv-island-model">${cleanModel}</span>`;
            }
            if (hasThinking) {
                if (html) html += `<span class="tv-island-divider">·</span>`;
                html += `<span class="tv-island-tag">思考模式</span>`;
            }
            if (!html) {
                html = `<span class="tv-island-model">對齊偏好中</span>`;
            }
            labelEl.innerHTML = html;
        }
        this.pillEl?.classList.add('show');
    }

    hidePill() {
        if (this.pillEl) {
            this.pillEl.classList.remove('show');
        }
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}


