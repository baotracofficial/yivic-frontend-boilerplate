/**
 * SiteHeader Controller
 *
 * Manages responsive navigation state, multi-level accessible submenus,
 * viewport-aware flyout/alignment positioning on hover, focus, and scroll,
 * sticky scroll detection, and lifecycle cleanup.
 */
class SiteHeader {
    static DEFAULT_OPTIONS = Object.freeze({
        desktopBreakpoint: "(min-width: 992px)",
        scrollThreshold: 50,
        viewportPadding: 12,
        defaultSubmenuWidth: 220,
        accordionSubmenus: true,
        closeOnOutsideClick: true,
        closeOnEscape: true,
        closeOnNavClick: true,
    });

    static SELECTORS = Object.freeze({
        header: ".site-header",
        menuToggle: ".site-header__menu-toggle",
        submenuToggle: ".site-header__submenu-toggle",
        submenu: ".site-header__submenu",
        navHasChildren: ".site-header__nav-item--has-children",
        submenuHasChildren: ".site-header__submenu-item--has-children",
        navLink: ".site-header__nav-link, .site-header__submenu-link",
    });

    static CLASSES = Object.freeze({
        menuOpen: "site-header--menu-open",
        sticky: "site-header--sticky",
        scrolled: "site-header--scrolled",
        flyoutRight: "is-flyout-right",
        alignEnd: "is-align-end",
    });

    /** @type {WeakMap<HTMLElement, SiteHeader>} */
    static #instances = new WeakMap();

    /** @type {HTMLElement} */
    #root;
    /** @type {typeof SiteHeader.DEFAULT_OPTIONS} */
    #options;
    /** @type {HTMLButtonElement | null} */
    #menuToggle;
    /** @type {NodeListOf<HTMLButtonElement>} */
    #submenuToggles;
    /** @type {NodeListOf<HTMLElement>} */
    #submenus;
    /** @type {MediaQueryList} */
    #desktopMedia;
    /** @type {AbortController} */
    #abortController;
    /** @type {boolean} */
    #isScrolled = false;
    /** @type {boolean} */
    #scrollTicking = false;

    /**
     * @param {HTMLElement} element
     * @param {Partial<typeof SiteHeader.DEFAULT_OPTIONS>} [options]
     */
    constructor(element, options = {}) {
        if (!(element instanceof HTMLElement)) {
            throw new TypeError("SiteHeader requires a valid HTMLElement.");
        }

        // Prevent duplicate initialization on the same element
        const existing = SiteHeader.#instances.get(element);
        if (existing) return existing;

        this.#root = element;
        this.#options = { ...SiteHeader.DEFAULT_OPTIONS, ...options };
        this.#menuToggle = this.#root.querySelector(SiteHeader.SELECTORS.menuToggle);
        this.#submenuToggles = this.#root.querySelectorAll(
            SiteHeader.SELECTORS.submenuToggle
        );
        this.#submenus = this.#root.querySelectorAll(SiteHeader.SELECTORS.submenu);
        this.#desktopMedia = window.matchMedia(this.#options.desktopBreakpoint);
        this.#abortController = new AbortController();

