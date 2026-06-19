import storage from './storage.js';
import { DragManager } from './drag.js';

class App {
  constructor() {
    this.folders = [];
    this.bookmarks = [];
    this.collapsedFolders = new Set();
    this.contextMenuTarget = null;
    this.contextMenuType = null;
    this.moveTargetId = null;

    this.init();
  }

  async init() {
    try {
      await storage.init();
      this.dragManager = new DragManager(this);
      this.dragManager.init();
      this.bindEvents();

      // 先加载已有数据，再处理pending队列（去重需要已有数据）
      await this.loadData();
      await this.processPendingBookmarks();

      // 处理完pending后重新加载（可能有新增）
      await this.loadData();
      this.render();
    } catch (err) {
      console.error('[AIChatHub] init error:', err);
      const content = document.getElementById('content');
      content.innerHTML = `<div class="empty-state"><div class="empty-state-text">加载出错：${err.message}</div></div>`;
    }

    // 监听来自background的消息
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.lastBookmark) {
        this.handleNewBookmark(changes.lastBookmark.newValue);
      }
    });
  }

  async processPendingBookmarks() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['pendingBookmarks'], async (result) => {
        try {
          const queue = result.pendingBookmarks || [];
          if (queue.length > 0) {
            for (const bookmark of queue) {
              const exists = this.bookmarks.some(b => b.url === bookmark.url);
              if (!exists) {
                await storage.addBookmark(bookmark);
              }
            }
            chrome.storage.local.remove('pendingBookmarks');
          }
        } catch (err) {
          console.error('[AIChatHub] processPendingBookmarks error:', err);
        }
        resolve();
      });
    });
  }

  bindEvents() {
    // 新建文件夹
    document.getElementById('addFolderBtn').addEventListener('click', () => this.addFolder());

    // 设置面板
    document.getElementById('settingsBtn').addEventListener('click', () => this.toggleSettings());
    document.getElementById('closeSettingsBtn').addEventListener('click', () => this.toggleSettings());

    // 导出/导入
    document.getElementById('exportBtn').addEventListener('click', () => this.exportData());
    document.getElementById('importBtn').addEventListener('click', () => document.getElementById('importFile').click());
    document.getElementById('importFile').addEventListener('change', (e) => this.importData(e));

    // 右键菜单
    document.addEventListener('click', () => this.hideContextMenu());
    document.querySelectorAll('.context-menu-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        this.handleContextAction(item.dataset.action);
      });
    });

    // 移动模态框
    document.getElementById('closeMoveModal').addEventListener('click', () => this.hideMoveModal());
    document.getElementById('moveModal').addEventListener('click', (e) => {
      if (e.target === document.getElementById('moveModal')) {
        this.hideMoveModal();
      }
    });
  }

  async loadData() {
    try {
      this.folders = await storage.getAllFolders();
      this.bookmarks = await storage.getAllBookmarks();
    } catch (err) {
      console.error('[AIChatHub] loadData error:', err);
      this.folders = [];
      this.bookmarks = [];
    }
  }

  render() {
    const content = document.getElementById('content');
    content.innerHTML = '';

    if (this.folders.length === 0 && this.bookmarks.length === 0) {
      content.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📚</div>
          <div class="empty-state-text">还没有收藏<br>在AI对话页面点击收藏按钮开始</div>
        </div>
      `;
      return;
    }

    // 渲染文件夹
    this.folders.forEach(folder => {
      const folderBookmarks = this.bookmarks.filter(b => b.folderId === folder.id);
      const isCollapsed = this.collapsedFolders.has(folder.id);
      const folderEl = this.createFolderElement(folder, folderBookmarks, isCollapsed);
      content.appendChild(folderEl);
    });

    // 渲染未分类收藏
    const uncategorized = this.bookmarks.filter(b => !b.folderId);
    if (uncategorized.length > 0) {
      const uncategorizedEl = this.createFolderElement(
        { id: null, name: '未分类' },
        uncategorized,
        this.collapsedFolders.has('__uncategorized__')
      );
      content.appendChild(uncategorizedEl);
    }
  }

  createFolderElement(folder, bookmarks, isCollapsed) {
    const div = document.createElement('div');
    div.className = `folder-item ${isCollapsed ? 'collapsed' : ''}`;
    div.dataset.id = folder.id || '__uncategorized__';
    div.dataset.folderId = folder.id;

    const header = document.createElement('div');
    header.className = 'folder-header';
    header.draggable = folder.id !== null;
    header.dataset.folderId = folder.id;

    header.innerHTML = `
      <span class="folder-icon">▼</span>
      <span class="folder-name">${this.escapeHtml(folder.name)}</span>
      <span class="folder-count">${bookmarks.length}</span>
      ${folder.id ? `
      <div class="folder-actions">
        <button class="btn-icon" data-action="rename" title="重命名">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
          </svg>
        </button>
        <button class="btn-icon" data-action="delete" title="删除">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
      ` : ''}
    `;

    // 文件夹头部点击事件
    header.querySelector('.folder-icon').addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleFolder(folder.id || '__uncategorized__');
    });

    header.querySelector('.folder-name').addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleFolder(folder.id || '__uncategorized__');
    });

    // 文件夹操作按钮
    header.querySelectorAll('.btn-icon').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (btn.dataset.action === 'rename') {
          this.renameFolder(folder.id);
        } else if (btn.dataset.action === 'delete') {
          this.deleteFolder(folder.id);
        }
      });
    });

    div.appendChild(header);

    // 收藏列表
    if (!isCollapsed) {
      const list = document.createElement('div');
      list.className = 'bookmarks-list';

      bookmarks.forEach(bookmark => {
        const bookmarkEl = this.createBookmarkElement(bookmark);
        list.appendChild(bookmarkEl);
      });

      div.appendChild(list);
    }

    return div;
  }

  createBookmarkElement(bookmark) {
    const div = document.createElement('div');
    div.className = 'bookmark-item';
    div.dataset.id = bookmark.id;
    div.draggable = true;

    const timeStr = this.formatTime(bookmark.createdAt);
    const faviconUrl = this.getFaviconUrl(bookmark.url);

    div.innerHTML = `
      <span class="bookmark-platform">
        <img src="${faviconUrl}" width="16" height="16" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22><text y=%2214%22 font-size=%2214%22>💬</text></svg>'" alt="">
      </span>
      <span class="bookmark-title">${this.escapeHtml(bookmark.title)}</span>
      <span class="bookmark-time">${timeStr}</span>
      <div class="bookmark-actions">
        <button class="btn-icon" data-action="edit" title="编辑">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
          </svg>
        </button>
        <button class="btn-icon" data-action="delete" title="删除">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
    `;

    // 点击打开链接
    div.addEventListener('click', () => {
      chrome.tabs.create({ url: bookmark.url });
    });

    // 右键菜单
    div.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.showContextMenu(e, 'bookmark', bookmark.id);
    });

    // 操作按钮
    div.querySelectorAll('.btn-icon').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (btn.dataset.action === 'edit') {
          this.editBookmark(bookmark.id);
        } else if (btn.dataset.action === 'delete') {
          this.deleteBookmark(bookmark.id);
        }
      });
    });

    return div;
  }

  // 文件夹操作
  async addFolder() {
    const name = prompt('请输入文件夹名称：');
    if (!name || !name.trim()) return;

    await storage.addFolder(name.trim());
    await this.loadData();
    this.render();
    this.showToast('文件夹已创建');
  }

  async renameFolder(folderId) {
    const folder = this.folders.find(f => f.id === folderId);
    if (!folder) return;

    const name = prompt('请输入新名称：', folder.name);
    if (!name || !name.trim() || name.trim() === folder.name) return;

    await storage.updateFolder(folderId, { name: name.trim() });
    await this.loadData();
    this.render();
    this.showToast('文件夹已重命名');
  }

  async deleteFolder(folderId) {
    if (!confirm('确定删除此文件夹？其中的收藏将移至"未分类"。')) return;

    await storage.deleteFolder(folderId);
    await this.loadData();
    this.render();
    this.showToast('文件夹已删除');
  }

  toggleFolder(folderId) {
    if (this.collapsedFolders.has(folderId)) {
      this.collapsedFolders.delete(folderId);
    } else {
      this.collapsedFolders.add(folderId);
    }
    this.render();
  }

  // 收藏操作
  async editBookmark(bookmarkId) {
    const bookmark = this.bookmarks.find(b => b.id === bookmarkId);
    if (!bookmark) return;

    const title = prompt('请输入新标题：', bookmark.title);
    if (!title || !title.trim() || title.trim() === bookmark.title) return;

    await storage.updateBookmark(bookmarkId, { title: title.trim() });
    await this.loadData();
    this.render();
    this.showToast('标题已更新');
  }

  async deleteBookmark(bookmarkId) {
    if (!confirm('确定删除此收藏？')) return;

    await storage.deleteBookmark(bookmarkId);
    await this.loadData();
    this.render();
    this.showToast('收藏已删除');
  }

  async moveBookmarkToFolder(bookmarkId, folderId) {
    const bookmark = this.bookmarks.find(b => b.id === bookmarkId);
    if (!bookmark || bookmark.folderId === folderId) return;

    await storage.updateBookmark(bookmarkId, { folderId: folderId || null });
    await this.loadData();
    this.render();
    this.showToast('已移动到文件夹');
  }

  async swapFolderOrder(folderId1, folderId2) {
    // 简单实现：交换createdAt
    const folder1 = this.folders.find(f => f.id === folderId1);
    const folder2 = this.folders.find(f => f.id === folderId2);
    if (!folder1 || !folder2) return;

    const tempTime = folder1.createdAt;
    await storage.updateFolder(folderId1, { createdAt: folder2.createdAt });
    await storage.updateFolder(folderId2, { createdAt: tempTime });
    await this.loadData();
    this.render();
  }

  // 右键菜单
  showContextMenu(e, type, id) {
    this.contextMenuType = type;
    this.contextMenuTarget = id;

    const menu = document.getElementById('contextMenu');
    menu.classList.remove('hidden');
    menu.style.left = e.clientX + 'px';
    menu.style.top = e.clientY + 'px';

    // 确保菜单在视口内
    const rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth) {
      menu.style.left = (e.clientX - rect.width) + 'px';
    }
    if (rect.bottom > window.innerHeight) {
      menu.style.top = (e.clientY - rect.height) + 'px';
    }
  }

  hideContextMenu() {
    document.getElementById('contextMenu').classList.add('hidden');
  }

  handleContextAction(action) {
    this.hideContextMenu();

    if (action === 'edit') {
      if (this.contextMenuType === 'bookmark') {
        this.editBookmark(this.contextMenuTarget);
      }
    } else if (action === 'move') {
      if (this.contextMenuType === 'bookmark') {
        this.showMoveModal(this.contextMenuTarget);
      }
    } else if (action === 'delete') {
      if (this.contextMenuType === 'bookmark') {
        this.deleteBookmark(this.contextMenuTarget);
      }
    }
  }

  // 移动模态框
  showMoveModal(bookmarkId) {
    this.moveTargetId = bookmarkId;
    const bookmark = this.bookmarks.find(b => b.id === bookmarkId);
    if (!bookmark) return;

    const modal = document.getElementById('moveModal');
    const body = document.getElementById('moveModalBody');

    body.innerHTML = '';

    // 未分类选项
    const uncategorizedItem = document.createElement('div');
    uncategorizedItem.className = `modal-folder-item ${!bookmark.folderId ? 'active' : ''}`;
    uncategorizedItem.innerHTML = '📁 未分类';
    uncategorizedItem.addEventListener('click', () => {
      this.moveBookmarkToFolder(bookmarkId, null);
      this.hideMoveModal();
    });
    body.appendChild(uncategorizedItem);

    // 文件夹列表
    this.folders.forEach(folder => {
      const item = document.createElement('div');
      item.className = `modal-folder-item ${bookmark.folderId === folder.id ? 'active' : ''}`;
      item.innerHTML = `📁 ${this.escapeHtml(folder.name)}`;
      item.addEventListener('click', () => {
        this.moveBookmarkToFolder(bookmarkId, folder.id);
        this.hideMoveModal();
      });
      body.appendChild(item);
    });

    modal.classList.remove('hidden');
  }

  hideMoveModal() {
    document.getElementById('moveModal').classList.add('hidden');
    this.moveTargetId = null;
  }

  // 设置面板
  toggleSettings() {
    document.getElementById('settingsPanel').classList.toggle('hidden');
  }

  // 导出数据
  async exportData() {
    const data = await storage.exportData();
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-chat-hub-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();

    URL.revokeObjectURL(url);
    this.showToast('备份已导出');
  }

  // 导入数据
  async importData(e) {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data = JSON.parse(text);

      if (!data.folders || !data.bookmarks) {
        throw new Error('无效的备份文件');
      }

      if (!confirm('导入将覆盖现有数据，确定继续？')) return;

      await storage.importData(data);
      await this.loadData();
      this.render();
      this.showToast('数据已恢复');
    } catch (err) {
      this.showToast('导入失败：' + err.message, true);
    }

    e.target.value = '';
  }

  // 处理新收藏
  async handleNewBookmark(bookmark) {
    if (!bookmark) return;

    // 检查是否已存在
    const exists = this.bookmarks.some(b => b.url === bookmark.url);
    if (exists) {
      this.showToast('该对话已收藏');
      return;
    }

    await storage.addBookmark(bookmark);
    await this.loadData();
    this.render();
    this.showToast('收藏成功');
  }

  // Toast提示
  showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${isError ? 'error' : ''}`;

    // 触发重排以重置动画
    toast.offsetHeight;
    toast.classList.add('show');

    setTimeout(() => {
      toast.classList.remove('show');
    }, 2000);
  }

  // 工具函数
  getFaviconUrl(url) {
    try {
      const domain = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
    } catch {
      return 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><text y="14" font-size="14">💬</text></svg>';
    }
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  formatTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;

    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
    if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
    if (diff < 604800000) return Math.floor(diff / 86400000) + '天前';

    return date.toLocaleDateString('zh-CN', {
      month: 'numeric',
      day: 'numeric'
    });
  }
}

// 启动应用
new App();
