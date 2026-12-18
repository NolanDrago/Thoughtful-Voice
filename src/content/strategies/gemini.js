import { BaseStrategy } from './base-strategy.js';
import { GeminiModelManager } from './gemini-model-manager.js';

/**
 * GeminiStrategy - Strategy for gemini.google.com
 * 
 * Gemini uses a contenteditable div with role="textbox" for input.
 * Upload is best done via clipboard paste event.
 */
export class GeminiStrategy extends BaseStrategy {
    constructor() {
        super('Gemini');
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
            'bard-sidenav',
            'side-navigation-content',
            'side-nav-action-button',
            'conversations-list',
            'conversation-list-item',
            '.conversation-items-container',
            '.conversations-container',
            '[data-test-id="actions-menu-button"]',
            'nav',
            'aside',
            '[role="navigation"]'
        ].join(', ');

        const excludedAncestor = element.closest(excludedSelector);
        return Boolean(
            excludedAncestor &&
            excludedAncestor !== document.body &&
            excludedAncestor !== document.documentElement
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
                '.text-input-field, fieldset.input-area-fieldset, .input-area, input-area-v2, .input-area-container, input-container, fieldset, form'
            );
            if (container && !this._isExcludedElement(container) && container.querySelector('button')) {
                return container;
            }

            // Fallback: walk up from textbox to nearest non-excluded container that holds toolbar buttons
            const buttonAncestor = this._findParent(inputArea, (el) => {
                if (this._isExcludedElement(el)) return false;
                if (el === document.body || el === document.documentElement) return false;
                return el.querySelectorAll('button').length >= 1;
            }, 8);
            if (buttonAncestor) {
                return buttonAncestor;
            }
        }

        const directContainer = document.querySelector(
            '.text-input-field, fieldset.input-area-fieldset, .input-area, input-area-v2, .input-area-container, input-container'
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
        return new Promise(resolve => {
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
        const searchRoot = inputContainer || document.querySelector('main, chat-window') || document;

        // Priority 1: Inside trailing-actions-wrapper (horizontal flex row), right before model-picker-container
        // Layout becomes: [MIC] [CRT] [Model Picker] [Dictate/Send]
        const trailingActions = this._queryFirstValid(searchRoot, [
            '.trailing-actions-wrapper'
        ]);
        if (trailingActions) {
            const modelPicker = trailingActions.querySelector(
                ':scope > .model-picker-container, :scope > bard-mode-switcher'
            );
            return {
                container: trailingActions,
                insertBefore: modelPicker || trailingActions.firstElementChild || null
            };
        }

        // Priority 2: Direct parent of bard-mode-switcher / model-picker-container (if trailing-actions-wrapper renamed)
        const modelPickerFallback = this._queryFirstValid(searchRoot, [
            '.model-picker-container',
            'bard-mode-switcher'
        ]);
        if (modelPickerFallback?.parentElement && !this._isExcludedElement(modelPickerFallback.parentElement)) {
            return {
                container: modelPickerFallback.parentElement,
                insertBefore: modelPickerFallback
            };
        }

        // Priority 3: Next to the Tools button (toolbox-drawer-button-container)
        const toolsContainer = this._queryFirstValid(searchRoot, ['.toolbox-drawer-button-container']);
        if (toolsContainer?.parentElement && !this._isExcludedElement(toolsContainer.parentElement)) {
            return {
                container: toolsContainer.parentElement,
                insertBefore: toolsContainer.nextSibling
            };
        }

        // Priority 4: Look for the persistent action buttons row inside the input area
        const actionButtonsRow = this._queryFirstValid(searchRoot, [
            '[class*="action-button-row"]',
            '[class*="input-area-tools"]',
            '.input-buttons-wrapper-bottom',
            '.leading-actions-wrapper'
        ]);
        if (actionButtonsRow) {
            return {
                container: actionButtonsRow,
                insertBefore: null
            };
        }

        // Priority 4: Fallback to native mic button if model selector & toolbars are absent
        let micButton = this._queryFirstValid(searchRoot, [
            '.speech_dictation_mic_button',
            'button[class*="mic-button"]',
            'gem-icon-button[class*="mic-button"]'
        ]);

        // Loose aria-label matching is ONLY allowed inside the confirmed input container
        if (!micButton && inputContainer) {
            micButton = this._queryFirstValid(inputContainer, [
                'button[aria-label*="dictate" i]',
                'button[aria-label*="microphone" i]',
                'button[aria-label*="mic" i]',
                'button[aria-label*="麥克風"]',
                'button[aria-label*="麦克风"]',
                'button[aria-label*="voice" i]',
                'button[aria-label*="語音"]',
                'button[aria-label*="语音"]'
            ]);
        }

        if (micButton?.parentElement && !this._isExcludedElement(micButton.parentElement)) {
            return {
                container: micButton.parentElement,
                insertBefore: micButton
            };
        }

        // Priority 5: Look for any persistent container that has the upload button (strictly excluding popups/sidebar)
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

        // Priority 5: Input area wrapper (last resort)
        const inputArea = this.getInputElement();
        if (inputArea?.parentElement && !this._isExcludedElement(inputArea)) {
            const target = inputContainer ||
                inputArea.closest('.input-area-container, .input-wrapper, rich-textarea, [class*="input-area"]') ||
                inputArea.parentElement.parentElement;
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
        // Gemini works best with paste, then drag & drop
        // File input is less reliable
        return ['paste', 'dragAndDrop'];
    }

    getDropZone() {
        // Gemini's textbox is the best drop zone
        return this.getInputElement() || document.body;
    }
}
