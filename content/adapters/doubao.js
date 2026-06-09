const doubaoAdapter = {
  name: '豆包',
  platform: 'doubao',
  icon: '🟠',
  favicon: 'https://www.doubao.com/favicon.ico',

  matchPattern: /^https?:\/\/www\.doubao\.com/,

  isValidPage() {
    return this.matchPattern.test(window.location.href) &&
           window.location.href.includes('/chat/');
  },

  getTitle() {
    // 1. 对话标题
    const titleElement = document.querySelector('[class*="chat-title"], [class*="conversation-title"]');
    if (titleElement) {
      return titleElement.textContent.trim();
    }

    // 2. document.title
    if (document.title && document.title !== '豆包' && document.title !== '豆包 - 字节跳动旗下 AI 智能助手') {
      return document.title.replace(' - 豆包', '').replace('豆包 - ', '').trim();
    }

    // 3. 第一条用户消息
    const userMessage = document.querySelector('[class*="user-message"], [class*="human-message"]');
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

export default doubaoAdapter;
