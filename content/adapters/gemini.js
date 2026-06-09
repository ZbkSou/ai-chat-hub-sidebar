const geminiAdapter = {
  name: 'Gemini',
  platform: 'gemini',
  icon: '🔵',
  favicon: 'https://gemini.google.com/favicon.ico',

  matchPattern: /^https?:\/\/gemini\.google\.com/,

  isValidPage() {
    return this.matchPattern.test(window.location.href) &&
           window.location.href.includes('/app/');
  },

  getTitle() {
    // 1. 对话标题
    const titleElement = document.querySelector('.conversation-title, [class*="chat-title"]');
    if (titleElement) {
      return titleElement.textContent.trim();
    }

    // 2. document.title
    if (document.title && document.title !== 'Gemini') {
      return document.title.replace(' - Gemini', '').replace('Gemini - ', '').trim();
    }

    // 3. 第一条用户消息
    const userMessages = document.querySelectorAll('.user-message, [class*="user-query"]');
    if (userMessages.length > 0) {
      const text = userMessages[0].textContent.trim();
      return text.length > 50 ? text.substring(0, 50) + '...' : text;
    }

    return null;
  },

  getUrl() {
    return window.location.href;
  }
};

export default geminiAdapter;
