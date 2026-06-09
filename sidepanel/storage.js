// IndexedDB 存储管理
const DB_NAME = 'AIChatHubDB';
const DB_VERSION = 1;

class StorageManager {
  constructor() {
    this.db = null;
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // 创建文件夹表
        if (!db.objectStoreNames.contains('folders')) {
          const folderStore = db.createObjectStore('folders', { keyPath: 'id' });
          folderStore.createIndex('name', 'name', { unique: false });
          folderStore.createIndex('createdAt', 'createdAt', { unique: false });
        }

        // 创建收藏表
        if (!db.objectStoreNames.contains('bookmarks')) {
          const bookmarkStore = db.createObjectStore('bookmarks', { keyPath: 'id' });
          bookmarkStore.createIndex('folderId', 'folderId', { unique: false });
          bookmarkStore.createIndex('platform', 'platform', { unique: false });
          bookmarkStore.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
    });
  }

  // 文件夹操作
  async addFolder(name) {
    const folder = {
      id: 'f_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      name: name,
      createdAt: Date.now()
    };

    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('folders', 'readwrite');
      const store = tx.objectStore('folders');
      const request = store.add(folder);
      request.onsuccess = () => resolve(folder);
      request.onerror = () => reject(request.error);
    });
  }

  async updateFolder(id, updates) {
    return new Promise(async (resolve, reject) => {
      const tx = this.db.transaction('folders', 'readwrite');
      const store = tx.objectStore('folders');
      const getRequest = store.get(id);

      getRequest.onsuccess = () => {
        const folder = getRequest.result;
        if (!folder) {
          reject(new Error('Folder not found'));
          return;
        }

        const updatedFolder = { ...folder, ...updates };
        const putRequest = store.put(updatedFolder);
        putRequest.onsuccess = () => resolve(updatedFolder);
        putRequest.onerror = () => reject(putRequest.error);
      };
      getRequest.onerror = () => reject(getRequest.error);
    });
  }

  async deleteFolder(id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['folders', 'bookmarks'], 'readwrite');
      const folderStore = tx.objectStore('folders');
      const bookmarkStore = tx.objectStore('bookmarks');

      // 删除文件夹
      folderStore.delete(id);

      // 将该文件夹下的收藏移到未分类
      const index = bookmarkStore.index('folderId');
      const request = index.openCursor(IDBKeyRange.only(id));

      request.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          const bookmark = cursor.value;
          bookmark.folderId = null;
          cursor.update(bookmark);
          cursor.continue();
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getAllFolders() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('folders', 'readonly');
      const store = tx.objectStore('folders');
      const request = store.getAll();

      request.onsuccess = () => {
        const folders = request.result.sort((a, b) => a.createdAt - b.createdAt);
        resolve(folders);
      };
      request.onerror = () => reject(request.error);
    });
  }

  // 收藏操作
  async addBookmark(bookmark) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('bookmarks', 'readwrite');
      const store = tx.objectStore('bookmarks');
      const request = store.add(bookmark);

      request.onsuccess = () => resolve(bookmark);
      request.onerror = () => reject(request.error);
    });
  }

  async updateBookmark(id, updates) {
    return new Promise(async (resolve, reject) => {
      const tx = this.db.transaction('bookmarks', 'readwrite');
      const store = tx.objectStore('bookmarks');
      const getRequest = store.get(id);

      getRequest.onsuccess = () => {
        const bookmark = getRequest.result;
        if (!bookmark) {
          reject(new Error('Bookmark not found'));
          return;
        }

        const updatedBookmark = { ...bookmark, ...updates };
        const putRequest = store.put(updatedBookmark);
        putRequest.onsuccess = () => resolve(updatedBookmark);
        putRequest.onerror = () => reject(putRequest.error);
      };
      getRequest.onerror = () => reject(getRequest.error);
    });
  }

  async deleteBookmark(id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('bookmarks', 'readwrite');
      const store = tx.objectStore('bookmarks');
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getAllBookmarks() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('bookmarks', 'readonly');
      const store = tx.objectStore('bookmarks');
      const request = store.getAll();

      request.onsuccess = () => {
        const bookmarks = request.result.sort((a, b) => b.createdAt - a.createdAt);
        resolve(bookmarks);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getBookmarksByFolder(folderId) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('bookmarks', 'readonly');
      const store = tx.objectStore('bookmarks');
      const index = store.index('folderId');
      const request = folderId === null
        ? store.getAll()
        : index.getAll(folderId);

      request.onsuccess = () => {
        let bookmarks = request.result;
        if (folderId === null) {
          bookmarks = bookmarks.filter(b => !b.folderId);
        }
        bookmarks.sort((a, b) => b.createdAt - a.createdAt);
        resolve(bookmarks);
      };
      request.onerror = () => reject(request.error);
    });
  }

  // 导出数据
  async exportData() {
    const folders = await this.getAllFolders();
    const bookmarks = await this.getAllBookmarks();
    return { folders, bookmarks, exportedAt: Date.now() };
  }

  // 导入数据
  async importData(data) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['folders', 'bookmarks'], 'readwrite');
      const folderStore = tx.objectStore('folders');
      const bookmarkStore = tx.objectStore('bookmarks');

      // 清空现有数据
      folderStore.clear();
      bookmarkStore.clear();

      // 导入文件夹
      if (data.folders) {
        data.folders.forEach(folder => folderStore.put(folder));
      }

      // 导入收藏
      if (data.bookmarks) {
        data.bookmarks.forEach(bookmark => bookmarkStore.put(bookmark));
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

// 单例导出
const storage = new StorageManager();
export default storage;
