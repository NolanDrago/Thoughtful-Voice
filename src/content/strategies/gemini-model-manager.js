/**
 * GeminiModelManager - Thoughtful Voice
 *
 * Structure-driven, future-proof management for Gemini model & thinking selection:
 * 1. DOM-structure star (⭐/☆) injection on selectable leaf options only
 *    (excludes submenu triggers like "Thinking level ▶" and locked upsell items).
 * 2. Model-name-agnostic identification using `data-mode-id` + label/sublabel tokens
 *    (works across Auto, 4 Hydrogen, 4 Neon, legacy Flash/Pro/Lite, and future models).
 * 3. Two-level menu alignment (Main Model Menu -> Nested Thinking Level Submenu).
 * 4. Zero-delay Send Guarantee: reads active model & thinking directly from the
 *    trigger pill (`picker-primary-text`, `picker-secondary-text`, `jslog` mode ID)
 *    so aligned prompts pass through with 0ms delay.
 */

export class GeminiModelManager {
    constructor() {
        this.storageKey = 'geminiModelLock';
        this.isBypassSend = false;
        this.isSwitching = false;
        this.isHandlingSend = false;
        this.activeSwitchPromise = null;
        this.pillEl = null;
        this.observerTimer = null;

        // Typing activity guard (never interrupt user while composing/typing)
        this.isUserComposing = false;
        this.lastTypingAt = 0;

        // Independent, decoupled lock preferences
        this.config = {
            lockedModel: null,        // Stable data-mode-id (e.g. 'e6fa609c3fa255c0') or normalized slug
            lockedModelName: null,    // Clean display name (e.g. '4 Neon', 'Auto', '4 Hydrogen')
            lockedModelTokens: [],    // Lowercase match tokens (e.g. ['deeper analysis', '4 neon', 'neon'])
            lockedThinking: null,     // 'low' | 'medium' | 'high' | true (legacy toggle) | null
            lockedThinkingName: null  // 'Low' | 'Medium' | 'High' | 'Extended thinking' | null
        };

        // Runtime state on active page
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
                const lockedModelTokens = Array.isArray(stored.lockedModelTokens)
                    ? stored.lockedModelTokens
                    : this.buildMatchTokens(lockedModelName || '', lockedModel || '');

                this.config = {
                    lockedModel,
                    lockedModelName,
                    lockedModelTokens,
                    lockedThinking: stored.lockedThinking ?? (stored.thinking === true ? 'high' : (stored.lockedEffort ?? null)),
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
                if (areaName === 'local' && changes[this.storageKey]) {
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
            // Fast path: only schedule when overlay/menu nodes exist in DOM
            if (!document.querySelector('[data-test-id="gem-mode-menu"], .cdk-overlay-pane')) {
                return;
            }
            for (const m of mutations) {
                if (m.type === 'childList' || m.attributeName === 'data-visible' || m.attributeName === 'aria-checked' || m.attributeName === 'style') {
                    scheduleCheck();
                    return;
                }
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['data-visible', 'aria-checked']
        });
    }

    /**
     * Query active Gemini model menus (including nested thinking submenu) and inject stars
     */
    checkAndInjectStars() {
        const menuPanels = document.querySelectorAll(
            '[data-test-id="bard-mode-desktop-gem-menu"], gem-menu[data-test-id="gem-mode-menu"], .cdk-overlay-pane, [role="menu"], .mat-mdc-menu-panel'
        );

        if (!menuPanels || menuPanels.length === 0) return;

        const processedItems = new Set();

        menuPanels.forEach(panel => {
            if (!this.isRealModelMenuPanel(panel)) return;

            const allItems = panel.querySelectorAll(
                'gem-menu-item, [data-mode-id], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], button.mat-mdc-menu-item, button.bard-mode-list-button, .mode-item'
            );

            if (allItems.length === 0) return;

            const itemsArray = Array.from(allItems);
            // Deduplicate nested wrappers
            const leafWrappers = itemsArray.filter(item => {
                return !itemsArray.some(other => other !== item && other.contains(item));
            });

            leafWrappers.forEach(item => {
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
        const staleBtn = item.querySelector(':scope > .tv-model-star-btn');
        if (staleBtn) {
            staleBtn.remove();
        }
        item.classList.remove('tv-star-host');
        if (item.style.paddingRight === '60px') {
            item.style.paddingRight = '';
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

        item.classList.add('tv-star-host');

        let starBtn = item.querySelector(':scope > .tv-model-star-btn');
        if (starBtn) {
            starBtn.dataset.itemType = typeInfo.type;
            starBtn.dataset.itemId = typeInfo.id;
            starBtn.dataset.itemName = typeInfo.name;
            starBtn.dataset.tooltipName = typeInfo.tooltipName || typeInfo.name;
            starBtn.dataset.matchTokens = JSON.stringify(typeInfo.tokens || []);
            this.updateStarState(item, typeInfo);
            return;
        }

        starBtn = document.createElement('button');
        starBtn.type = 'button';
        starBtn.className = 'tv-model-star-btn';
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

        // Strictly isolate pointer/mouse events so Angular CDK neither closes the menu nor selects the row
        const stopAndHandle = async (e) => {
            e.stopPropagation();
            e.stopImmediatePropagation();
            e.preventDefault();
            if (e.type === 'click') {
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

        ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(evt => {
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
     * Target and click a menu item firmly on its leftmost text area (away from right star button)
     */
    clickElementLeftBiased(item) {
        if (!item) return;

        const textTarget = item.querySelector(
            '.label-container, .label, .mode-title, .title, .title-and-description, .mat-mdc-menu-item-text, .gds-mode-title, gem-menu-item-content'
        ) || item.firstElementChild || item;

        try {
            const rect = (textTarget || item).getBoundingClientRect();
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

        if (typeof textTarget.click === 'function') {
            textTarget.click();
        } else if (typeof item.click === 'function') {
            item.click();
        }
    }

    /**
     * Structural guard: detect submenu trigger items (e.g. "Thinking level ▶")
     */
    isSubmenuTrigger(item) {
        if (!item) return false;
        const hasPopup = item.getAttribute('aria-haspopup');
        if (hasPopup === 'true' || hasPopup === 'menu') return true;
        if (item.hasAttribute('aria-controls')) return true;
        if (item.getAttribute('value') === 'thinking_level') return true;
        if (item.classList.contains('mat-mdc-menu-item-submenu-trigger')) return true;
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
        if (item.disabled || item.getAttribute('aria-disabled') === 'true') return true;
        const modeId = (item.getAttribute('data-mode-id') || '').toLowerCase();
        if (modeId.startsWith('upsell_')) return true;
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
        if (item.closest('.submenu-container')) return true;

        const parentMenu = item.closest('gem-menu[id], [role="menu"][id]');
        if (parentMenu && parentMenu.id) {
            const controller = document.querySelector(`[aria-controls="${CSS.escape(parentMenu.id)}"]`);
            if (controller && (controller.getAttribute('value') === 'thinking_level' || controller.closest('[data-test-id="gem-mode-menu"]'))) {
                return true;
            }
        }
        return false;
    }

    /**
     * Extract clean label & sublabel from a Gemini menu item
     */
    extractItemLabels(item) {
        const labelEl = item.querySelector('.label, .mode-title, .title, .gds-mode-title');
        const sublabelEl = item.querySelector('.sublabel, .mode-description, .description');

        const label = labelEl ? this.cleanText(labelEl) : '';
        const sublabel = sublabelEl ? this.cleanText(sublabelEl) : '';

        if (label) {
            return { label, sublabel };
        }

        // Fallback for non-standard legacy rows (exclude our own star button text)
        const clone = item.cloneNode(true);
        clone.querySelectorAll('.tv-model-star-btn, mat-icon, gem-icon').forEach(el => el.remove());
        const lines = (clone.textContent || '')
            .split('\n')
            .map(s => s.trim())
            .filter(Boolean);
        return {
            label: lines[0] || '',
            sublabel: lines[1] || ''
        };
    }

    /**
     * Build lowercase matching tokens so trigger pill ("Neon", "Hydrogen", "Auto") matches saved locks
     */
    buildMatchTokens(label, sublabel) {
        const tokens = new Set();
        const add = (str) => {
            const clean = (str || '').toLowerCase().trim();
            if (!clean || clean.length < 2) return;
            tokens.add(clean);

            // Strip leading version numbers (e.g. "4 neon" -> "neon", "2.5 pro" -> "pro")
            const noVersion = clean.replace(/^(?:gemini\s+)?\d+(?:\.\d+)?\s+/i, '').trim();
            if (noVersion && noVersion.length >= 2) {
                tokens.add(noVersion);
            }
            const noGemini = clean.replace(/^gemini\s+/i, '').trim();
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
        return (text || '')
            .toLowerCase()
            .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-')
            .replace(/^-+|-+$/g, '');
    }

    /**
     * Legacy keyword normalizer (used only as compatibility fallback)
     */
    normalizeLegacyModelId(text) {
        const lower = (text || '').toLowerCase();
        if (lower.includes('lite')) return 'lite';
        if (lower.includes('pro') && !lower.includes('flash')) return 'pro';
        if (lower.includes('flash')) return 'flash';
        return null;
    }

    /**
     * Normalize thinking level string ('low', 'medium', 'high')
     */
    normalizeThinkingLevel(text) {
        const lower = (text || '').toLowerCase().trim();
        if (!lower) return null;

        if (/^low\b/i.test(lower) || lower === 'low' || lower === '低' || lower.includes('fast and efficient') || lower.includes('quick and efficient') || lower.includes('快速高效')) {
            return 'low';
        }
        if (/^medium\b/i.test(lower) || lower === 'medium' || lower === '中' || lower.includes('balanced depth') || lower.includes('均衡深度')) {
            return 'medium';
        }
        if (/^high\b/i.test(lower) || lower === 'high' || lower === '高' || lower.includes('extra thorough') || lower.includes('深度思考')) {
            return 'high';
        }
        return null;
    }

    /**
     * Identify whether a selectable leaf menu item is a main model or thinking option.
     * Submenu triggers ("Thinking level ▶") and locked upsell items return null.
     */
    identifyMenuItem(item) {
        if (!item) return null;

        // 0. Never inject stars on submenu triggers or locked/upsell/disabled items
        if (this.isSubmenuTrigger(item) || this.isLockedOrDisabledItem(item)) {
            return null;
        }

        const { label, sublabel } = this.extractItemLabels(item);

        // 1. Nested Thinking Level submenu item (Low / Medium / High)
        if (this.isInsideThinkingSubmenu(item)) {
            const levelId = this.normalizeThinkingLevel(label) || this.normalizeThinkingLevel(sublabel);
            if (!levelId) return null;
            const displayName = label || (levelId.charAt(0).toUpperCase() + levelId.slice(1));
            return {
                type: 'thinking',
                id: levelId,
                name: displayName,
                tooltipName: displayName,
                tokens: [levelId, displayName.toLowerCase()]
            };
        }

        // 2. Legacy Extended Thinking slide-toggle switch (only when an actual switch control exists)
        const hasSwitch = !!item.querySelector('mat-slide-toggle, [role="switch"], input[type="checkbox"], .mdc-switch');
        if (hasSwitch) {
            return {
                type: 'thinking',
                id: 'thinking',
                name: label || 'Extended thinking',
                tooltipName: label || 'Extended thinking',
                tokens: ['thinking']
            };
        }

        // 3. Main Model Menu leaf item (structure-driven, model-name-agnostic)
        const modeIdAttr = item.getAttribute('data-mode-id');
        const inMainModeMenu = !!item.closest('gem-menu[data-test-id="gem-mode-menu"], [data-test-id="bard-mode-desktop-gem-menu"]');

        if (modeIdAttr || inMainModeMenu) {
            if (!label && !sublabel) return null;

            const conciseSublabel = (sublabel && sublabel.split(/\s+/).length <= 3 && sublabel.length <= 24)
                ? sublabel
                : '';
            const displayName = conciseSublabel || label;
            const tooltipName = (conciseSublabel && label && conciseSublabel.toLowerCase() !== label.toLowerCase())
                ? `${label} · ${conciseSublabel}`
                : displayName;
            const id = modeIdAttr || this.slugify(displayName);
            const tokens = this.buildMatchTokens(label, sublabel);

            return {
                type: 'model',
                id,
                name: displayName,
                tooltipName,
                tokens
            };
        }

        // 4. Standalone thinking level menu item (if rendered outside .submenu-container)
        const standaloneLevel = this.normalizeThinkingLevel(label);
        if (standaloneLevel) {
            const displayName = label || (standaloneLevel.charAt(0).toUpperCase() + standaloneLevel.slice(1));
            return {
                type: 'thinking',
                id: standaloneLevel,
                name: displayName,
                tooltipName: displayName,
                tokens: [standaloneLevel, displayName.toLowerCase()]
            };
        }

        // 5. Legacy fallback for older non-gem-menu model pickers
        const legacyId = this.normalizeLegacyModelId(`${label} ${sublabel}`);
        if (legacyId) {
            const displayName = label || legacyId.toUpperCase();
            return {
                type: 'model',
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
        if (!typeInfo || typeInfo.type !== 'model' || !this.config.lockedModel) {
            return false;
        }

        // 1. Exact ID match (data-mode-id or slug)
        if (typeInfo.id === this.config.lockedModel) {
            return true;
        }

        // 2. Legacy config compatibility ('flash' / 'pro' / 'lite')
        const lockedLower = String(this.config.lockedModel).toLowerCase();
        if (lockedLower === 'flash' || lockedLower === 'pro' || lockedLower === 'lite') {
            const combined = `${typeInfo.name} ${(typeInfo.tokens || []).join(' ')}`.toLowerCase();
            return this.normalizeLegacyModelId(combined) === lockedLower;
        }

        // 3. Name / token fallback (resilient if Google rotates hex data-mode-id)
        const lockedNameLower = (this.config.lockedModelName || '').toLowerCase().trim();
        if (lockedNameLower && typeInfo.name.toLowerCase().trim() === lockedNameLower) {
            return true;
        }

        return false;
    }

    /**
     * Handle user clicking a star icon
     */
    async handleStarClick(typeInfo) {
        if (typeInfo.type === 'model') {
            if (this.doesItemMatchLockedModel(typeInfo)) {
                this.config.lockedModel = null;
                this.config.lockedModelName = null;
                this.config.lockedModelTokens = [];
            } else {
                this.config.lockedModel = typeInfo.id;
                this.config.lockedModelName = typeInfo.name;
                this.config.lockedModelTokens = typeInfo.tokens || [];
            }
        } else if (typeInfo.type === 'thinking') {
            if (typeInfo.id === 'thinking') {
                this.config.lockedThinking = !this.config.lockedThinking;
                this.config.lockedThinkingName = this.config.lockedThinking ? 'Extended thinking' : null;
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
        document.querySelectorAll('.tv-model-star-btn').forEach(btn => {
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
        const starBtn = item.querySelector(':scope > .tv-model-star-btn');
        if (!starBtn) return;

        const info = precomputedInfo || {
            type: starBtn.dataset.itemType,
            id: starBtn.dataset.itemId,
            name: starBtn.dataset.itemName || starBtn.dataset.itemId,
            tooltipName: starBtn.dataset.tooltipName || starBtn.dataset.itemName || starBtn.dataset.itemId,
            tokens: this.safeParseJson(starBtn.dataset.matchTokens, [])
        };

        let isActive = false;
        if (info.type === 'model') {
            isActive = this.doesItemMatchLockedModel(info);
        } else if (info.type === 'thinking') {
            if (info.id === 'thinking') {
                isActive = (this.config.lockedThinking === true);
            } else {
                isActive = (this.config.lockedThinking === info.id);
            }
        }

        if (isActive) {
            starBtn.classList.add('active');
            starBtn.title = `已鎖定為預設偏好 (${info.tooltipName})`;
        } else {
            starBtn.classList.remove('active');
            starBtn.title = `點擊鎖定為預設偏好 (${info.tooltipName})`;
        }
    }

    // ==========================================
    // 3. Robust DOM Probing & Trigger State
    // ==========================================

    cleanText(el) {
        if (!el) return '';
        const raw = (el.innerText || el.textContent || '');
        return raw
            .replace(/\b(expand_more|expand_less|arrow_drop_down|arrow_drop_up|arrow_right|chevron_right|keyboard_arrow_down|keyboard_arrow_up|chevron_down|chevron_up|more_vert|mic|tune|check|done|lock|lock_outline)\b/gi, '')
            .replace(/[\n\r\t]+/g, ' ')
            .trim();
    }

    /**
     * Decode current data-mode-id embedded in trigger button's jslog BardVeMetadataKey (if present)
     */
    extractModeIdFromJslog(el) {
        if (!el) return null;
        try {
            const jslog = el.getAttribute('jslog') || '';
            const match = jslog.match(/BardVeMetadataKey:([A-Za-z0-9+/=_-]+)/);
            if (!match || !match[1]) return null;
            const decoded = atob(match[1].replace(/-/g, '+').replace(/_/g, '/'));
            const parsed = JSON.parse(decoded);
            const findHex = (node) => {
                if (typeof node === 'string' && /^[a-f0-9]{12,32}$/i.test(node)) return node;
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
            'button.input-area-switch',
            'button[data-test-id="model-selector"]',
            '[data-test-id="model-selector"]',
            'bard-mode-switcher button',
            '[class*="mode-switcher"] button',
            '[class*="model-selector"] button',
            'button.mode-pill',
            'button[data-test-id*="model"]'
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

        const testId = btn.getAttribute('data-test-id') || '';
        if (testId === 'bard-mode-menu-button' || testId === 'model-selector') {
            return true;
        }
        if (btn.classList.contains('input-area-switch') || btn.querySelector('.picker-primary-text, [data-test-id="logo-pill-label-container"]')) {
            return true;
        }

        const cleaned = this.cleanText(btn).toLowerCase();
        const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
        const textAndAria = `${cleaned} ${aria}`;

        const hasMenuPopup = (
            btn.getAttribute('aria-haspopup') === 'menu' ||
            btn.getAttribute('aria-haspopup') === 'true' ||
            btn.classList.contains('mat-mdc-menu-trigger')
        );

        return hasMenuPopup && (
            textAndAria.includes('mode picker') ||
            textAndAria.includes('model') ||
            textAndAria.includes('mode') ||
            textAndAria.includes('gemini') ||
            textAndAria.includes('模型') ||
            textAndAria.includes('pro') ||
            textAndAria.includes('flash') ||
            textAndAria.includes('lite')
        );
    }

    /**
     * Read current active model & thinking level directly from the trigger button pill
     */
    getTriggerState() {
        const triggerBtn = this.getModelTriggerButton();
        if (!triggerBtn) return null;

        const modeId = this.extractModeIdFromJslog(triggerBtn);
        const primaryEl = triggerBtn.querySelector('.picker-primary-text');
        const secondaryEl = triggerBtn.querySelector('.picker-secondary-text');

        const primaryText = primaryEl ? this.cleanText(primaryEl) : this.cleanText(triggerBtn);
        const secondaryText = secondaryEl ? this.cleanText(secondaryEl) : '';
        const ariaLabel = (triggerBtn.getAttribute('aria-label') || '').trim();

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

        if (
            panel.matches('[data-test-id="gem-mode-menu"], [data-test-id="bard-mode-desktop-gem-menu"]') ||
            panel.querySelector('[data-test-id="gem-mode-menu"], [data-mode-id], [value="thinking_level"]')
        ) {
            return true;
        }

        // Check if this panel is a thinking-level submenu
        if (panel.closest('.submenu-container') || panel.querySelector('.submenu-container')) {
            const text = (panel.textContent || '').toLowerCase();
            if (text.includes('low') && text.includes('high')) return true;
        }

        const text = (panel.textContent || '').toLowerCase();
        if (text.includes('share conversation') || text.includes('delete') || text.includes('rename') || text.includes('pin')) {
            return false;
        }

        if (panel.querySelector('.mode-title')) {
            return true;
        }

        return (text.includes('pro') || text.includes('flash') || text.includes('thinking') || text.includes('思考'));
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
            if (panel.closest('.submenu-container')) continue;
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
            if (typeInfo && typeInfo.type === 'model' && this.doesItemMatchLockedModel(typeInfo)) {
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
            const text = (el.textContent || '').toLowerCase();
            if (text.includes('thinking') || text.includes('思考') || text.includes('effort')) {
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
        const controlsId = trigger.getAttribute('aria-controls');
        if (controlsId) {
            const controlled = document.getElementById(controlsId);
            if (controlled) return controlled;
        }
        return menuPanel?.querySelector('.submenu-container gem-menu, .submenu-container [role="menu"]') || null;
    }

    /**
     * Check whether a submenu element is currently visible
     */
    isSubmenuVisible(submenu) {
        if (!submenu || !submenu.isConnected) return false;
        if (submenu.getAttribute('data-visible') === 'true') return true;
        const container = submenu.closest('.submenu-container');
        if (container && window.getComputedStyle(container).display !== 'none') {
            return submenu.getBoundingClientRect().height > 0;
        }
        return submenu.getBoundingClientRect().height > 0;
    }

    /**
     * Open the nested Thinking Level submenu reliably (hover first, then click/ArrowRight fallback)
     */
    async openThinkingSubmenu(trigger, menuPanel, maxWaitMs = 1000) {
        if (!trigger) return null;

        let submenu = this.getControlledSubmenu(trigger, menuPanel);
        if (this.isSubmenuVisible(submenu)) {
            return submenu;
        }

        const fireHover = () => {
            const rect = trigger.getBoundingClientRect();
            const init = {
                bubbles: true,
                cancelable: true,
                composed: true,
                view: window,
                clientX: rect.left + Math.max(12, rect.width / 3),
                clientY: rect.top + rect.height / 2
            };
            trigger.dispatchEvent(new PointerEvent('pointerenter', { ...init, bubbles: false }));
            trigger.dispatchEvent(new PointerEvent('pointerover', init));
            trigger.dispatchEvent(new MouseEvent('mouseenter', { ...init, bubbles: false }));
            trigger.dispatchEvent(new MouseEvent('mouseover', init));
            trigger.dispatchEvent(new MouseEvent('mousemove', init));
        };

        fireHover();

        const start = Date.now();
        let triedClickFallback = false;

        while (Date.now() - start < maxWaitMs) {
            submenu = this.getControlledSubmenu(trigger, menuPanel);
            if (this.isSubmenuVisible(submenu)) {
                await this.delay(100);
                return submenu;
            }

            if (!triedClickFallback && Date.now() - start > 320) {
                triedClickFallback = true;
                this.clickElementLeftBiased(trigger);
                trigger.focus?.();
                trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, bubbles: true }));
            }

            await this.delay(45);
        }

        return this.getControlledSubmenu(trigger, menuPanel);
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
            if (typeInfo && typeInfo.type === 'thinking') {
                if (!targetLevel || targetLevel === true || targetLevel === 'thinking') {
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

        if (item.getAttribute('aria-checked') === 'true' || item.getAttribute('aria-selected') === 'true') {
            return true;
        }

        if (item.classList.contains('selected') || item.classList.contains('checked')) {
            return true;
        }

        const switchEl = item.querySelector('mat-slide-toggle, [role="switch"], .mdc-switch, input[type="checkbox"]');
        if (switchEl) {
            if (switchEl.getAttribute('aria-checked') === 'true') return true;
            if (switchEl.classList.contains('mat-mdc-slide-toggle-checked') || switchEl.classList.contains('mdc-switch--selected') || switchEl.classList.contains('mat-checked')) return true;
            const input = switchEl.querySelector('input') || (switchEl.tagName === 'INPUT' ? switchEl : null);
            if (input && input.checked) return true;
        }

        const icons = item.querySelectorAll('mat-icon, i, [role="img"], svg');
        for (const icon of icons) {
            if (icon.closest('.tv-model-star-btn')) continue;
            const iconName = (icon.getAttribute('data-mat-icon-name') || icon.getAttribute('fonticon') || icon.textContent || '').trim().toLowerCase();
            if (iconName === 'check' || iconName === 'done') return true;
        }

        const text = (item.innerText || item.textContent || '').trim();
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
                const realBtn = triggerBtn.closest('button') || triggerBtn;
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
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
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

        // 1. Exact jslog mode ID check (fastest & 100% unambiguous)
        if (triggerState.modeId && isHexModeId) {
            return triggerState.modeId === lockedId;
        }

        // 2. Compare primary pill text (e.g. "Neon", "Hydrogen", "Auto") against saved tokens
        const primaryLower = (triggerState.primaryText || '').toLowerCase().trim();
        const ariaLower = (triggerState.ariaLabel || '').toLowerCase();

        if (primaryLower) {
            const tokens = this.config.lockedModelTokens || [];
            if (tokens.some(t => t === primaryLower || primaryLower.includes(t) || t.includes(primaryLower))) {
                return true;
            }
            const nameLower = (this.config.lockedModelName || '').toLowerCase().trim();
            if (nameLower && (nameLower === primaryLower || nameLower.includes(primaryLower) || primaryLower.includes(nameLower))) {
                return true;
            }
            if (this.normalizeLegacyModelId(primaryLower) === lockedId.toLowerCase()) {
                return true;
            }
        }

        if (ariaLower && this.config.lockedModelTokens?.length) {
            if (this.config.lockedModelTokens.some(t => t.length >= 3 && ariaLower.includes(t))) {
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

        // 1. Verify Model directly from pill
        if (hasModelLock && !this.isModelCurrentlyActive(triggerState)) {
            this.runtimeState.isSynced = false;
            return false;
        }

        // 2. Verify Thinking directly from pill (or runtime cache when model lacks thinking)
        if (hasThinkingLock) {
            const currentModelKey = triggerState.modeId || triggerState.primaryText || 'unknown';
            if (this.runtimeState.thinkingUnsupportedFor === currentModelKey) {
                this.runtimeState.isSynced = true;
                return true;
            }

            if (typeof this.config.lockedThinking === 'string') {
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
        return (
            node.getAttribute('role') === 'textbox' ||
            node.tagName === 'TEXTAREA' ||
            node.isContentEditable ||
            !!node.closest('[role="textbox"], rich-textarea')
        );
    }

    getChatInputElement() {
        return document.querySelector('rich-textarea [contenteditable="true"], [role="textbox"], textarea');
    }

    getChatInputText() {
        const el = this.getChatInputElement();
        if (!el) return '';
        const raw = (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')
            ? (el.value || '')
            : (el.innerText || el.textContent || '');
        return raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
    }

    initTypingTracker() {
        const markTyping = (e) => {
            if (!this.isChatInputNode(e.target)) return;
            if (e.type === 'keydown') {
                if (e.key === 'Enter' || e.key === 'Escape' || e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey) {
                    return;
                }
            }
            this.lastTypingAt = Date.now();
        };

        window.addEventListener('compositionstart', (e) => {
            if (this.isChatInputNode(e.target)) {
                this.isUserComposing = true;
                this.lastTypingAt = Date.now();
            }
        }, true);

        window.addEventListener('compositionend', (e) => {
            if (this.isChatInputNode(e.target)) {
                this.isUserComposing = false;
                this.lastTypingAt = Date.now();
            }
        }, true);

        window.addEventListener('input', markTyping, true);
        window.addEventListener('keydown', markTyping, true);
        window.addEventListener('paste', markTyping, true);
    }

    /**
     * Return true whenever proactively opening the dropdown would disturb the user
     */
    isUserActivelyTyping() {
        if (this.isUserComposing) return true;
        if (this.getChatInputText().length > 0) return true;
        if (Date.now() - this.lastTypingAt < 3500) return true;
        if (this.getActiveModelMenuPanel()) return true;
        if (document.querySelector('#thoughtful-voice-btn.recording, #ai-screen-recorder-btn.recording')) return true;
        return false;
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

                // ==========================================
                // Cycle 1: Switch Main Model
                // ==========================================
                if (needMainSwitch) {
                    if (!fromSend && this.isUserActivelyTyping()) {
                        result.abortedForTyping = true;
                        this.runtimeState.isSynced = false;
                        return result;
                    }

                    this.log(`[Cycle 1] Switching main model to ${this.config.lockedModelName || this.config.lockedModel}...`);
                    const menuPanel = await this.openDropdownMenu(2000);

                    if (menuPanel) {
                        const match = this.findModelElement(menuPanel);
                        if (match) {
                            if (!this.isItemChecked(match.item)) {
                                this.log("[Cycle 1] Clicking target model item:", match.typeInfo.name);
                                this.clickElementLeftBiased(match.item);
                                await this.waitForMenuToClose(1500);
                                await this.delay(350);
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

                            // Auto-clear obsolete legacy model lock (e.g. old 'pro'/'flash'/'lite' on Gemini 4 menu)
                            const hasModernModes = menuPanel.querySelectorAll('[data-mode-id]').length > 0;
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

                // ==========================================
                // Cycle 2: Align Thinking Level (supports nested submenu + legacy toggle)
                // ==========================================
                if (this.config.lockedThinking) {
                    if (!fromSend && this.isUserActivelyTyping()) {
                        result.abortedForTyping = true;
                        this.runtimeState.isSynced = false;
                        return result;
                    }

                    const postModelState = this.getTriggerState();
                    const targetLevel = this.config.lockedThinking;

                    // Fast exit: pill already shows the locked thinking level!
                    if (typeof targetLevel === 'string' && postModelState?.thinkingLevel === targetLevel) {
                        this.log(`[Cycle 2] Trigger pill already at thinking level '${targetLevel}'. Skipping menu.`);
                        await this.closeMenuCleanly();
                        this.runtimeState.thinkingLevel = targetLevel;
                        this.runtimeState.thinkingActive = true;
                    } else {
                        this.log("[Cycle 2] Aligning Thinking Level...", targetLevel);
                        const mainMenu = await this.openDropdownMenu(2500);

                        if (mainMenu) {
                            const submenuTrigger = this.findThinkingSubmenuTrigger(mainMenu);

                            if (submenuTrigger) {
                                // Clear stale legacy boolean `lockedThinking: true` from old buggy star
                                if (targetLevel === true) {
                                    this.warn("[Cycle 2] Clearing legacy boolean thinking lock on 3-tier Thinking level menu.");
                                    await this.saveConfig({ lockedThinking: null, lockedThinkingName: null });
                                    await this.closeMenuCleanly();
                                } else {
                                    let submenu = this.getControlledSubmenu(submenuTrigger, mainMenu);
                                    let preItem = submenu ? this.findThinkingElement(submenu, targetLevel) : null;

                                    if (preItem && this.isItemChecked(preItem)) {
                                        this.log(`[Cycle 2] Submenu item '${targetLevel}' is already checked.`);
                                        await this.closeMenuCleanly();
                                        this.runtimeState.thinkingLevel = targetLevel;
                                        this.runtimeState.thinkingActive = true;
                                    } else {
                                        submenu = await this.openThinkingSubmenu(submenuTrigger, mainMenu, 1000);
                                        const targetItem = this.findThinkingElement(submenu || mainMenu, targetLevel);

                                        if (targetItem) {
                                            if (!this.isItemChecked(targetItem)) {
                                                this.log(`[Cycle 2] Selecting submenu thinking level '${targetLevel}'...`);
                                                this.clickElementLeftBiased(targetItem);
                                                await this.waitForMenuToClose(1200);
                                                await this.delay(200);
                                                result.switchedThinking = true;
                                            } else {
                                                await this.closeMenuCleanly();
                                            }
                                            this.runtimeState.thinkingLevel = targetLevel;
                                            this.runtimeState.thinkingActive = true;
                                        } else {
                                            this.warn(`[Cycle 2] Thinking level '${targetLevel}' not found in submenu.`);
                                            await this.closeMenuCleanly();
                                        }
                                    }
                                }
                            } else {
                                // Fallback: flat thinking items or legacy slide-toggle switch
                                const flatItem = this.findThinkingElement(mainMenu, targetLevel);
                                if (flatItem) {
                                    if (!this.isItemChecked(flatItem)) {
                                        const target = this.getClickableThinkingTarget(flatItem);
                                        this.clickElementLeftBiased(target);
                                        await this.waitForMenuToClose(1200);
                                        await this.delay(200);
                                        result.switchedThinking = true;
                                    } else {
                                        await this.closeMenuCleanly();
                                    }
                                    this.runtimeState.thinkingLevel = (typeof targetLevel === 'string') ? targetLevel : 'high';
                                    this.runtimeState.thinkingActive = true;
                                } else {
                                    const currentModelKey = postModelState?.modeId || postModelState?.primaryText || 'unknown';
                                    this.runtimeState.thinkingUnsupportedFor = currentModelKey;
                                    this.log(`[Cycle 2] Current model (${currentModelKey}) does not expose thinking level. Closing menu.`);
                                    await this.closeMenuCleanly();
                                }
                            }

                            await this.closeMenuCleanly();
                        }
                    }
                }

                this.runtimeState.isSynced = true;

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

    initSendInterceptor() {
        window.addEventListener('keydown', async (e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) {
                return;
            }

            if (!this.isChatInputNode(e.target)) return;
            // Don't intercept empty Enter when nothing can be sent
            if (!this.getChatInputText() && !this.getSendButton()) return;
            if (!this.needsInterception()) return;

            this.log("Send (Enter) intercepted: model alignment required before dispatch...");
            e.preventDefault();
            e.stopImmediatePropagation();
            e.stopPropagation();

            await this.executeInterceptedSend();
        }, true);

        window.addEventListener('click', async (e) => {
            if (!this.needsInterception()) return;

            const sendBtn = this.getSendButton();
            const isSendClick = (sendBtn && (e.target === sendBtn || sendBtn.contains(e.target))) ||
                (e.target instanceof Element && !!e.target.closest('button[aria-label*="Send" i], button[aria-label*="發送" i], button[aria-label*="傳送" i], button.send-button'));

            if (!isSendClick) return;

            this.log("Send (Click) intercepted: model alignment required before dispatch...");
            e.preventDefault();
            e.stopImmediatePropagation();
            e.stopPropagation();

            await this.executeInterceptedSend();
        }, true);
    }

    formatPillModelName(rawName, rawId = null) {
        const clean = (rawName || '').replace(/^Gemini\s+/i, '').trim();
        if (clean && !/^[a-f0-9]{12,32}$/i.test(clean)) {
            return clean;
        }
        const idStr = (rawId || '').trim();
        if (idStr && !/^[a-f0-9]{12,32}$/i.test(idStr)) {
            return idStr.charAt(0).toUpperCase() + idStr.slice(1);
        }
        return null;
    }

    formatThinkingLabel(level) {
        if (!level) return null;
        if (typeof level === 'string') {
            return level.charAt(0).toUpperCase() + level.slice(1);
        }
        return 'Extended Thinking';
    }

    async executeInterceptedSend() {
        if (this.isHandlingSend) return;
        this.isHandlingSend = true;

        try {
            const beforeState = this.getTriggerState();
            const needModel = !!(this.config.lockedModel && !this.isModelCurrentlyActive(beforeState));
            const needThinking = !!(
                this.config.lockedThinking &&
                !(typeof this.config.lockedThinking === 'string' && beforeState?.thinkingLevel === this.config.lockedThinking)
            );

            const targetModelLabel = needModel
                ? this.formatPillModelName(this.config.lockedModelName, this.config.lockedModel)
                : this.formatPillModelName(beforeState?.primaryText);
            const targetThinkingLabel = needThinking
                ? this.formatThinkingLabel(this.config.lockedThinking)
                : null;

            this.showPill({
                action: needModel ? '切換至' : (needThinking ? '切換思考' : '準備發送'),
                modelName: targetModelLabel,
                thinkingLabel: targetThinkingLabel
            });

            // Wait for any in-flight proactive switch first
            if (this.activeSwitchPromise) {
                await this.activeSwitchPromise;
            }

            let switchResult = null;
            if (!this.isStateSynced()) {
                switchResult = await this.ensureTargetModelSelected({ fromSend: true });
            }

            // Update pill with actual post-switch state before dispatching formal send
            const afterState = this.getTriggerState();
            const actualModel = this.formatPillModelName(afterState?.primaryText) || this.formatPillModelName(this.config.lockedModelName);
            const actualThinking = afterState?.thinkingLevel ? this.formatThinkingLabel(afterState.thinkingLevel) : null;

            if (switchResult?.modelMissing) {
                this.showPill({
                    action: '已略過舊鎖定，使用',
                    modelName: actualModel || '目前模型',
                    thinkingLabel: actualThinking
                });
                await this.delay(450);
            } else if (actualModel || actualThinking) {
                this.showPill({
                    action: '發送中',
                    modelName: actualModel,
                    thinkingLabel: actualThinking
                });
                await this.delay(160);
            } else {
                await this.delay(100);
            }

            this.hidePill();

            // Formal Send Dispatch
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

            // If user already started typing, stop proactive attempts and defer to send interception
            if (this.isUserActivelyTyping()) {
                clearInterval(interval);
                this.log("User is typing on load; deferring model alignment until Send.");
                return;
            }

            const triggerBtn = this.getModelTriggerButton();
            if (triggerBtn) {
                clearInterval(interval);
                if (!this.isStateSynced() && !this.isUserActivelyTyping()) {
                    this.log("Proactively aligning model in background on idle page load...");
                    await this.ensureTargetModelSelected({ fromSend: false });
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
        this.pillEl.classList.toggle('tv-theme-dark', isDark);
        this.pillEl.classList.toggle('tv-theme-light', !isDark);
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

    escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    showPill(optsOrModel, legacyThinking = null) {
        if (!this.pillEl) this.createPill();
        this.syncTheme();

        const opts = (optsOrModel && typeof optsOrModel === 'object')
            ? optsOrModel
            : {
                action: '切換至',
                modelName: this.formatPillModelName(optsOrModel),
                thinkingLabel: this.formatThinkingLabel(legacyThinking)
            };

        const labelEl = this.pillEl?.querySelector('.tv-island-label');
        if (labelEl) {
            let html = '';
            if (opts.action) {
                html += `<span class="tv-island-action">${this.escapeHtml(opts.action)}</span>`;
            }
            if (opts.modelName) {
                html += `<span class="tv-island-model">${this.escapeHtml(opts.modelName)}</span>`;
            }
            if (opts.thinkingLabel) {
                if (opts.modelName) {
                    html += `<span class="tv-island-divider">·</span>`;
                }
                html += `<span class="tv-island-tag">Thinking ${this.escapeHtml(opts.thinkingLabel)}</span>`;
            }
            if (!html) {
                html = `<span class="tv-island-model">對齊模型中</span>`;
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

    initCapsuleResponsiveness() {
        const checkCapsule = () => {
            const triggerBtn = this.getModelTriggerButton();
            if (!triggerBtn) return;
            const inputContainer = triggerBtn.closest('.input-area-container, [class*="input-area"], form, main');
            const containerWidth = inputContainer ? inputContainer.getBoundingClientRect().width : window.innerWidth;
            const isCompact = containerWidth > 0 && containerWidth < 760;
            triggerBtn.classList.toggle('tv-compact-capsule', isCompact);
        };
        window.addEventListener('resize', checkCapsule, { passive: true });
        setInterval(checkCapsule, 1500);
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
