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
        this.isWaitingPillVisible = false;
        this.hasDeferredAlignment = false;
        this.lastPillSignature = '';
        this.waitingStatusTimer = null;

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
        // Avoid mutating menu DOM while automated model/thinking switching is interacting with it
        if (this.isSwitching) return;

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
     * Check whether an element is rendered, visible, and ready to receive pointer events
     */
    isElementInteractable(el) {
        if (!el || !el.isConnected) return false;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 4 || rect.height <= 4) return false;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
            return false;
        }
        const opacity = parseFloat(style.opacity || '1');
        return Number.isNaN(opacity) ? true : opacity > 0.5;
    }

    async waitForElementInteractable(elOrGetter, timeoutMs = 600) {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
            const el = typeof elOrGetter === 'function' ? elOrGetter() : elOrGetter;
            if (this.isElementInteractable(el)) {
                return el;
            }
            await this.delay(40);
        }
        return typeof elOrGetter === 'function' ? elOrGetter() : elOrGetter;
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
            const el = typeof elOrGetter === 'function' ? elOrGetter() : elOrGetter;
            if (this.isElementInteractable(el)) {
                const rect = el.getBoundingClientRect();
                if (
                    lastRect &&
                    Math.abs(rect.left - lastRect.left) <= maxDelta &&
                    Math.abs(rect.top - lastRect.top) <= maxDelta &&
                    Math.abs(rect.width - lastRect.width) <= maxDelta &&
                    Math.abs(rect.height - lastRect.height) <= maxDelta
                ) {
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

        return typeof elOrGetter === 'function' ? elOrGetter() : elOrGetter;
    }

    describeElement(el) {
        if (!el || !(el instanceof Element)) return 'null';
        const tag = el.tagName.toLowerCase();
        const id = el.id ? `#${el.id}` : '';
        const cls = typeof el.className === 'string' && el.className.trim()
            ? `.${el.className.trim().split(/\s+/).slice(0, 3).join('.')}`
            : '';
        return `${tag}${id}${cls}`;
    }

    /**
     * Find a verified hit point inside `item` (away from the right-side star button)
     * using `document.elementFromPoint` so we never click through onto a backdrop or neighbor.
     */
    resolveHitTarget(item) {
        const textTarget = item.querySelector(
            '.label-container, .label, .mode-title, .title, .title-and-description, .mat-mdc-menu-item-text, .gds-mode-title, gem-menu-item-content'
        ) || item.firstElementChild || item;

        const itemRect = item.getBoundingClientRect();
        const textRect = textTarget.getBoundingClientRect();
        const useRect = (textRect.width > 8 && textRect.height > 8) ? textRect : itemRect;

        // Keep safely left of any injected star button on the right edge
        const starBtn = item.querySelector(':scope > .tv-model-star-btn');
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
            if (
                topEl &&
                (topEl === item || item.contains(topEl)) &&
                !topEl.closest('.tv-model-star-btn')
            ) {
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
                pointerType: 'mouse',
                isPrimary: true
            };
            try {
                if (includeEnter) {
                    if (submenuContainer && submenuContainer !== item) {
                        submenuContainer.dispatchEvent(new PointerEvent('pointerenter', { ...init, bubbles: false }));
                        submenuContainer.dispatchEvent(new MouseEvent('mouseenter', { ...init, bubbles: false }));
                    }
                    item.dispatchEvent(new PointerEvent('pointerenter', { ...init, bubbles: false }));
                    item.dispatchEvent(new MouseEvent('mouseenter', { ...init, bubbles: false }));
                    if (dispatchTarget !== item) {
                        dispatchTarget.dispatchEvent(new PointerEvent('pointerenter', { ...init, bubbles: false }));
                        dispatchTarget.dispatchEvent(new MouseEvent('mouseenter', { ...init, bubbles: false }));
                    }
                }
                dispatchTarget.dispatchEvent(new PointerEvent('pointerover', init));
                dispatchTarget.dispatchEvent(new MouseEvent('mouseover', init));
                dispatchTarget.dispatchEvent(new PointerEvent('pointermove', init));
                dispatchTarget.dispatchEvent(new MouseEvent('mousemove', init));
            } catch (e) {}
        };

        fireMove(0, 0, true);
        const firstHalf = Math.max(60, Math.round(dwellMs * 0.55));
        const secondHalf = Math.max(60, dwellMs - firstHalf);
        await this.delay(firstHalf);

        // Micro-settle mouse movement so hover-intent timers confirm cursor resting inside target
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

        const clickTarget = preferHost ? item : (hitEl || textTarget || item);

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

            clickTarget.dispatchEvent(new PointerEvent('pointerdown', { ...baseInit, pointerType: 'mouse', isPrimary: true }));
            clickTarget.dispatchEvent(new MouseEvent('mousedown', baseInit));
            clickTarget.dispatchEvent(new PointerEvent('pointerup', { ...baseInit, buttons: 0, pointerType: 'mouse', isPrimary: true }));
            clickTarget.dispatchEvent(new MouseEvent('mouseup', { ...baseInit, buttons: 0 }));
            clickTarget.dispatchEvent(new MouseEvent('click', { ...baseInit, buttons: 0, detail: 1 }));
        } catch (e) {
            if (typeof clickTarget.click === 'function') {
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
     * Check whether a submenu element is currently visible and ready for interaction
     */
    isSubmenuVisible(submenu) {
        if (!submenu || !submenu.isConnected) return false;
        const container = submenu.closest('.submenu-container');
        if (container) {
            const containerStyle = window.getComputedStyle(container);
            if (containerStyle.display === 'none' || containerStyle.visibility === 'hidden') {
                return false;
            }
        }
        if (submenu.getAttribute('data-visible') === 'false') return false;
        return this.isElementInteractable(submenu);
    }

    /**
     * Open the nested Thinking Level submenu reliably:
     * 1. Wait for trigger rect to stabilize, hover and dwell (handles hover-intent delay)
     * 2. Re-dwell once if site is still hydrating
     * 3. Only fall back to click or ArrowRight separately so they don't toggle open->closed
     * 4. Once visible, wait for the submenu's bounding box to stop moving before returning
     */
    async openThinkingSubmenu(trigger, menuPanel, maxWaitMs = 2000) {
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
                // Wait until submenu slide/flip animation finishes and bounding box stabilizes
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
                trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, bubbles: true }));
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

        const focusable = targetItem.matches('button, [tabindex], [role^="menuitem"]')
            ? targetItem
            : (targetItem.querySelector('button, [tabindex], [role^="menuitem"]') || targetItem);

        // Ensure submenu stays open and receives keyboard focus
        if (!this.isSubmenuVisible(submenu) && submenuTrigger?.isConnected) {
            submenuTrigger.focus?.();
            submenuTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, bubbles: true }));
            await this.delay(180);
        }

        focusable.focus?.();
        await this.delay(80);

        // If direct focus did not land inside targetItem, step through submenu with ArrowDown
        if (document.activeElement !== focusable && !targetItem.contains(document.activeElement) && submenu?.isConnected) {
            for (let i = 0; i < 6; i++) {
                const active = document.activeElement || submenu;
                active.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, bubbles: true }));
                await this.delay(60);
                if (document.activeElement === focusable || targetItem.contains(document.activeElement)) {
                    break;
                }
            }
        }

        const keyTarget = (document.activeElement && (document.activeElement === targetItem || targetItem.contains(document.activeElement)))
            ? document.activeElement
            : focusable;

        const fireKey = (key, code, keyCode) => {
            const init = { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true, composed: true };
            keyTarget.dispatchEvent(new KeyboardEvent('keydown', init));
            keyTarget.dispatchEvent(new KeyboardEvent('keypress', init));
            keyTarget.dispatchEvent(new KeyboardEvent('keyup', init));
        };

        fireKey('Enter', 'Enter', 13);
        await this.delay(140);

        if (this.getActiveModelMenuPanel() && targetItem.isConnected && !this.isItemChecked(targetItem)) {
            fireKey(' ', 'Space', 32);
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
            if (typeof targetLevel === 'string' && preCheck?.thinkingLevel === targetLevel) {
                this.runtimeState.thinkingLevel = targetLevel;
                this.runtimeState.thinkingActive = true;
                await this.closeMenuCleanly();
                return { status: 'already_aligned', switched: false, verified: true };
            }

            const mainMenu = await this.openDropdownMenu(2500);
            if (!mainMenu) {
                this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: failed to open main model menu.`);
                await this.delay(220);
                continue;
            }

            // Wait until main menu finishes positioning/animating
            await this.waitForRectStable(mainMenu, { timeoutMs: 700, settleMs: 60 });

            const submenuTrigger = this.findThinkingSubmenuTrigger(mainMenu);
            if (!submenuTrigger) {
                return { status: 'no_submenu_trigger', mainMenu, switched: false, verified: false };
            }

            if (targetLevel === true) {
                this.warn("[Cycle 2] Clearing legacy boolean thinking lock on 3-tier Thinking level menu.");
                await this.saveConfig({ lockedThinking: null, lockedThinkingName: null });
                await this.closeMenuCleanly();
                return { status: 'cleared_legacy', switched: false, verified: true };
            }

            let submenu = await this.openThinkingSubmenu(submenuTrigger, mainMenu, 2000);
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
                return { status: 'already_aligned', switched: false, verified: true };
            }

            // Wait until target item's bounding box completely stops moving
            await this.waitForRectStable(targetItem, { timeoutMs: 800, settleMs: 65 });

            if (attempt < maxAttempts) {
                // Attempt 1 & 2: Calibrated pointer hover + verified single click
                const dwellMs = attempt === 1 ? 220 : 340;
                this.log(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: hovering (${dwellMs}ms) then calibrated click on '${targetLevel}'...`);
                await this.hoverAndDwell(targetItem, dwellMs);

                if (!targetItem.isConnected || !this.isSubmenuVisible(submenu)) {
                    this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: submenu closed during hover dwell. Retrying...`);
                    await this.closeMenuCleanly();
                    await this.delay(220);
                    continue;
                }

                // Re-check rect stability right before click in case hover shifted layout
                await this.waitForRectStable(targetItem, { timeoutMs: 350, settleMs: 50 });
                const clickRes = this.clickElementLeftBiased(targetItem, { preferHost: attempt === 2 });
                this.log(
                    `[Cycle 2] Attempt ${attempt}/${maxAttempts} click at (${Math.round(clickRes.clientX || 0)}, ${Math.round(clickRes.clientY || 0)}) hitVerified=${clickRes.hitVerified} top=${this.describeElement(clickRes.actualTopEl)}`
                );
            } else {
                // Attempt 3: Zero-coordinate keyboard selection (bypasses mouse coordinates & layout offsets)
                this.log(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: using zero-coordinate keyboard route for '${targetLevel}'...`);
                await this.selectThinkingItemByKeyboard(submenuTrigger, submenu, targetItem);
            }

            // Actively verify whether the selection took effect (pill updated, menu closed cleanly, or item checked)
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
                        // Model pill layout does not render secondary thinking text; trust natural menu close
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
                return { status: 'switched', switched: true, verified: true };
            }

            this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts} did not confirm thinking level '${targetLevel}' (closedNaturally=${closedNaturally}). Retrying...`);
            await this.closeMenuCleanly();
            await this.delay(280);
        }

        return { status: 'failed', switched: false, verified: false };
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
            this.updateDeferredTypingStatus();
        };

        window.addEventListener('compositionstart', (e) => {
            if (this.isChatInputNode(e.target)) {
                this.isUserComposing = true;
                this.lastTypingAt = Date.now();
                this.updateDeferredTypingStatus();
            }
        }, true);

        window.addEventListener('compositionend', (e) => {
            if (this.isChatInputNode(e.target)) {
                this.isUserComposing = false;
                this.lastTypingAt = Date.now();
                this.updateDeferredTypingStatus();
            }
        }, true);

        window.addEventListener('input', markTyping, true);
        window.addEventListener('keydown', markTyping, true);
        window.addEventListener('paste', markTyping, true);
    }

    /**
     * Return true when the user is actively typing, composing IME, drafting text, or recording voice/screen
     */
    isUserTypingOrDrafting() {
        if (this.isUserComposing) return true;
        if (this.getChatInputText().length > 0) return true;
        if (Date.now() - this.lastTypingAt < 3500) return true;
        if (document.querySelector('#thoughtful-voice-btn.recording, #ai-screen-recorder-btn.recording')) return true;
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
        const currentModelKey = state.modeId || state.primaryText || 'unknown';

        let needThinking = false;
        if (hasThinkingLock && this.runtimeState.thinkingUnsupportedFor !== currentModelKey) {
            if (typeof this.config.lockedThinking === 'string') {
                if (state.thinkingLevel) {
                    needThinking = (state.thinkingLevel !== this.config.lockedThinking);
                } else {
                    needThinking = (this.runtimeState.thinkingLevel !== this.config.lockedThinking);
                }
            } else {
                needThinking = (this.runtimeState.thinkingActive !== true);
            }
        }

        if (!needModel && !needThinking) return null;

        const modelName = needModel
            ? this.formatPillModelName(this.config.lockedModelName, this.config.lockedModel)
            : this.formatPillModelName(state.primaryText);
        const thinkingLabel = needThinking
            ? this.formatThinkingLabel(this.config.lockedThinking)
            : null;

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

        // Don't clutter while the user has manually opened the model menu
        if (this.getActiveModelMenuPanel()) {
            if (this.isWaitingPillVisible) {
                this.hidePill();
            }
            return;
        }

        if (this.isUserTypingOrDrafting()) {
            this.hasDeferredAlignment = true;
            this.showPill({
                mode: 'waiting',
                action: pending.needModel ? '等待你打完字 · 發送時切換至' : '等待你打完字 · 發送時切換思考',
                modelName: pending.modelName,
                thinkingLabel: pending.thinkingLabel
            });
            return;
        }

        if (this.isWaitingPillVisible) {
            this.hidePill();
        }

        // User cleared their draft and went idle: quietly align in the background now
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
                        this.log("[Cycle 2] Aligning Thinking Level with hover-dwell & verification...", targetLevel);
                        const submenuResult = await this.alignSubmenuThinkingLevel(targetLevel, 3);

                        if (submenuResult.status === 'switched') {
                            result.switchedThinking = true;
                        } else if (submenuResult.status === 'no_submenu_trigger') {
                            const mainMenu = submenuResult.mainMenu;
                            // Fallback: flat thinking items or legacy slide-toggle switch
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
                                this.runtimeState.thinkingLevel = (typeof targetLevel === 'string') ? targetLevel : 'high';
                                this.runtimeState.thinkingActive = true;
                            } else {
                                const currentModelKey = postModelState?.modeId || postModelState?.primaryText || 'unknown';
                                this.runtimeState.thinkingUnsupportedFor = currentModelKey;
                                this.log(`[Cycle 2] Current model (${currentModelKey}) does not expose thinking level. Closing menu.`);
                                await this.closeMenuCleanly();
                            }
                        } else if (submenuResult.status === 'failed') {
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

            this.hasDeferredAlignment = false;
            this.showPill({
                mode: 'switching',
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
                    mode: 'switching',
                    action: '已略過舊鎖定，使用',
                    modelName: actualModel || '目前模型',
                    thinkingLabel: actualThinking
                });
                await this.delay(450);
            } else if (switchResult?.thinkingFailed) {
                this.showPill({
                    mode: 'switching',
                    action: '思考等級未能確認，使用',
                    modelName: actualModel || '目前模型',
                    thinkingLabel: actualThinking
                });
                await this.delay(500);
            } else if (actualModel || actualThinking) {
                this.showPill({
                    mode: 'switching',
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

            // If user already started typing, stop proactive attempts, show clear waiting status, and defer to send interception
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
                mode: 'switching',
                action: '切換至',
                modelName: this.formatPillModelName(optsOrModel),
                thinkingLabel: this.formatThinkingLabel(legacyThinking)
            };

        const mode = opts.mode || 'switching';
        const isWaiting = (mode === 'waiting');
        const signature = `${mode}|${opts.action || ''}|${opts.modelName || ''}|${opts.thinkingLabel || ''}`;

        if (this.pillEl?.classList.contains('show') && this.lastPillSignature === signature) {
            return;
        }
        this.lastPillSignature = signature;

        this.pillEl?.classList.toggle('tv-pill-waiting', isWaiting);
        this.isWaitingPillVisible = isWaiting;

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
        this.isWaitingPillVisible = false;
        this.lastPillSignature = '';
        if (this.pillEl) {
            this.pillEl.classList.remove('show', 'tv-pill-waiting');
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
