// Background Service Worker
const SUPPORTED_DOMAINS = [
  'chatgpt.com',
  'gemini.google.com',
  'chat.deepseek.com',
  'www.doubao.com'
];

// 监听安装事件
chrome.runtime.onInstalled.addListener(() => {
  // 设置side panel行为
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

// 监听SPA路由变化
chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
  const url = new URL(details.url);
  if (SUPPORTED_DOMAINS.includes(url.hostname)) {
    // 通知content script URL已更新
    chrome.tabs.sendMessage(details.tabId, {
      type: 'URL_UPDATED',
      url: details.url
    }).catch(() => {});
  }
});

// 监听来自content script的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'BOOKMARK_ADDED') {
    // 将收藏添加到待处理队列
    chrome.storage.local.get(['pendingBookmarks'], (result) => {
      const queue = result.pendingBookmarks || [];
      queue.push(message.data);
      chrome.storage.local.set({
        pendingBookmarks: queue,
        lastBookmark: message.data,
        bookmarkTimestamp: Date.now()
      });
    });
    sendResponse({ success: true });
  }

  if (message.type === 'OPEN_SIDE_PANEL') {
    if (sender.tab) {
      chrome.sidePanel.open({ tabId: sender.tab.id });
    }
    sendResponse({ success: true });
  }

  return true; // 保持消息通道开启
});

// 点击扩展图标时打开side panel
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ tabId: tab.id });
});
