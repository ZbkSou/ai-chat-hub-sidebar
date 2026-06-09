
---

# 产品需求文档 (PRD)：AI Chat Hub Sidebar
**版本：** V1.0 (MVP)  
**目标平台：** Chrome / Edge / 核心 Chromium 浏览器  
**核心定位：** 一款专注于跨平台 AI 网页对话（ChatGPT/Gemini/DeepSeek/豆包）的本地化收藏与管理侧边栏插件。

---

## 1. 产品概述与核心价值
解决用户在频繁切换不同 AI 平台时，历史对话分散、难以归类、查找繁琐的痛点。通过浏览器原生 Side Panel 提供统一的“AI 收藏夹”，实现一键捕获、本地归类。

---

## 2. 核心功能需求 (Functional Requirements)

### 2.1 页面数据捕获 (Content Script & Background)
* **一键收藏按钮：** * 当用户处于支持的 AI 域名下，插件在页面右侧或对话框附近注入一个轻量级的“收藏”悬浮按钮或通过 Extension Icon 。
* **自动解析上下文：** 点击收藏时，Content Script 自动抓取以下数据：
    * `URL`：当前会话的具体链接（需支持单页应用 SPA 的动态 URL）。
    * `Title`：默认抓取当前 AI 网页的对话标题（若未生成，则抓取网页 `<title>` 或第一句 Prompt 摘要）。
    * `Platform`：自动识别来源（ChatGPT、Gemini、DeepSeek、Doubao）。
    * `Favicon`：对应平台的图标。

### 2.2 侧边栏交互中心 (Side Panel UI)
利用 Chrome 原生 `chrome.sidePanel` API 实现，与主页面并排显示，不遮挡视线。

```
+------------------------------------------+
| AI Chat Hub Sidebar               [设置] |
+------------------------------------------+
| [ 新建收藏夹 + ]                          |
|                                          |
| ▼ 📂 工作相关                    [✏️]         |
|   💬 [GPT] 跨境电商文案排查        [✏️][🗑️] |
|   💬 [DeepSeek] 算法优化思路       [✏️][🗑️] |
|                                          |
| ▼ 📂 学习/日常                      [✏️]     |
|   💬 [Gemini] 英语听力练习方法     [✏️][🗑️] |
|   💬 [豆包] 2026最新科技资讯新闻    [✏️][🗑️] |
|                                          |
| ──────────────────────────────────────── |
| 📥 未分类                         [✏️]        |
|   💬 [GPT] 未命名对话...           [✏️][🗑️] |
+------------------------------------------+
```

* **收藏夹管理 (CRUD)：**
    * 支持新建文件夹、重命名、删除。
    * 支持拖拽（或点击菜单）将对话移动到指定文件夹。
* **列表展示：** * 显示：`平台图标` + `用户自定义标题/网页标题` + `收藏时间`。
    * 交互：点击列表中的条目，主网页直接跳转至对应 URL。
* **快捷编辑：** 允许在侧边栏直接双击修改收藏的对话名称。

### 2.3 数据存储与架构 (Data Storage)
* **纯本地存储：** 采用 `chrome.storage.local` 或 `IndexedDB` 存储数据，确保绝对的隐私安全。
* **数据结构设计 (JSON 示例)：**

```json
{
  "folders": [
    { "id": "f_1", "name": "工作相关", "createdAt": 1716880000 }
  ],
  "bookmarks": [
    {
      "id": "b_1",
      "folderId": "f_1",
      "title": "跨境电商文案排查",
      "url": "https://chatgpt.com/c/67cd-xxxx-xxxx",
      "platform": "chatgpt",
      "favicon": "https://chatgpt.com/favicon.ico",
      "createdAt": 1716880500
    }
  ]
}
```

---

## 3. 核心技术痛点与解决方案

### 3.1 SPA (单页应用) 路由监听问题
* **痛点：** AI 网站（如 ChatGPT）新建对话时 URL 是 `chatgpt.com`，发送第一条消息后 URL 会变成 `chatgpt.com/c/uuid`，但页面不会刷新（SPA 架构）。传统的 Content Script 初始化时拿不到最新的 URL。
* **解决方案：** 1. Background Script 监听 `chrome.webNavigation.onHistoryStateUpdated` 事件，一旦发现支持的 AI 域名 URL 发生变化，主动向 Content Script 发送通知更新状态。
    2. 只有当 URL 包含特定特征（如 `/c/` 或 `/app/chat/`）时，才允许激活“收藏”功能。

### 3.2 平台适配矩阵 (Platform Adapter)
不同平台的 HTML 结构和 URL 规则不同，需要编写一个 `Adapter` 模块统一规范：

| 平台 | 目标匹配 URL 规则 | 默认标题抓取 DOM 元素 (仅供参考，需动态维护) |
| :--- | :--- | :--- |
| **ChatGPT** | `*://chatgpt.com/c/*` | `document.title` 或左侧 Sidebar 的 `active` 节点 |
| **Gemini** | `*://gemini.google.com/app/chat/*` | 顶部或左侧历史记录的活动文本 |
| **DeepSeek** | `*://chat.deepseek.com/a/chat/*` | 页面左侧当前选中的聊天 Item |
| **豆包** | `*://www.doubao.com/chat/*` | 页面标题或特定 class 节点 |

---

## 4. 非功能性需求

* **性能：** 侧边栏加载时间控制在 **200ms** 以内，切换文件夹无卡顿。
* **鲁棒性：** AI 网页经常改版（DOM 结构改变）。如果标题抓取失败，必须有兜底方案（例如：默认填充“未命名 AI 对话 - [当前时间]”），绝不能导致页面崩溃或无法收藏。
* **备份能力：** 必须在设置中提供 `导出备份 (Export JSON)` 和 `导入恢复 (Import JSON)` 功能，防止浏览器清理缓存导致数据丢失。

---
