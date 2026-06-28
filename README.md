# FloatSeek

> A lightweight Edge/Chrome extension that brings a DeepSeek AI floating chat window to every webpage.

[中文文档](README_ZH.md)

## Features

- 🤖 **Floating button** — drag anywhere on screen, click to open/close
- 💬 **Streaming chat** — real-time token-by-token output with Markdown rendering
- 🔄 **Auto model list** — fetches available models from the DeepSeek API
- 📷 **Text extraction** — select any region on the page to grab text (DOM mode for web text; OCR.Space for images)
- ⚙️ **Settings panel** — API key, model selection, balance check, OCR mode
- 🗑️ **Clear history** — one click to start a fresh conversation

## Installation

> No build step required — pure vanilla JS.

1. Clone or [download ZIP](../../archive/refs/heads/main.zip) and unzip
2. Open `edge://extensions/` (or `chrome://extensions/`)
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** → select the project folder
5. The 🤖 button will appear on every webpage

## Configuration

1. Click the 🤖 button on any page to open the chat window
2. Click ⚙ → enter your **DeepSeek API Key** (`sk-...`) → Save
3. Models are loaded automatically; switch via the dropdown

Get a DeepSeek API key at [platform.deepseek.com](https://platform.deepseek.com)

## Text Extraction (📷)

Click 📷, drag to select a region on the page:

| Mode | Best for | Requires |
|------|----------|----------|
| DOM | Regular webpage text | Nothing |
| OCR.Space | Text inside images | Free API key from [ocr.space](https://ocr.space/ocrapi) |
| DeepSeek Vision | Images (if supported by your model) | DeepSeek key |

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Enter` | Send message |
| `Ctrl+Enter` | Insert newline |
| `Esc` | Cancel text selection overlay |

## Privacy

- Your API key is stored locally in `chrome.storage.local` — never transmitted except to the configured API endpoints.
- OCR.Space mode sends the selected image region to ocr.space servers. Use DOM mode for sensitive content.

## Why "FloatSeek"?

This repository is named **FloatSeek** because an unrelated Python browser-automation library called [browseek](https://www.browseek.com/) already exists. To avoid confusion the project was renamed before open-sourcing. If the extension UI still shows *BrowSeek*, reload the extension at `edge://extensions/`.

## License

[MIT](LICENSE)
