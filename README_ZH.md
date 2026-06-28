# FloatSeek

> 轻量级 Edge/Chrome 浏览器扩展，在任意网页上呼出 DeepSeek AI 对话浮窗。

[English](README.md)

## 功能特性

- 🤖 **悬浮按钮** — 可拖拽到屏幕任意位置，点击展开/收起
- 💬 **流式对话** — 实时输出，支持 Markdown 渲染（代码块、粗体、标题等）
- 🔄 **自动拉取模型列表** — 直接从 DeepSeek API 获取可用模型
- 📷 **框选提取文字** — 拖拽框选页面任意区域，支持 DOM 提取（网页文字）和 OCR.Space（图片文字）
- ⚙️ **设置面板** — API Key 管理、模型选择、余额查询、OCR 模式切换
- 🗑️ **清空上下文** — 一键开始新对话

## 安装方法

> 无需构建，纯原生 JS，开箱即用。

1. Clone 仓库或[下载 ZIP](../../archive/refs/heads/main.zip) 后解压
2. 打开 `edge://extensions/`（Chrome 用 `chrome://extensions/`）
3. 右上角开启**开发者模式**
4. 点击**加载解压缩的扩展** → 选择项目文件夹
5. 访问任意网页，右下角出现 🤖 按钮

## 配置

1. 点击页面上的 🤖 按钮打开对话窗口
2. 点击 ⚙ 进入设置 → 填入 **DeepSeek API Key**（`sk-...`）→ 保存
3. 模型列表自动加载，可在下拉框中切换

在 [platform.deepseek.com](https://platform.deepseek.com) 注册并获取 API Key。

## 框选提取文字（📷）

点击输入框右侧的 📷，拖拽框选页面区域：

| 模式 | 适用场景 | 需要 |
|------|----------|------|
| DOM | 普通网页文字 | 无 |
| OCR.Space | 图片中的文字 | 在 [ocr.space](https://ocr.space/ocrapi) 免费注册获取 Key |
| DeepSeek 视觉 | 图片（需模型支持视觉功能） | DeepSeek Key |

## 快捷键

| 按键 | 功能 |
|------|------|
| `Enter` | 发送消息 |
| `Ctrl+Enter` | 换行 |
| `Esc` | 取消框选遮罩 |

## 隐私说明

- API Key 仅存储在本地 `chrome.storage.local` 中，只会发送到你配置的 API 端点。
- OCR.Space 模式会将框选区域的图片上传至 ocr.space 服务器。敏感内容请使用 DOM 模式。

## 为什么叫"FloatSeek"？

仓库命名为 **FloatSeek** 是因为已有一个无关的 Python 浏览器自动化库叫 [browseek](https://www.browseek.com/)，为避免混淆，开源前改了名字。如果插件界面仍显示 *BrowSeek*，请在 `edge://extensions/` 重新加载扩展。

## 开源协议

[MIT](LICENSE) — 可自由使用、修改、分发。
