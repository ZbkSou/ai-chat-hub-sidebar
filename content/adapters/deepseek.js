const deepseekAdapter = {
  name: 'DeepSeek',
  platform: 'deepseek',
  icon: '🟣',
  favicon: 'https://chat.deepseek.com/favicon.ico',

  matchPattern: /^https?:\/\/chat\.deepseek\.com/,

  isValidPage() {
    return this.matchPattern.test(window.location.href) &&
           window.location.href.includes('/a/chat/');
  },

  getTitle() {
    // 1. 左侧栏激活项
    const activeItem = document.querySelector('.chat-item.active, [class*="active"][class*="chat"]');
    if (activeItem) {
      return activeItem.textContent.trim();
    }

    // 2. document.title
    if (document.title && document.title !== 'DeepSeek' && document.title !== 'DeepSeek Chat') {
      return document.title.replace(' - DeepSeek', '').replace('DeepSeek - ', '').trim();
    }

    // 3. 第一条用户消息
    const userMessage = document.querySelector('[class*="user-message"], .message-user');
    if (userMessage) {
      const text = userMessage.textContent.trim();
      return text.length > 50 ? text.substring(0, 50) + '...' : text;
    }

    return null;
  },

  getUrl() {
    return window.location.href;
  }
};

export default deepseekAdapter;
