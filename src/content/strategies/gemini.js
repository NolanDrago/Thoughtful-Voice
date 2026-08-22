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

    // ========== Required Implementations ==========

    async waitForDOM() {
        return new Promise(resolve => {
            const check = () => {
                const micButton = document.querySelector('.speech_dictation_mic_button, [class*="mic-button"], button[aria-label*="mic" i], button[aria-label*="voice" i]');
                const toolsContainer = document.querySelector('.toolbox-drawer-button-container');
                const textbox = document.querySelector('[role="textbox"]');

                if ((micButton && !this._isTemporaryPopup(micButton)) ||
                    (toolsContainer && !this._isTemporaryPopup(toolsContainer)) ||
                    textbox) {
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
        console.log("Thoughtful Voice: Looking for Gemini injection target...");

        // Priority 1: Next to native mic button (speech_dictation_mic_button) - Most persistent on input toolbar
        const micButton = document.querySelector('.speech_dictation_mic_button, button[aria-label*="mic" i], button[aria-label*="voice" i], [class*="mic-button"]');
        if (micButton?.parentElement && !this._isTemporaryPopup(micButton)) {
            console.log("Thoughtful Voice: Found native mic button, injecting alongside it");
            return {
                container: micButton.parentElement,
                insertBefore: micButton
            };
        }

        // Priority 2: Next to the Tools button (toolbox-drawer-button-container)
        const toolsContainer = document.querySelector('.toolbox-drawer-button-container');
        if (toolsContainer?.parentElement && !this._isTemporaryPopup(toolsContainer)) {
            console.log("Thoughtful Voice: Found Tools button container");
            return {
                container: toolsContainer.parentElement,
                insertBefore: toolsContainer.nextSibling
            };
        }

        // Priority 3: Look for the persistent action buttons row
        const actionButtonsRow = document.querySelector('[class*="action-button-row"], [class*="input-area-tools"]');
        if (actionButtonsRow && !this._isTemporaryPopup(actionButtonsRow)) {
            console.log("Thoughtful Voice: Found action buttons row");
            return {
                container: actionButtonsRow,
                insertBefore: null
            };
        }

        // Priority 4: Look for any persistent container that has the upload button (strictly excluding popup menus)
        const uploadButtons = document.querySelectorAll('.upload-card-button, [class*="upload-button"]');
        for (const btn of uploadButtons) {
            if (!this._isTemporaryPopup(btn)) {
                const parent = this._findParent(btn, (el) => {
                    if (this._isTemporaryPopup(el)) return false;
                    const buttonChildren = el.querySelectorAll('button, [role="button"]');
                    return buttonChildren.length > 1;
                });

                if (parent && !this._isTemporaryPopup(parent)) {
                    console.log("Thoughtful Voice: Found common parent with multiple buttons");
                    return { container: parent, insertBefore: null };
                }

                if (btn.parentElement && !this._isTemporaryPopup(btn.parentElement)) {
                    console.log("Thoughtful Voice: Using persistent upload button parent as fallback");
                    return { container: btn.parentElement, insertBefore: null };
                }
            }
        }

        // Priority 5: Input area wrapper (last resort)
        const inputArea = this.getInputElement();
        if (inputArea?.parentElement && !this._isTemporaryPopup(inputArea)) {
            console.log("Thoughtful Voice: Using textbox container as last resort");
            const target = inputArea.closest('.input-area-container, .input-wrapper, rich-textarea, [class*="input-area"]') ||
                inputArea.parentElement.parentElement ||
                document.body;
            return { container: target, insertBefore: null };
        }

        console.warn("Thoughtful Voice: No suitable injection target found for Gemini");
        return null;
    }

    getInputElement() {
        return document.querySelector('[role="textbox"]');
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
