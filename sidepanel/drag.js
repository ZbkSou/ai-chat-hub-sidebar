// 拖拽功能模块
export class DragManager {
  constructor(app) {
    this.app = app;
    this.draggedItem = null;
    this.draggedType = null; // 'bookmark' or 'folder'
    this.draggedId = null;
  }

  init() {
    document.addEventListener('dragstart', this.handleDragStart.bind(this));
    document.addEventListener('dragend', this.handleDragEnd.bind(this));
    document.addEventListener('dragover', this.handleDragOver.bind(this));
    document.addEventListener('dragenter', this.handleDragEnter.bind(this));
    document.addEventListener('dragleave', this.handleDragLeave.bind(this));
    document.addEventListener('drop', this.handleDrop.bind(this));
  }

  handleDragStart(e) {
    const bookmarkItem = e.target.closest('.bookmark-item');
    const folderItem = e.target.closest('.folder-item');

    if (bookmarkItem) {
      this.draggedType = 'bookmark';
      this.draggedId = bookmarkItem.dataset.id;
      this.draggedItem = bookmarkItem;
      bookmarkItem.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', this.draggedId);
    } else if (folderItem) {
      this.draggedType = 'folder';
      this.draggedId = folderItem.dataset.id;
      this.draggedItem = folderItem;
      folderItem.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', this.draggedId);
    }
  }

  handleDragEnd(e) {
    if (this.draggedItem) {
      this.draggedItem.classList.remove('dragging');
      this.draggedItem = null;
      this.draggedType = null;
      this.draggedId = null;
    }

    // 清除所有drag-over样式
    document.querySelectorAll('.drag-over').forEach(el => {
      el.classList.remove('drag-over');
    });
  }

  handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }

  handleDragEnter(e) {
    e.preventDefault();
    const dropTarget = e.target.closest('.folder-item, .folder-header');

    if (dropTarget && this.draggedType === 'bookmark') {
      dropTarget.classList.add('drag-over');
    }

    // 文件夹排序
    if (dropTarget && this.draggedType === 'folder') {
      const folderItem = dropTarget.closest('.folder-item');
      if (folderItem && folderItem.dataset.id !== this.draggedId) {
        folderItem.classList.add('drag-over');
      }
    }
  }

  handleDragLeave(e) {
    const dropTarget = e.target.closest('.folder-item, .folder-header');
    if (dropTarget) {
      dropTarget.classList.remove('drag-over');
    }
  }

  async handleDrop(e) {
    e.preventDefault();

    const dropTarget = e.target.closest('.folder-item, .folder-header');

    if (!dropTarget) return;

    dropTarget.classList.remove('drag-over');

    // 移动收藏到文件夹
    if (this.draggedType === 'bookmark') {
      const folderId = dropTarget.dataset.folderId || dropTarget.dataset.id;
      await this.app.moveBookmarkToFolder(this.draggedId, folderId);
    }

    // 文件夹排序（简单实现：交换位置）
    if (this.draggedType === 'folder') {
      const targetFolderId = dropTarget.dataset.id;
      if (targetFolderId && targetFolderId !== this.draggedId) {
        await this.app.swapFolderOrder(this.draggedId, targetFolderId);
      }
    }
  }
}
