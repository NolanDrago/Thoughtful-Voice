import { BaseStrategy } from './base-strategy.js';

/**
 * VertexAISearchStrategy - Strategy for vertexaisearch.cloud.google.com
 *
 * Supports Google Vertex AI Search / Agentspace / Gemini Enterprise web UI.
 * Handles both standard Light DOM and nested open Shadow DOM (Lit / Web Components)
 * for locating the prompt editor, file inputs, and drop zones.
 */
export class VertexAISearchStrategy extends BaseStrategy {
    constructor() {
        super('Vertex AI Search');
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
        const visited = new Set();

        const traverse = (node) => {
            if (!node || visited.has(node)) return;
            visited.add(node);

            if (typeof node.querySelectorAll === 'function') {
                try {
                    const matches = node.querySelectorAll(selector);
                    for (const el of matches) {
                        results.push(el);
                    }
                } catch {
                    // Ignore invalid selector errors in edge cases
                }

                const allElements = node.querySelectorAll('*');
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
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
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
            'nav',
            'aside',
            '[role="navigation"]',
            'header'
        ].join(', ');

        const excludedAncestor = element.closest(excludedSelector);
        return Boolean(
            excludedAncestor &&
            excludedAncestor !== document.body &&
            excludedAncestor !== document.documentElement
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
            const maxWait = 15000;

            const check = () => {
                if (this.getInputElement() || this.getInjectionTarget()) {
                    console.log('Thoughtful Voice: Vertex AI Search DOM elements ready');
                    resolve();
                    return;
                }

                if (Date.now() - startTime > maxWait) {
                    console.log('Thoughtful Voice: Vertex AI Search wait timeout, proceeding with fallback');
                    resolve();
                    return;
                }

                setTimeout(check, 500);
            };
            check();
        });
    }

    _hasGantryShell() {
        return Boolean(document.getElementById('gantry-shell-host'));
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
                    window.removeEventListener('message', onAck);
                    resolve(false);
                }, 8000);

                const onAck = (ev) => {
                    if (ev.source !== window || ev.data?.type !== 'TV_ATTACH_FILE_ACK' || ev.data.requestId !== requestId) return;
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);
                    window.removeEventListener('message', onAck);
                    resolve(Boolean(ev.data.ok));
                };
                window.addEventListener('message', onAck);

                window.postMessage({
                    type: 'TV_ATTACH_FILE',
                    requestId,
                    fileName: file.name,
                    fileType: file.type,
                    lastModified: file.lastModified,
                    fileData: reader.result
                }, '*');
            };
            reader.onerror = () => resolve(false);
            reader.readAsDataURL(file);
        });
    }

    async _tryUploadStrategy(strategyName, file) {
        if (strategyName === 'gantryBridge') {
            return await this._gantryBridgeUpload(file);
        }
        return await super._tryUploadStrategy(strategyName, file);
    }

    getInjectionTarget() {
        // If Gantry shell overlay is active, always use fixed floating buttons above the shell
        if (this._hasGantryShell()) {
            return null;
        }

        // Note: Extension CSS is injected into the main document (Light DOM).
        // Only inject inline into Light DOM containers so styles remain intact.
        // If the chat bar lives strictly inside a Shadow DOM, returning null lets
        // Injector fall back cleanly to fixed positioning on document.body.
        const lightInput = document.querySelector(
            '.ProseMirror[contenteditable="true"], [role="textbox"][contenteditable="true"], textarea[placeholder], textarea'
        );

        if (lightInput && !this._isExcludedElement(lightInput)) {
            // Priority 1: Look for trailing/action button row inside the input container
            const container = this._findParent(lightInput, (el) => {
                if (this._isExcludedElement(el)) return false;
                if (el === document.body || el === document.documentElement) return false;
                return el.querySelectorAll('button').length >= 1;
            }, 8);

            if (container) {
                const sendBtn = container.querySelector(
                    'button[aria-label*="Send" i], button[aria-label*="Submit" i], button[aria-label*="傳送"], button[aria-label*="发送"], button[type="submit"]'
                );
                if (sendBtn?.parentElement && !this._isExcludedElement(sendBtn.parentElement)) {
                    return {
                        container: sendBtn.parentElement,
                        insertBefore: sendBtn
                    };
                }

                return {
                    container: container,
                    insertBefore: null
                };
            }
        }

        // Fallback: null triggers fixed floating buttons on document.body (works seamlessly over Shadow DOM UIs)
        return null;
    }

    getInputElement() {
        return this._findFirstDeep([
            '.ProseMirror[contenteditable="true"]',
            '[role="textbox"][contenteditable="true"]',
            'div[contenteditable="true"]',
            'textarea[aria-label]',
            'textarea',
            '[role="textbox"]'
        ], true);
    }

    // ========== Optional Overrides ==========

    getFileInputElement() {
        const inputs = this._queryAllDeep('input[type="file"]', document);
        return inputs.length > 0 ? inputs[0] : null;
    }

    getUploadStrategies() {
        return ['gantryBridge', 'paste', 'fileInput', 'dragAndDrop'];
    }

    getDropZone() {
        return this.getInputElement() || document.body;
    }
}