        SiteHeader.#instances.set(element, this);
        this.#bindEvents();
        this.#syncInitialState();
    }

    /**
     * Initializes all matching header elements within a root container.
     *
     * @param {ParentNode} [container=document]
     * @param {Partial<typeof SiteHeader.DEFAULT_OPTIONS>} [options]
     * @returns {SiteHeader[]}
     */
    static initAll(container = document, options = {}) {
        return Array.from(
            container.querySelectorAll(SiteHeader.SELECTORS.header),
            (el) => new SiteHeader(el, options)
        );
    }

    /**
     * Retrieves the controller instance bound to a specific element.
     *
     * @param {HTMLElement} element
     * @returns {SiteHeader | undefined}
     */
    static getInstance(element) {
        return SiteHeader.#instances.get(element);
    }

    /** @returns {boolean} */
    get isOpen() {
        return this.#root.classList.contains(SiteHeader.CLASSES.menuOpen);
    }

    /** @returns {boolean} */
    get isDesktop() {
        return this.#desktopMedia.matches;
    }

    /**
     * Opens the mobile navigation drawer.
     */
    open() {
        this.#setMenuState(true);
    }

    /**
     * Closes the mobile navigation drawer.
     *
     * @param {{ restoreFocus?: boolean }} [config]
     */
    close({ restoreFocus = false } = {}) {
        this.#setMenuState(false, { restoreFocus });
    }

    /**
     * Toggles the mobile navigation drawer.
     */
    toggle() {
        this.#setMenuState(!this.isOpen);
    }

    /**
     * Collapses expanded submenus within a given scope.
     *
     * @param {HTMLButtonElement | null} [exceptToggle=null]
     * @param {ParentNode} [scope=this.#root]
     */
    closeAllSubmenus(exceptToggle = null, scope = this.#root) {
        const toggles =
            scope === this.#root
                ? this.#submenuToggles
                : scope.querySelectorAll(SiteHeader.SELECTORS.submenuToggle);

        for (const toggle of toggles) {
            if (toggle !== exceptToggle && toggle.getAttribute("aria-expanded") === "true") {
                toggle.setAttribute("aria-expanded", "false");
            }
        }
    }

    /**
     * Resets calculated horizontal alignment and flyout direction classes.
     */
    resetSubmenuPositions() {
        for (const submenu of this.#submenus) {
            submenu.classList.remove(
                SiteHeader.CLASSES.flyoutRight,
                SiteHeader.CLASSES.alignEnd
            );
            submenu.parentElement?.classList.remove(SiteHeader.CLASSES.flyoutRight);
        }
    }

    /**
     * Tears down all event listeners and resets DOM state.
     */
    destroy() {
        this.close();
        this.resetSubmenuPositions();
        this.#abortController.abort();
        SiteHeader.#instances.delete(this.#root);
    }

    #bindEvents() {
        const { signal } = this.#abortController;

        // Event delegation inside the header root
        this.#root.addEventListener("click", this.#handleHeaderClick, { signal });
        this.#root.addEventListener("pointerenter", this.#handlePointerEnter, {
            capture: true,
            signal,
        });
        this.#root.addEventListener("focusin", this.#handleFocusIn, { signal });

        if (this.#options.closeOnOutsideClick) {
            document.addEventListener("click", this.#handleOutsideClick, { signal });
        }

        if (this.#options.closeOnEscape) {
            document.addEventListener("keydown", this.#handleKeydown, { signal });
        }

        this.#desktopMedia.addEventListener("change", this.#handleBreakpointChange, {
            signal,
        });

        if (this.#root.classList.contains(SiteHeader.CLASSES.sticky)) {
            window.addEventListener("scroll", this.#handleScroll, {
                passive: true,
                signal,
            });
        }
    }

    #syncInitialState() {
        if (this.#root.classList.contains(SiteHeader.CLASSES.sticky)) {
            this.#updateScrolledState();
        }
    }

    /**
     * @param {boolean} open
     * @param {{ restoreFocus?: boolean }} [config]
     */
    #setMenuState(open, { restoreFocus = false } = {}) {
        if (this.isOpen === open) return;

        this.#root.classList.toggle(SiteHeader.CLASSES.menuOpen, open);

        if (this.#menuToggle) {
            this.#menuToggle.setAttribute("aria-expanded", String(open));
            if (!open && restoreFocus) {
                this.#menuToggle.focus();
            }
        }

        if (!open) {
            this.closeAllSubmenus();
            this.resetSubmenuPositions();
        }

        this.#root.dispatchEvent(
            new CustomEvent("site-header:toggle", {
                bubbles: true,
                detail: { isOpen: open },
            })
        );
    }

    /**
     * Estimates a submenu's width reliably even while hidden/translating.
     *
     * @param {HTMLElement} submenu
     * @returns {number}
     */
    #getSubmenuWidth(submenu) {
        const rectWidth = submenu.getBoundingClientRect().width;
        return rectWidth > 0
            ? rectWidth
            : submenu.offsetWidth || this.#options.defaultSubmenuWidth;
    }

    /**
     * Aligns a top-level dropdown to the parent's right edge if opening left-aligned would clip right viewport.
     *
     * @param {HTMLElement} submenu
     */
    #syncTopLevelAlignment(submenu) {
        const parentItem = submenu.closest(SiteHeader.SELECTORS.navHasChildren);
        if (!this.isDesktop || !parentItem) {
            submenu.classList.remove(SiteHeader.CLASSES.alignEnd);
            return;
        }

        const parentRect = parentItem.getBoundingClientRect();
        const submenuWidth = this.#getSubmenuWidth(submenu);
        const pad = this.#options.viewportPadding;
        const shouldAlignEnd = parentRect.left + submenuWidth > window.innerWidth - pad;

        submenu.classList.toggle(SiteHeader.CLASSES.alignEnd, shouldAlignEnd);
    }

    /**
     * Adjusts a nested (level 2+) submenu flyout direction based on available viewport width.
     *
     * @param {HTMLElement} submenu
     */
    #syncNestedFlyoutDirection(submenu) {
        const parentItem = submenu.closest(SiteHeader.SELECTORS.submenuHasChildren);
        if (!this.isDesktop || !parentItem) {
            submenu.classList.remove(SiteHeader.CLASSES.flyoutRight);
            parentItem?.classList.remove(SiteHeader.CLASSES.flyoutRight);
            return;
        }

        const parentRect = parentItem.getBoundingClientRect();
        const submenuWidth = this.#getSubmenuWidth(submenu);
        const pad = this.#options.viewportPadding;
        const spaceOnLeft = parentRect.left - pad;
        const spaceOnRight = window.innerWidth - parentRect.right - pad;

        // Default CSS opens left; flip right when left space is insufficient and right space fits
        const shouldOpenRight = spaceOnLeft < submenuWidth && spaceOnRight >= submenuWidth;
        submenu.classList.toggle(SiteHeader.CLASSES.flyoutRight, shouldOpenRight);
        parentItem.classList.toggle(SiteHeader.CLASSES.flyoutRight, shouldOpenRight);
    }

    /**
     * Re-evaluates visible desktop dropdowns after bar geometry changes (e.g. sticky/floating scroll).
     */
    #recalculateVisibleSubmenus() {
        if (!this.isDesktop) return;

        for (const submenu of this.#submenus) {
            const isParentHoveredOrFocused = submenu.parentElement?.matches(
                ":hover, :focus-within"
            );
            if (!isParentHoveredOrFocused) continue;

            const isNested = Boolean(
                submenu.parentElement?.closest(SiteHeader.SELECTORS.submenu)
            );
            if (isNested) {
                this.#syncNestedFlyoutDirection(submenu);
            } else {
                this.#syncTopLevelAlignment(submenu);
            }
        }
    }

    /**
     * Updates submenu alignment/flyout direction for the hovered or focused branch.
     *
     * @param {EventTarget | null} eventTarget
     */
    #updateSubmenuPositionFromTarget(eventTarget) {
        if (!this.isDesktop || !(eventTarget instanceof Element)) return;

        const nestedParent = eventTarget.closest(SiteHeader.SELECTORS.submenuHasChildren);
        if (nestedParent) {
            const nestedSubmenu = /** @type {HTMLElement | null} */ (
                nestedParent.querySelector(`:scope > ${SiteHeader.SELECTORS.submenu}`)
            );
            if (nestedSubmenu) {
                this.#syncNestedFlyoutDirection(nestedSubmenu);
            }
        }

        const topParent = eventTarget.closest(SiteHeader.SELECTORS.navHasChildren);
        if (topParent) {
            const topSubmenu = /** @type {HTMLElement | null} */ (
                topParent.querySelector(`:scope > ${SiteHeader.SELECTORS.submenu}`)
            );
            if (topSubmenu) {
                this.#syncTopLevelAlignment(topSubmenu);
            }
        }
    }

    /**
     * Handles delegated click interactions within the header.
     *
     * @param {MouseEvent} event
     */
    #handleHeaderClick = (event) => {
        const target = /** @type {Element | null} */ (event.target);
        if (!target) return;

        // 1. Primary mobile menu toggle
        if (target.closest(SiteHeader.SELECTORS.menuToggle)) {
            this.toggle();
            return;
        }

        // 2. Multi-level submenu accordion toggle
        const submenuToggle = /** @type {HTMLButtonElement | null} */ (
            target.closest(SiteHeader.SELECTORS.submenuToggle)
        );
        if (submenuToggle) {
            const willExpand = submenuToggle.getAttribute("aria-expanded") !== "true";
            const parentList = submenuToggle.closest("ul");

            if (willExpand && this.#options.accordionSubmenus && parentList) {
                // Collapse only sibling submenus (and their nested branches) within the same list
                for (const item of parentList.children) {
                    if (!item.contains(submenuToggle)) {
                        this.closeAllSubmenus(null, item);
                    }
                }
            } else if (!willExpand) {
                // Collapse any open descendant submenus when closing a parent branch
                const parentItem = submenuToggle.closest("li");
                if (parentItem) {
                    this.closeAllSubmenus(submenuToggle, parentItem);
                }
            }

            submenuToggle.setAttribute("aria-expanded", String(willExpand));
            return;
        }

        // 3. Navigation link click on mobile viewport
        if (
            this.#options.closeOnNavClick &&
            !this.isDesktop &&
            this.isOpen &&
            target.closest(SiteHeader.SELECTORS.navLink)
        ) {
            this.close();
        }
    };

    /**
     * @param {PointerEvent} event
     */
    #handlePointerEnter = (event) => {
        this.#updateSubmenuPositionFromTarget(event.target);
    };

    /**
     * @param {FocusEvent} event
     */
    #handleFocusIn = (event) => {
        this.#updateSubmenuPositionFromTarget(event.target);
    };

    /**
     * @param {MouseEvent} event
     */
    #handleOutsideClick = (event) => {
        if (!this.isOpen) return;
        if (event.target instanceof Node && !this.#root.contains(event.target)) {
            this.close();
        }
    };

    /**
     * @param {KeyboardEvent} event
     */
    #handleKeydown = (event) => {
        if (event.key !== "Escape") return;

        if (this.isOpen) {
            this.close({ restoreFocus: true });
            return;
        }

        // Clear focus inside desktop dropdowns to dismiss :focus-within menus
        if (
            this.isDesktop &&
            document.activeElement instanceof HTMLElement &&
            this.#root.contains(document.activeElement)
        ) {
            document.activeElement.blur();
        }
    };

    /**
     * @param {MediaQueryListEvent} event
     */
    #handleBreakpointChange = (event) => {
        if (event.matches) {
            this.close();
        } else {
            this.resetSubmenuPositions();
        }
    };

    #handleScroll = () => {
        if (this.#scrollTicking) return;
        this.#scrollTicking = true;
        window.requestAnimationFrame(this.#updateScrolledState);
    };

    #updateScrolledState = () => {
        const shouldBeScrolled = window.scrollY > this.#options.scrollThreshold;

        // Avoid unnecessary DOM mutations when state has not changed
        if (shouldBeScrolled !== this.#isScrolled) {
            this.#isScrolled = shouldBeScrolled;
            this.#root.classList.toggle(
                SiteHeader.CLASSES.scrolled,
                shouldBeScrolled
            );
            this.#recalculateVisibleSubmenus();
        }

        this.#scrollTicking = false;
    };
}

// Expose globally for non-module scripts
window.SiteHeader = SiteHeader;

// Auto-initialize on DOM ready
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => SiteHeader.initAll(), {
        once: true,
    });
} else {
    SiteHeader.initAll();
}