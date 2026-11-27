(function () {
  'use strict';

  const dialog = document.getElementById('searchDialog');
  const trigger = document.getElementById('searchTrigger');
  const closeBtn = document.getElementById('searchClose');
  const input = document.getElementById('searchInput');
  const statusEl = document.getElementById('searchStatus');
  const resultsEl = document.getElementById('searchResults');

  if (!dialog || !input || !resultsEl || !statusEl) return;

  let searchData = null;
  let isLoading = false;
  let debounceTimer = null;

  function openSearch() {
    if (dialog.open) return;
    input.value = '';
    statusEl.textContent = '输入关键词开始搜索';
    resultsEl.innerHTML = '';
    dialog.showModal();
    input.focus();
    if (!searchData && !isLoading) {
      loadSearchData();
    }
  }

  function closeSearch() {
    if (dialog.open) {
      dialog.close();
    }
  }

  function loadSearchData() {
    isLoading = true;
    const searchUrl = dialog.dataset.searchUrl || '/search.json';

    fetch(searchUrl)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        searchData = Array.isArray(data) ? data : [];
        isLoading = false;
        if (input.value.trim() !== '') {
          doSearch(input.value);
        }
      })
      .catch(function (err) {
        console.error('Failed to load search data:', err);
        isLoading = false;
        statusEl.textContent = '搜索索引加载失败，请稍后重试';
      });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function highlight(text, keyword) {
    if (!keyword) return escapeHtml(text);
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp('(' + escaped + ')', 'gi');
    return escapeHtml(text).replace(regex, '<mark class="search-highlight">$1</mark>');
  }

  function stripHtml(html) {
    const cleaned = String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/if\s*\(\s*typeof\s+lightGallery\s*!==\s*['"]undefined['"]\s*\)\s*\{[\s\S]*$/g, ' ');
    const tmp = document.createElement('div');
    tmp.innerHTML = cleaned;
    return (tmp.textContent || tmp.innerText || '').replace(/\s+/g, ' ').trim();
  }

  function doSearch(keyword) {
    const trimmed = keyword ? keyword.trim() : '';
    if (!trimmed) {
      statusEl.textContent = '输入关键词开始搜索';
      resultsEl.innerHTML = '';
      return;
    }

    if (!searchData) {
      statusEl.textContent = '正在加载搜索索引...';
      resultsEl.innerHTML = '';
      return;
    }

    const kw = trimmed.toLowerCase();
    const matched = [];

    searchData.forEach(function (item) {
      const title = item.title || '';
      const content = stripHtml(item.content || '');
      const titleLower = title.toLowerCase();
      const contentLower = content.toLowerCase();

      let score = 0;
      if (titleLower.includes(kw)) score += 10;
      if (contentLower.includes(kw)) score += 1;

      if (score > 0) {
        let snippet = '';
        const idx = contentLower.indexOf(kw);
        if (idx >= 0) {
          const start = Math.max(0, idx - 36);
          const end = Math.min(content.length, idx + kw.length + 76);
          snippet = (start > 0 ? '...' : '') + content.substring(start, end) + (end < content.length ? '...' : '');
        } else {
          snippet = content.substring(0, 110) + (content.length > 110 ? '...' : '');
        }

        matched.push({
          title: title,
          url: item.url,
          snippet: snippet,
          score: score
        });
      }
    });

    matched.sort(function (a, b) {
      return b.score - a.score;
    });

    if (matched.length === 0) {
      statusEl.textContent = '未找到相关文章';
      resultsEl.innerHTML = '';
      return;
    }

    statusEl.textContent = '找到 ' + matched.length + ' 篇相关文章';
    let html = '<ul class="search-result-list" role="list">';
    matched.forEach(function (item) {
      html +=
        '<li class="search-result-item">' +
        '<a href="' + escapeHtml(item.url) + '">' +
        '<div class="search-result-title">' + highlight(item.title, trimmed) + '</div>' +
        '<div class="search-result-snippet">' + highlight(item.snippet, trimmed) + '</div>' +
        '</a></li>';
    });
    html += '</ul>';
    resultsEl.innerHTML = html;
  }

  if (trigger) {
    trigger.addEventListener('click', openSearch);
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', closeSearch);
  }

  input.addEventListener('input', function () {
    const val = this.value;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () {
      doSearch(val);
    }, 180);
  });

  dialog.addEventListener('close', function () {
    dialog.returnValue = '';
  });

  // Fallback for browsers without native dialog closedby="any"
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = function (event) {
      const r = dialog.getBoundingClientRect();
      return (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      );
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', function (event) {
      pressedOutside = isOutside(event);
    });
    dialog.addEventListener('pointerup', function (event) {
      if (pressedOutside && isOutside(event)) {
        closeSearch();
      }
      pressedOutside = false;
    });
  }

  document.addEventListener('keydown', function (event) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (dialog.open) {
        closeSearch();
      } else {
        openSearch();
      }
    }
  });

  window.openSearch = openSearch;
})();
