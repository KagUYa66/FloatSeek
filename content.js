// Floating chat window injected into every page
(function () {
if (document.getElementById('bsk-root')) return;

let apiKey = '', currentModel = 'deepseek-chat', messages = [], streaming = false;
let ocrMode = 'dom', ocrSpaceKey = '';

const root = document.createElement('div');
root.id = 'bsk-root';
root.innerHTML = `
<div id="bsk-btn" title="FloatSeek">🤖</div>
<div id="bsk-win" class="bsk-hidden">
  <div id="bsk-hdr">
    <span>FloatSeek</span>
    <button id="bsk-clr" title="清空对话">🗑</button>
    <button id="bsk-cfg" title="设置">⚙</button>
    <button id="bsk-x"   title="关闭">✕</button>
  </div>

  <div id="bsk-panel" class="bsk-hidden">
    <div class="bsk-sec">
      <label>API Key</label>
      <div class="bsk-row"><input id="bsk-key-inp" type="password" placeholder="sk-…"><button id="bsk-key-save">保存</button></div>
    </div>
    <div class="bsk-sec">
      <label>对话模型</label>
      <div class="bsk-row">
        <select id="bsk-model"><option value="">加载中…</option></select>
        <button id="bsk-test" title="刷新模型 / 测试连接">↻</button>
      </div>
    </div>
    <div class="bsk-sec bsk-panel-btns">
      <button id="bsk-bal">💰 查看余额</button>
    </div>
    <div class="bsk-sec">
      <label>框选提取模式</label>
      <div class="bsk-row">
        <select id="bsk-ocr-mode">
          <option value="dom">DOM（网页文字）</option>
          <option value="ocrspace">OCR.Space（图片文字）</option>
          <option value="deepseek">DeepSeek 视觉</option>
        </select>
      </div>
      <div id="bsk-ocrkey-row" class="bsk-row bsk-hidden">
        <input id="bsk-ocr-key" type="password" placeholder="OCR.Space API Key">
        <button id="bsk-ocr-save">保存</button>
      </div>
    </div>
    <div id="bsk-pmsg"></div>
  </div>

  <div id="bsk-chat">
    <div id="bsk-msgs"></div>
    <div id="bsk-bottom">
      <textarea id="bsk-inp" placeholder="输入消息… Enter 发送，Ctrl+Enter 换行" rows="3"></textarea>
      <div class="bsk-rhs">
        <button id="bsk-ocr" title="框选识别文字">📷</button>
        <button id="bsk-send">发送</button>
      </div>
    </div>
  </div>
</div>`;
document.body.appendChild(root);

const $ = id => document.getElementById(id);

// --- init ---
chrome.storage.local.get(['bsk_key','bsk_ocr_mode','bsk_ocr_key'], r => {
  apiKey      = r.bsk_key      || '';
  ocrMode     = r.bsk_ocr_mode || 'dom';
  ocrSpaceKey = r.bsk_ocr_key  || '';
  if (apiKey) fetchModels();
});

// --- header ---
// --- btn: drag to move, click to toggle ---
{
  const rt = $('bsk-root');
  let ds = null, moved = false;
  $('bsk-btn').addEventListener('mousedown', e => {
    const r = rt.getBoundingClientRect();
    ds = { mx: e.clientX, my: e.clientY, rx: r.left, ry: r.top };
    moved = false;
    e.preventDefault();
  });
  document.addEventListener('mousemove', e => {
    if (!ds) return;
    if (!moved && Math.hypot(e.clientX - ds.mx, e.clientY - ds.my) > 4) moved = true;
    if (moved) {
      const W = window.innerWidth, H = window.innerHeight;
      rt.style.left = `${Math.max(46, Math.min(W, ds.rx + e.clientX - ds.mx))}px`;
      rt.style.top  = `${Math.max(46, Math.min(H, ds.ry + e.clientY - ds.my))}px`;
      rt.style.right = 'auto'; rt.style.bottom = 'auto';
    }
  });
  document.addEventListener('mouseup', () => {
    if (ds && !moved) $('bsk-win').classList.toggle('bsk-hidden');
    ds = null;
  });
}
window.addEventListener('resize', () => {
  const rt = $('bsk-root'), r = rt.getBoundingClientRect();
  const W = window.innerWidth, H = window.innerHeight;
  if (r.left > W || r.top > H || r.left < 46 || r.top < 46) {
    rt.style.left = `${Math.max(46, Math.min(W, r.left))}px`;
    rt.style.top  = `${Math.max(46, Math.min(H, r.top))}px`;
    rt.style.right = 'auto'; rt.style.bottom = 'auto';
  }
});
$('bsk-x').onclick   = () => $('bsk-win').classList.add('bsk-hidden');
$('bsk-clr').onclick = () => { messages = []; $('bsk-msgs').innerHTML = ''; };
$('bsk-cfg').onclick = () => {
  const panel = $('bsk-panel');
  const open = panel.classList.contains('bsk-hidden');
  panel.classList.toggle('bsk-hidden', !open);
  $('bsk-chat').classList.toggle('bsk-hidden', open);
  if (open) {
    $('bsk-key-inp').value = apiKey;
    $('bsk-ocr-mode').value = ocrMode;
    $('bsk-ocr-key').value = ocrSpaceKey;
    $('bsk-ocrkey-row').classList.toggle('bsk-hidden', ocrMode !== 'ocrspace');
    $('bsk-pmsg').textContent = '';
  }
};

// --- settings ---
$('bsk-key-save').onclick = () => {
  const k = $('bsk-key-inp').value.trim();
  if (!k) return;
  apiKey = k;
  chrome.storage.local.set({ bsk_key: k });
  fetchModels(true);
};
$('bsk-model').onchange = e => currentModel = e.target.value;
$('bsk-test').onclick   = () => { if (apiKey) fetchModels(true); };
$('bsk-bal').onclick    = () => {
  if (!apiKey) return;
  const port = chrome.runtime.connect({ name: 'bsk' });
  port.postMessage({ type: 'balance', apiKey });
  port.onMessage.addListener(msg => {
    port.disconnect();
    if (msg.type === 'balance') {
      const i = msg.data?.balance_infos?.[0];
      setPMsg(i ? `💰 ${i.total_balance} ${i.currency}（可用 ${i.granted_balance}）` : JSON.stringify(msg.data));
    } else setPMsg(`❌ ${msg.error}`);
  });
};
function setPMsg(t) { $('bsk-pmsg').textContent = t; }

$('bsk-ocr-mode').onchange = e => {
  ocrMode = e.target.value;
  chrome.storage.local.set({ bsk_ocr_mode: ocrMode });
  $('bsk-ocrkey-row').classList.toggle('bsk-hidden', ocrMode !== 'ocrspace');
};
$('bsk-ocr-save').onclick = () => {
  ocrSpaceKey = $('bsk-ocr-key').value.trim();
  chrome.storage.local.set({ bsk_ocr_key: ocrSpaceKey });
  setPMsg('✅ OCR.Space Key 已保存');
};

function fetchModels(showResult = false) {
  if (!apiKey) return;
  const port = chrome.runtime.connect({ name: 'bsk' });
  port.postMessage({ type: 'models', apiKey });
  port.onMessage.addListener(msg => {
    port.disconnect();
    const sel = $('bsk-model');
    if (msg.type === 'models') {
      const list = msg.data?.data || [];
      sel.innerHTML = list.map(m => `<option value="${m.id}">${m.id}</option>`).join('');
      if (sel.querySelector(`[value="${currentModel}"]`)) sel.value = currentModel;
      else currentModel = sel.value;
      if (showResult) setPMsg(`✅ 连接正常，${list.length} 个模型`);
    } else {
      sel.innerHTML = '<option value="">加载失败</option>';
      if (showResult) setPMsg(`❌ ${msg.error}`);
    }
  });
}

// --- DOM text extraction (replaces broken TextDetector/screenshot OCR) ---
function domOcr(rect) {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const items = [];
  let node;
  while ((node = walker.nextNode())) {
    if (node.parentElement?.closest('#bsk-root, script, style')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      if (r.width > 0 && r.left < rect.right && r.right > rect.left &&
          r.top < rect.bottom && r.bottom > rect.top) {
        items.push({ text: node.textContent, top: r.top, left: r.left });
        break;
      }
    }
  }
  items.sort((a, b) => (a.top - b.top) || (a.left - b.left));
  return items.map(i => i.text.trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

$('bsk-ocr').onclick = () => {
  const overlay = document.createElement('div');
  overlay.id = 'bsk-overlay';
  overlay.innerHTML = '<div id="bsk-sel"></div><div id="bsk-hint">拖拽框选文字区域，Esc 取消</div>';
  document.body.appendChild(overlay);

  const sel = overlay.querySelector('#bsk-sel');
  let x0 = 0, y0 = 0, active = false;

  overlay.addEventListener('mousedown', e => {
    x0 = e.clientX; y0 = e.clientY; active = true;
    sel.style.cssText = `left:${x0}px;top:${y0}px;width:0;height:0;display:block`;
  });
  overlay.addEventListener('mousemove', e => {
    if (!active) return;
    const x = Math.min(e.clientX, x0), y = Math.min(e.clientY, y0);
    sel.style.cssText = `left:${x}px;top:${y}px;width:${Math.abs(e.clientX-x0)}px;height:${Math.abs(e.clientY-y0)}px;display:block`;
  });
  overlay.addEventListener('mouseup', async () => {
    active = false;
    const rect = sel.getBoundingClientRect();
    overlay.remove();
    if (rect.width < 4 || rect.height < 4) return;

    if (ocrMode === 'dom') {
      const text = domOcr(rect);
      if (!text) { addMsg('sys', '⚠️ 框选区域内未检测到文字'); return; }
      const inp = $('bsk-inp');
      inp.value += (inp.value ? '\n' : '') + text;
      return;
    }

    // shared: capture + crop canvas
    const sysEl = addMsg('sys', '⏳ 识别中…');
    try {
      const dpr = window.devicePixelRatio || 1;
      const dataUrl = await new Promise(res => {
        const p = chrome.runtime.connect({ name: 'bsk' });
        p.postMessage({ type: 'capture' });
        p.onMessage.addListener(m => { p.disconnect(); m.type === 'error' ? rej(new Error(m.error)) : res(m.dataUrl); });
      });
      const img = await new Promise((res, rej) => {
        const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('截图加载失败')); i.src = dataUrl;
      });
      const c = document.createElement('canvas');
      c.width = rect.width * dpr; c.height = rect.height * dpr;
      c.getContext('2d').drawImage(img, rect.left*dpr, rect.top*dpr, c.width, c.height, 0, 0, c.width, c.height);

      const base64 = c.toDataURL('image/png').split(',')[1];
      const port = chrome.runtime.connect({ name: 'bsk' });
      port.postMessage(ocrMode === 'deepseek'
        ? { type: 'deepvision', apiKey, base64 }
        : { type: 'ocrspace', ocrKey: ocrSpaceKey, base64 });
      port.onMessage.addListener(msg => {
        port.disconnect();
        if (msg.type === 'ocr_result') {
          sysEl.textContent = '✅ 已识别';
          const inp = $('bsk-inp');
          inp.value += (inp.value ? '\n' : '') + msg.text;
        } else {
          sysEl.textContent = `❌ ${msg.error}`;
        }
      });
    } catch (e) { sysEl.textContent = `❌ ${e.message}`; }
  });

  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') { overlay.remove(); document.removeEventListener('keydown', esc); }
  });
};

// --- markdown ---
function md2html(raw) {
  const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  let html = '', inCode = false, buf = [];
  for (const line of (raw + '\n').split('\n')) {
    if (!inCode && line.startsWith('```')) { inCode = true; buf = []; continue; }
    if (inCode && line.startsWith('```')) { html += `<pre><code>${esc(buf.join('\n'))}</code></pre>`; inCode = false; continue; }
    if (inCode) { buf.push(line); continue; }
    let l = esc(line).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>');
    const hm = line.match(/^(#{1,3}) /);
    if (hm)                      l = `<h${hm[1].length}>${l.replace(/^#+\s+/,'')}</h${hm[1].length}>`;
    else if (/^[-*] /.test(line)) l = `<li>${l.slice(2)}</li>`;
    else if (/^\d+\. /.test(line)) l = `<li>${l.replace(/^\d+\.\s+/,'')}</li>`;
    else l = l ? l + '<br>' : '<br>';
    html += l;
  }
  if (inCode) html += `<pre><code>${esc(buf.join('\n'))}</code></pre>`;
  return html;
}

function addMsg(role, text) {
  const el = document.createElement('div');
  el.className = `bsk-msg bsk-${role}`;
  if (role === 'asst') el.innerHTML = md2html(text); else el.textContent = text;
  const msgs = $('bsk-msgs');
  msgs.appendChild(el);
  msgs.scrollTop = msgs.scrollHeight;
  return el;
}

async function send() {
  if (streaming) return;
  const text = $('bsk-inp').value.trim();
  if (!text) return;
  if (!apiKey) { $('bsk-cfg').click(); return; }
  $('bsk-inp').value = '';
  messages.push({ role: 'user', content: text });
  addMsg('user', text);

  const aEl = addMsg('asst', '▌');
  let content = '';
  streaming = true;

  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({ model: currentModel, messages: [...messages], stream: true })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      aEl.textContent = `⚠️ ${err.error?.message || 'HTTP ' + res.status}`;
      streaming = false; return;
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
        if (data === '[DONE]') { aEl.innerHTML = md2html(content); messages.push({ role: 'assistant', content }); streaming = false; return; }
        try {
          const token = JSON.parse(data).choices?.[0]?.delta?.content;
          if (token) { content += token; aEl.innerHTML = md2html(content) + '<span class="bsk-cur">▌</span>'; $('bsk-msgs').scrollTop = $('bsk-msgs').scrollHeight; }
        } catch {}
      }
    }
    aEl.innerHTML = md2html(content);
    messages.push({ role: 'assistant', content });
  } catch (e) {
    aEl.textContent = `⚠️ ${e.message}`;
  }
  streaming = false;
}

$('bsk-send').onclick = send;
$('bsk-inp').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.ctrlKey) {
    const el = e.target, s = el.selectionStart;
    el.setRangeText('\n', s, el.selectionEnd, 'end');
    e.preventDefault();
  } else if (!e.shiftKey) { e.preventDefault(); send(); }
});

})();
