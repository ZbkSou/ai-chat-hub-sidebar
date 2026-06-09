const chatgptAdapter = {
  name: 'ChatGPT',
  platform: 'chatgpt',
  icon: '🟢',
  favicon: 'https://chatgpt.com/favicon.ico',

  matchPattern: /^https?:\/\/chatgpt\.com/,

  isValidPage() {
    return this.matchPattern.test(window.location.href) &&
           window.location.href.includes('/c/');
  },

  getTitle() {
    // 尝试多种方式获取标题
    // 1. 侧边栏中激活的对话
    const activeItem = document.querySelector('nav [data-testid="conversation-turn"] a.active, nav a[class*="active"]');
    if (activeItem) {
      return activeItem.textContent.trim();
    }

    // 2. 页面顶部标题
    const headerTitle = document.querySelector('h1, [class*="conversation-title"]');
    if (headerTitle && headerTitle.textContent.trim()) {
      return headerTitle.textContent.trim();
    }

    // 3. document.title
    if (document.title && document.title !== 'ChatGPT') {
      return document.title.replace(' | ChatGPT', '').replace('ChatGPT - ', '').trim();
    }

    // 4. 第一条用户消息作为标题
    const firstUserMessage = document.querySelector('[data-message-author-role="user"]');
    if (firstUserMessage) {
      const text = firstUserMessage.textContent.trim();
      return text.length > 50 ? text.substring(0, 50) + '...' : text;
    }

    return null;
  },

  getUrl() {
    return window.location.href;
  }
};

export default chatgptAdapter;
