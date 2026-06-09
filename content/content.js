// Content Script - 注入到AI平台页面
(function() {
  'use strict';

  let currentAdapter = null;
  let bookmarkBtn = null;
  let toast = null;

  // 平台适配器
  const adapters = {
    'chatgpt.com': {
      name: 'ChatGPT',
      platform: 'chatgpt',
      icon: '🟢',
      favicon: 'https://chatgpt.com/favicon.ico',
      isValidPage: () => window.location.href.includes('/c/'),
      getTitle: () => {
        const activeItem = document.querySelector('nav a[class*="active"], nav [data-testid="conversation-turn"] a.active');
        if (activeItem) return activeItem.textContent.trim();
        const headerTitle = document.querySelector('h1');
        if (headerTitle && headerTitle.textContent.trim()) return headerTitle.textContent.trim();
        if (document.title && document.title !== 'ChatGPT') {
          return document.title.replace(' | ChatGPT', '').replace('ChatGPT - ', '').trim();
        }
        const firstMsg = document.querySelector('[data-message-author-role="user"]');
        if (firstMsg) {
          const text = firstMsg.textContent.trim();
          return text.length > 50 ? text.substring(0, 50) + '...' : text;
        }
        return null;
      }
    },
    'gemini.google.com': {
      name: 'Gemini',
      platform: 'gemini',
      icon: '🔵',
      favicon: 'https://gemini.google.com/favicon.ico',
      isValidPage: () => window.location.href.includes('/app/'),
      getTitle: () => {
        const titleEl = document.querySelector('.conversation-title, [class*="chat-title"]');
        if (titleEl) return titleEl.textContent.trim();
        if (document.title && document.title !== 'Gemini') {
          return document.title.replace(' - Gemini', '').replace('Gemini - ', '').trim();
        }
        const userMsgs = document.querySelectorAll('.user-message, [class*="user-query"]');
        if (userMsgs.length > 0) {
          const text = userMsgs[0].textContent.trim();
          return text.length > 50 ? text.substring(0, 50) + '...' : text;
        }
        return null;
      }
    },
    'chat.deepseek.com': {
      name: 'DeepSeek',
      platform: 'deepseek',
      icon: '🟣',
      favicon: 'https://chat.deepseek.com/favicon.ico',
      isValidPage: () => window.location.href.includes('/a/chat/'),
      getTitle: () => {
        const activeItem = document.querySelector('.chat-item.active, [class*="active"][class*="chat"]');
        if (activeItem) return activeItem.textContent.trim();
        if (document.title && document.title !== 'DeepSeek' && document.title !== 'DeepSeek Chat') {
          return document.title.replace(' - DeepSeek', '').replace('DeepSeek - ', '').trim();
        }
        const userMsg = document.querySelector('[class*="user-message"], .message-user');
        if (userMsg) {
          const text = userMsg.textContent.trim();
          return text.length > 50 ? text.substring(0, 50) + '...' : text;
        }
        return null;
      }
    },
    'www.doubao.com': {
      name: '豆包',
      platform: 'doubao',
      icon: '🟠',
      favicon: 'https://www.doubao.com/favicon.ico',
      isValidPage: () => window.location.href.includes('/chat/'),
      getTitle: () => {
        const titleEl = document.querySelector('[class*="chat-title"], [class*="conversation-title"]');
        if (titleEl) return titleEl.textContent.trim();
        if (document.title && document.title !== '豆包') {
          return document.title.replace(' - 豆包', '').replace('豆包 - ', '').trim();
        }
        const userMsg = document.querySelector('[class*="user-message"], [class*="human-message"]');
        if (userMsg) {
          const text = userMsg.textContent.trim();
          return text.length > 50 ? text.substring(0, 50) + '...' : text;
        }
        return null;
      }
    }
  };

  // 获取当前平台的适配器
  function getAdapter() {
    const hostname = window.location.hostname;
    return adapters[hostname] || null;
  }

  // 创建收藏按钮
  function createBookmarkButton() {
    if (bookmarkBtn) return;

    bookmarkBtn = document.createElement('button');
    bookmarkBtn.id = 'ai-chat-hub-bookmark-btn';
    bookmarkBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>`;
    bookmarkBtn.title = '收藏到 AI Chat Hub';

    bookmarkBtn.addEventListener('click', handleBookmark);
    document.body.appendChild(bookmarkBtn);

    // 创建toast提示
    toast = document.createElement('div');
    toast.id = 'ai-chat-hub-toast';
    document.body.appendChild(toast);
  }

  // 显示提示
  function showToast(message, isError = false) {
    if (!toast) return;
    toast.textContent = message;
    toast.style.background = isError ? '#ef4444' : '#10b981';
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2000);
  }

  // 处理收藏
  async function handleBookmark() {
    const adapter = getAdapter();
    if (!adapter || !adapter.isValidPage()) {
      showToast('当前页面不支持收藏', true);
      return;
    }

    const title = adapter.getTitle() || '未命名 AI 对话 - ' + new Date().toLocaleString('zh-CN');
    const url = window.location.href;

    const bookmarkData = {
      id: 'b_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      folderId: null, // 未分类
      title: title,
      url: url,
      platform: adapter.platform,
      platformName: adapter.name,
      icon: adapter.icon,
      favicon: adapter.favicon,
      createdAt: Date.now()
    };

    try {
      await chrome.runtime.sendMessage({
        type: 'BOOKMARK_ADDED',
        data: bookmarkData
      });
      showToast('已收藏到 AI Chat Hub');
    } catch (err) {
      showToast('收藏失败，请重试', true);
    }
  }

  // 更新按钮可见性
  function updateButtonVisibility() {
    const adapter = getAdapter();
    if (!adapter) {
      if (bookmarkBtn) bookmarkBtn.classList.add('hidden');
      return;
    }

    if (!bookmarkBtn) createBookmarkButton();

    if (adapter.isValidPage()) {
      bookmarkBtn.classList.remove('hidden');
    } else {
      bookmarkBtn.classList.add('hidden');
    }
  }

  // 监听URL变化
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'URL_UPDATED') {
      setTimeout(updateButtonVisibility, 500);
    }
  });

  // 监听popstate事件（浏览器前进后退）
  window.addEventListener('popstate', () => {
    setTimeout(updateButtonVisibility, 500);
  });

  // 初始化
  function init() {
    updateButtonVisibility();

    // 定期检查URL变化（SPA可能不会触发标准事件）
    let lastUrl = window.location.href;
    const observer = new MutationObserver(() => {
      if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;
        setTimeout(updateButtonVisibility, 500);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  // 页面加载完成后初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
