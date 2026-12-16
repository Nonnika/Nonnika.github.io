(function () {
  'use strict';

  /* ── 0. Page Loader (shown during client-side navigation) ── */
  const pageRoot = document.documentElement;
  if (pageRoot.classList.contains('is-navigating')) {
    const startLoaderHide = function () {
      window.setTimeout(function () {
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            pageRoot.classList.remove('is-navigating');
            try {
              sessionStorage.removeItem('kian-page-transition');
            } catch (e) {
              // ignore
            }
          });
        });
      }, 140);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startLoaderHide);
    } else {
      startLoaderHide();
    }
  }

  /* ── 1. Split-Rail / Mobile Popover Navigation Sync ── */
  const rail = document.getElementById('siteRail');
  if (rail) {
    const menuBtn = rail.querySelector('.menu-button');
    const menu = document.getElementById('site-menu');
    const supportsPopover = Object.hasOwn(HTMLElement.prototype, 'popover');
    const desktopQuery = window.matchMedia('(min-width: 900px)');

    function isMenuOpen() {
      if (!menu) return false;
      if (supportsPopover) {
        try {
          return menu.matches(':popover-open');
        } catch (e) {
          return menu.classList.contains(':popover-open');
        }
      }
      return menu.classList.contains(':popover-open');
    }

    function syncNavMode() {
      if (!menu || !menuBtn) return;
      const isDesktop = desktopQuery.matches;
      const wasOpen = isMenuOpen();

      if (isDesktop) {
        rail.classList.add('is-desktop');
        menu.removeAttribute('popover');
        menu.classList.remove(':popover-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      } else {
        rail.classList.remove('is-desktop');
        if (supportsPopover) {
          menu.setAttribute('popover', 'auto');
          if (wasOpen && typeof menu.showPopover === 'function') {
            try {
              menu.showPopover();
            } catch (e) {
              // ignore if detached
            }
          }
        } else if (wasOpen) {
          menu.classList.add(':popover-open');
        }
      }
    }

    if (menu && menuBtn) {
      if (supportsPopover) {
        menu.addEventListener('toggle', function (event) {
          menuBtn.setAttribute('aria-expanded', event.newState === 'open' ? 'true' : 'false');
        });
      } else {
        menu.removeAttribute('popover');
        menuBtn.addEventListener('click', function () {
          const open = menu.classList.toggle(':popover-open');
          menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        document.addEventListener('keydown', function (event) {
          if (event.key === 'Escape' && menu.classList.contains(':popover-open')) {
            menu.classList.remove(':popover-open');
            menuBtn.setAttribute('aria-expanded', 'false');
            menuBtn.focus();
          }
        });
        document.addEventListener('click', function (event) {
          if (
            menu.classList.contains(':popover-open') &&
            !menu.contains(event.target) &&
            !menuBtn.contains(event.target)
          ) {
            menu.classList.remove(':popover-open');
            menuBtn.setAttribute('aria-expanded', 'false');
          }
        });
      }

      syncNavMode();
      if (typeof desktopQuery.addEventListener === 'function') {
        desktopQuery.addEventListener('change', syncNavMode);
      } else if (typeof desktopQuery.addListener === 'function') {
        desktopQuery.addListener(syncNavMode);
      }
    }
  }

  /* ── 2. Reading Progress Hairline Fallback (Post pages) ── */
  const progressBar = document.querySelector('.reading-progress');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (progressBar && !reducedMotion && !CSS.supports('animation-timeline', 'scroll()')) {
    let progressTick = false;
    function updateProgress() {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      progressBar.style.transform = 'scaleX(' + ratio + ')';
      progressTick = false;
    }
    window.addEventListener(
      'scroll',
      function () {
        if (!progressTick) {
          progressTick = true;
          requestAnimationFrame(updateProgress);
        }
      },
      { passive: true }
    );
    updateProgress();
  }

  /* ── 3. Accessible Code Blocks & Copy Button ── */
  const codeContainers = document.querySelectorAll('.post-md figure.highlight, .post-md > pre');
  codeContainers.forEach(function (container) {
    container.setAttribute('tabindex', '0');
    container.setAttribute('role', 'region');
    container.setAttribute('aria-label', '代码块');

    if (container.querySelector('.code-copy-btn')) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy-btn';
    btn.textContent = '复制';
    btn.setAttribute('aria-label', '复制代码');

    btn.addEventListener('click', function () {
      let text = '';
      const highlightCode = container.querySelector('.code pre');
      if (highlightCode) {
        text = highlightCode.innerText;
      } else {
        const lineNodes = container.querySelectorAll('.hljs-ln-code');
        if (lineNodes.length > 0) {
          text = Array.from(lineNodes)
            .map(function (cell) {
              return cell.textContent;
            })
            .join('\n');
        } else {
          const codeEl = container.querySelector('code');
          text = codeEl ? codeEl.innerText : container.innerText;
        }
      }

      const cleanText = text.replace(/\n+$/, '');
      function markCopied() {
        btn.textContent = '已复制';
        setTimeout(function () {
          btn.textContent = '复制';
        }, 1600);
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(cleanText).then(markCopied).catch(function () {});
      } else {
        const ta = document.createElement('textarea');
        ta.value = cleanText;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          markCopied();
        } catch (e) {
          // ignore
        }
        document.body.removeChild(ta);
      }
    });

    container.appendChild(btn);
  });

  /* ── 4. Internal Link Page Transition ── */
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReducedMotion) {
    let isLeaving = false;

    document.addEventListener('click', function (event) {
      if (
        isLeaving ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const link = event.target.closest ? event.target.closest('a[href]') : null;
      if (!link) return;
      if (link.target && link.target !== '_self') return;
      if (link.hasAttribute('download')) return;
      if (link.getAttribute('rel') === 'external') return;

      const rawHref = link.getAttribute('href');
      if (!rawHref || rawHref.charAt(0) === '#') return;

      let url;
      try {
        url = new URL(link.href, window.location.href);
      } catch (e) {
        return;
      }

      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      event.preventDefault();
      isLeaving = true;
      document.documentElement.classList.add('is-page-leaving');
      try {
        sessionStorage.setItem('kian-page-transition', '1');
      } catch (e) {
        // ignore
      }
      window.setTimeout(function () {
        window.location.href = url.href;
      }, 150);
    });

    window.addEventListener('pageshow', function (event) {
      if (event.persisted) {
        isLeaving = false;
        document.documentElement.classList.remove('is-page-leaving', 'is-navigating');
        try {
          sessionStorage.removeItem('kian-page-transition');
        } catch (e) {
          // ignore
        }
      }
    });
  }
})();
