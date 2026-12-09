
(() => {
    const header = document.querySelector(".site-header");

    if (!header) {
        return;
    }

    const handleScroll = () => {
        header.classList.toggle(
            "site-header--scrolled",
            window.scrollY > 50
        );
    };

    window.addEventListener("scroll", handleScroll, {
        passive: true
    });

    handleScroll();
})();
