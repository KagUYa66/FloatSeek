// Service Worker: proxy API calls and relay SSE stream to content script

chrome.runtime.onConnect.addListener(port => {
  port.onMessage.addListener(async msg => {
    if      (msg.type === 'chat')       await handleChat(port, msg);
    else if (msg.type === 'balance')    await handleBalance(port, msg);
    else if (msg.type === 'models')     await handleModels(port, msg);
    else if (msg.type === 'deepvision') await handleDeepVision(port, msg);
    else if (msg.type === 'ocrspace')   await handleOcrSpace(port, msg);
    else if (msg.type === 'capture') {
      chrome.tabs.captureVisibleTab(null, { format: 'png' }, dataUrl => {
        if (chrome.runtime.lastError)
          port.postMessage({ type: 'error', error: chrome.runtime.lastError.message });
        else
          port.postMessage({ type: 'captured', dataUrl });
      });
    }
  });
});

async function handleChat(port, { apiKey, model, messages }) {
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, stream: true })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      port.postMessage({ type: 'error', error: err.error?.message || `HTTP ${res.status}` });
      return;
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();
        if (data === '[DONE]') { port.postMessage({ type: 'done' }); return; }
        try {
          const token = JSON.parse(data).choices?.[0]?.delta?.content;
          if (token) port.postMessage({ type: 'token', token });
        } catch {}
      }
    }
    port.postMessage({ type: 'done' });
  } catch (e) { port.postMessage({ type: 'error', error: e.message }); }
}

async function handleBalance(port, { apiKey }) {
  try {
    const res = await fetch('https://api.deepseek.com/user/balance', {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    port.postMessage({ type: 'balance', data: await res.json() });
  } catch (e) { port.postMessage({ type: 'error', error: e.message }); }
}

async function handleModels(port, { apiKey }) {
  try {
    const res = await fetch('https://api.deepseek.com/models', {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    if (!res.ok) { port.postMessage({ type: 'error', error: `HTTP ${res.status}` }); return; }
    port.postMessage({ type: 'models', data: await res.json() });
  } catch (e) { port.postMessage({ type: 'error', error: e.message }); }
}

async function handleDeepVision(port, { apiKey, base64 }) {
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{ role: 'user', content: [
          { type: 'image_url', image_url: { url: `data:image/png;base64,${base64}` } },
          { type: 'text', text: '请识别并输出图片中所有文字，只输出原文，不加解释。' }
        ]}],
        stream: false
      })
    });
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content;
    if (text) port.postMessage({ type: 'ocr_result', text });
    else port.postMessage({ type: 'error', error: data.error?.message || '识别失败' });
  } catch (e) { port.postMessage({ type: 'error', error: e.message }); }
}

async function handleOcrSpace(port, { ocrKey, base64 }) {
  try {
    const form = new FormData();
    form.append('base64Image', `data:image/png;base64,${base64}`);
    form.append('language', 'chs');
    form.append('isOverlayRequired', 'false');
    form.append('OCREngine', '2');
    const res = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      headers: { apikey: ocrKey },
      body: form
    });
    const data = await res.json();
    const text = data.ParsedResults?.[0]?.ParsedText?.trim();
    if (text) port.postMessage({ type: 'ocr_result', text });
    else port.postMessage({ type: 'error', error: data.ErrorMessage || data.ParsedResults?.[0]?.ErrorMessage || '无识别结果' });
  } catch (e) { port.postMessage({ type: 'error', error: e.message }); }
}
