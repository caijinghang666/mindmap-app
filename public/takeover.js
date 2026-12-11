window.takeOverApp = true;

const VALID_SPACES = ['A', 'B', 'C', 'D', 'E'];
const STORAGE_KEY_SPACE = 'SIMPLE_MIND_MAP_ACTIVE_SPACE';
const STORAGE_KEY_DATA = 'SIMPLE_MIND_MAP_DATA';
const STORAGE_KEY_CLOUD = 'SIMPLE_MIND_MAP_CLOUD_DATA';
const STORAGE_KEY_ACTIVE_ID = 'SIMPLE_MIND_MAP_ACTIVE_ID';
const STORAGE_KEY_ACTIVE_TITLE = 'SIMPLE_MIND_MAP_ACTIVE_TITLE';
const STORAGE_KEY_IS_NEW_MAP = 'SIMPLE_MIND_MAP_IS_NEW_UNMODIFIED';
const STORAGE_KEY_NEW_BASELINE = 'SIMPLE_MIND_MAP_NEW_MAP_BASELINE';

const DEFAULT_VIEW_STATE = {
  scale: 1,
  x: 0,
  y: 0,
  sx: 0,
  sy: 0
};

const DEFAULT_VIEW_TRANSFORM = {
  scaleX: 1,
  scaleY: 1,
  translateX: 0,
  translateY: 0
};

const DEFAULT_MIND_MAP_DATA = {
  root: {
    data: {
      text: '中心主题'
    },
    children: []
  },
  theme: {
    template: 'classic4',
    config: {}
  },
  layout: 'logicalStructure',
  view: {
    state: Object.assign({}, DEFAULT_VIEW_STATE),
    transform: Object.assign({}, DEFAULT_VIEW_TRANSFORM)
  }
};

const normalizeSpace = (val) => {
  const s = String(val || '').trim().toUpperCase();
  return VALID_SPACES.includes(s) ? s : '';
};

const getActiveSpace = () => {
  return normalizeSpace(localStorage.getItem(STORAGE_KEY_SPACE));
};

const setActiveSpace = (space) => {
  const s = normalizeSpace(space);
  if (!s) return;
  localStorage.setItem(STORAGE_KEY_SPACE, s);
  updateToolbarSpaceLabel(s);
};

const toFullMapId = (space, localId) => {
  const s = normalizeSpace(space) || 'A';
  const raw = String(localId || 'default').trim().slice(0, 80) || 'default';
  const prefix = 'space_' + s + '__';
  return raw.startsWith(prefix) ? raw : prefix + raw;
};

const toLocalMapId = (space, fullId) => {
  const s = normalizeSpace(space) || 'A';
  const prefix = 'space_' + s + '__';
  const str = String(fullId || 'default');
  return str.startsWith(prefix) ? str.slice(prefix.length) : str;
};

const cleanPlainClone = (obj, seen = new WeakSet()) => {
  if (obj === null || obj === undefined) return undefined;
  if (typeof obj === 'function' || typeof obj === 'symbol') return undefined;
  if (typeof obj !== 'object') return obj;
  if (seen.has(obj)) return undefined;
  seen.add(obj);

  if (Array.isArray(obj)) {
    return obj
      .map((item) => cleanPlainClone(item, seen))
      .filter((v) => v !== undefined);
  }

  const out = {};
  for (const k of Object.keys(obj)) {
    if (k === '__ob__') continue;
    const cleaned = cleanPlainClone(obj[k], seen);
    if (cleaned !== undefined) {
      out[k] = cleaned;
    }
  }
  return out;
};

const readJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const cleaned = cleanPlainClone(parsed);
    return cleaned === undefined ? fallback : cleaned;
  } catch (e) {
    return fallback;
  }
};

const writeJson = (key, val) => {
  try {
    const cleaned = cleanPlainClone(val);
    if (cleaned !== undefined) {
      localStorage.setItem(key, JSON.stringify(cleaned));
    }
  } catch (e) {}
};

const normalizeView = (rawView, fallbackView) => {
  const fb = (fallbackView && typeof fallbackView === 'object' && !Array.isArray(fallbackView))
    ? fallbackView
    : {};
  const rv = (rawView && typeof rawView === 'object' && !Array.isArray(rawView))
    ? rawView
    : {};

  const state = Object.assign(
    {},
    DEFAULT_VIEW_STATE,
    (fb.state && typeof fb.state === 'object' && !Array.isArray(fb.state)) ? fb.state : {},
    (rv.state && typeof rv.state === 'object' && !Array.isArray(rv.state)) ? rv.state : {}
  );

  for (const k of Object.keys(DEFAULT_VIEW_STATE)) {
    if (typeof state[k] !== 'number' || Number.isNaN(state[k])) {
      state[k] = DEFAULT_VIEW_STATE[k];
    }
  }

  const transform = Object.assign(
    {},
    DEFAULT_VIEW_TRANSFORM,
    (fb.transform && typeof fb.transform === 'object' && !Array.isArray(fb.transform)) ? fb.transform : {},
    (rv.transform && typeof rv.transform === 'object' && !Array.isArray(rv.transform)) ? rv.transform : {}
  );

  for (const k of Object.keys(DEFAULT_VIEW_TRANSFORM)) {
    if (typeof transform[k] !== 'number' || Number.isNaN(transform[k])) {
      transform[k] = DEFAULT_VIEW_TRANSFORM[k];
    }
  }

  return { state, transform };
};

const normalizeMindMapData = (input, baseSource) => {
  const base = JSON.parse(JSON.stringify(DEFAULT_MIND_MAP_DATA));
  const fb = cleanPlainClone(baseSource) || {};
  const plain = cleanPlainClone(input) || {};

  const merged = Object.assign({}, base, fb, plain);

  const rawRoot = (plain.root && typeof plain.root === 'object' && !Array.isArray(plain.root))
    ? plain.root
    : ((fb.root && typeof fb.root === 'object' && !Array.isArray(fb.root)) ? fb.root : base.root);

  const rootData = (rawRoot.data && typeof rawRoot.data === 'object' && !Array.isArray(rawRoot.data))
    ? Object.assign({ text: '中心主题' }, rawRoot.data)
    : { text: '中心主题' };
  if (typeof rootData.text !== 'string') {
    rootData.text = '中心主题';
  }

  merged.root = Object.assign({}, rawRoot, {
    data: rootData,
    children: Array.isArray(rawRoot.children) ? rawRoot.children : []
  });

  const rawTheme = (plain.theme && typeof plain.theme === 'object' && !Array.isArray(plain.theme))
    ? plain.theme
    : ((fb.theme && typeof fb.theme === 'object' && !Array.isArray(fb.theme)) ? fb.theme : base.theme);
  merged.theme = {
    template: (typeof rawTheme.template === 'string' && rawTheme.template) ? rawTheme.template : 'classic4',
    config: (rawTheme.config && typeof rawTheme.config === 'object' && !Array.isArray(rawTheme.config))
      ? rawTheme.config
      : {}
  };

  merged.layout = (typeof plain.layout === 'string' && plain.layout)
    ? plain.layout
    : ((typeof fb.layout === 'string' && fb.layout) ? fb.layout : 'logicalStructure');

  merged.view = normalizeView(plain.view, fb.view);

  return merged;
};

const stripHtml = (text) => {
  return String(text || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
};

const buildNodeTreeSummary = (node) => {
  if (!node || typeof node !== 'object') return { text: '', children: [] };
  const rawData = (node.data && typeof node.data === 'object') ? node.data : {};
  const text = stripHtml(rawData.text || '');
  const children = Array.isArray(node.children)
    ? node.children.map(buildNodeTreeSummary)
    : [];
  return { text, children };
};

const getContentSignature = (data) => {
  const norm = normalizeMindMapData(data, null);
  return JSON.stringify({
    root: buildNodeTreeSummary(norm.root),
    layout: norm.layout || 'logicalStructure',
    template: (norm.theme && norm.theme.template) || 'classic4'
  });
};

const markNewMapBaseline = (data) => {
  localStorage.setItem(STORAGE_KEY_IS_NEW_MAP, '1');
  localStorage.setItem(STORAGE_KEY_NEW_BASELINE, getContentSignature(data));
};

const clearNewMapGuard = () => {
  localStorage.removeItem(STORAGE_KEY_IS_NEW_MAP);
  localStorage.removeItem(STORAGE_KEY_NEW_BASELINE);
};

const isNewMapUnchanged = (currentData) => {
  if (localStorage.getItem(STORAGE_KEY_IS_NEW_MAP) !== '1') {
    return false;
  }
  const baseline = localStorage.getItem(STORAGE_KEY_NEW_BASELINE);
  const currentSig = getContentSignature(currentData);
  return currentSig === baseline;
};

const getActiveLocalMapId = () => {
  return localStorage.getItem(STORAGE_KEY_ACTIVE_ID) || 'default';
};

const setActiveLocalMapId = (id) => {
  const sp = getActiveSpace() || 'A';
  localStorage.setItem(STORAGE_KEY_ACTIVE_ID, toLocalMapId(sp, id));
};

const getActiveMapTitle = () => {
  return localStorage.getItem(STORAGE_KEY_ACTIVE_TITLE) || '';
};

const setActiveMapTitle = (title) => {
  localStorage.setItem(STORAGE_KEY_ACTIVE_TITLE, String(title || '').slice(0, 120));
};

const extractTitle = (data, explicitTitle) => {
  if (explicitTitle !== undefined && explicitTitle !== null) {
    const cleanExplicit = stripHtml(explicitTitle).slice(0, 120);
    if (cleanExplicit) return cleanExplicit;
  }
  const savedTitle = stripHtml(getActiveMapTitle()).slice(0, 120);
  if (savedTitle) return savedTitle;
  const rawTitle = data && data.root && data.root.data && data.root.data.text;
  const clean = stripHtml(rawTitle);
  return clean ? clean.slice(0, 120) : '中心主题';
};

const getLiveMindMapData = () => {
  const candidates = [
    window.mindMap,
    window.$mindMap,
    document.querySelector('#app')?.__vue__?.mindMap,
    document.querySelector('#app')?.__vue__?.$children?.[0]?.mindMap
  ];
  const prev = readJson(STORAGE_KEY_DATA, null);
  for (const inst of candidates) {
    if (inst && typeof inst.getData === 'function') {
      try {
        const d = inst.getData(true);
        if (d && typeof d === 'object') {
          const normalized = normalizeMindMapData(d, prev);
          writeJson(STORAGE_KEY_DATA, normalized);
          return normalized;
        }
      } catch (e) {}
    }
  }
  return normalizeMindMapData(prev, null);
};

const applyDataToLiveInstance = (data) => {
  const normalized = normalizeMindMapData(data, null);
  const candidates = [
    window.mindMap,
    window.$mindMap,
    document.querySelector('#app')?.__vue__?.mindMap,
    document.querySelector('#app')?.__vue__?.$children?.[0]?.mindMap
  ];
  for (const inst of candidates) {
    if (inst && typeof inst.setData === 'function') {
      try {
        inst.setData(normalized);
        return true;
      } catch (e) {}
    }
  }
  return false;
};

const fetchCloudMapSync = (localMapId, spaceOverride) => {
  const sp = normalizeSpace(spaceOverride) || getActiveSpace();
  if (!sp) return null;
  try {
    const fullId = toFullMapId(sp, localMapId || getActiveLocalMapId());
    const xhr = new XMLHttpRequest();
    xhr.open('GET', '/api/maps/' + encodeURIComponent(fullId) + '?t=' + Date.now(), false);
    xhr.send(null);
    if (xhr.status >= 200 && xhr.status < 300) {
      const res = JSON.parse(xhr.responseText);
      if (res && res.content && typeof res.content === 'object') {
        const prev = readJson(STORAGE_KEY_DATA, null);
        const normalized = normalizeMindMapData(res.content, prev);
        if (res.title) setActiveMapTitle(res.title);
        writeJson(STORAGE_KEY_CLOUD, normalized);
        writeJson(STORAGE_KEY_DATA, normalized);
        return normalized;
      }
    }
  } catch (e) {}
  return null;
};

const hasDuplicateTitleInSpace = async (space, candidateTitle, excludeLocalId) => {
  const cleanTarget = stripHtml(candidateTitle).toLowerCase();
  if (!cleanTarget) return false;
  const resp = await fetch('/api/maps?space=' + encodeURIComponent(space) + '&t=' + Date.now());
  if (!resp.ok) {
    throw new Error('校验重名失败（HTTP ' + resp.status + '）');
  }
  const json = await resp.json();
  const list = Array.isArray(json.maps) ? json.maps : [];
  const cleanExclude = excludeLocalId ? toLocalMapId(space, excludeLocalId) : '';
  return list.some((item) => {
    if (cleanExclude && toLocalMapId(space, item.id) === cleanExclude) {
      return false;
    }
    return stripHtml(item.title || '').toLowerCase() === cleanTarget;
  });
};

const saveToCloudNow = async (data, customTitle, targetLocalId, spaceOverride, options = {}) => {
  const sp = normalizeSpace(spaceOverride) || getActiveSpace() || 'A';
  const prev = readJson(STORAGE_KEY_DATA, null);
  const normalized = normalizeMindMapData(data, prev);
  const localId = toLocalMapId(sp, targetLocalId || getActiveLocalMapId() || 'default');
  const fullId = toFullMapId(sp, localId);
  const title = extractTitle(normalized, customTitle);

  if (options.checkDuplicateTitle) {
    const isDup = await hasDuplicateTitleInSpace(sp, title, options.excludeLocalId);
    if (isDup) {
      window.alert('空间 ' + sp + ' 下已存在同名导图「' + title + '」，请更换名称后再保存。');
      return false;
    }
  }

  setActiveMapTitle(title);
  writeJson(STORAGE_KEY_DATA, normalized);

  const resp = await fetch('/api/maps/' + encodeURIComponent(fullId), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, content: normalized }),
    keepalive: true
  });
  if (!resp.ok) {
    throw new Error('HTTP ' + resp.status);
  }
  await resp.json();
  writeJson(STORAGE_KEY_CLOUD, normalized);
  clearNewMapGuard();
  return true;
};

let saveTimer = null;
let latestPendingData = null;

const scheduleCloudSave = (data) => {
  if (!getActiveSpace()) return;
  if (isNewMapUnchanged(data)) return;
  latestPendingData = data;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const target = latestPendingData;
    latestPendingData = null;
    if (isNewMapUnchanged(target)) return;
    saveToCloudNow(target).catch((err) => {
      console.error('[takeover] auto save failed:', err);
    });
  }, 300);
};

const baseMethods = {
  getLanguage: function () {
    return localStorage.getItem('SIMPLE_MIND_MAP_LANG') || 'zh';
  },
  saveLanguage: function (lang) {
    try {
      localStorage.setItem('SIMPLE_MIND_MAP_LANG', lang || 'zh');
    } catch (e) {}
  },
  getMindMapConfig: function () {
    const cfg = readJson('SIMPLE_MIND_MAP_CONFIG', {});
    return (cfg && typeof cfg === 'object' && !Array.isArray(cfg)) ? cfg : {};
  },
  saveMindMapConfig: function (config) {
    writeJson('SIMPLE_MIND_MAP_CONFIG', (config && typeof config === 'object') ? config : {});
  },
  getLocalConfig: function () {
    const cfg = readJson('SIMPLE_MIND_MAP_LOCAL_CONFIG', {});
    return (cfg && typeof cfg === 'object' && !Array.isArray(cfg)) ? cfg : {};
  },
  saveLocalConfig: function (config) {
    writeJson('SIMPLE_MIND_MAP_LOCAL_CONFIG', (config && typeof config === 'object') ? config : {});
  },
  getMindMapData: function () {
    const sp = getActiveSpace();
    const prev = readJson(STORAGE_KEY_DATA, null);
    if (!sp) {
      return prev && typeof prev === 'object'
        ? normalizeMindMapData(prev, null)
        : JSON.parse(JSON.stringify(DEFAULT_MIND_MAP_DATA));
    }
    const cloudData = fetchCloudMapSync(getActiveLocalMapId(), sp);
    if (cloudData && typeof cloudData === 'object') {
      return normalizeMindMapData(cloudData, prev);
    }
    return JSON.parse(JSON.stringify(DEFAULT_MIND_MAP_DATA));
  },
  saveMindMapData: function (patchOrData) {
    if (!patchOrData || typeof patchOrData !== 'object') return;
    const prev = readJson(STORAGE_KEY_DATA, null);
    const normalized = normalizeMindMapData(patchOrData, prev);
    writeJson(STORAGE_KEY_DATA, normalized);
    scheduleCloudSave(normalized);
  }
};

window.takeOverAppMethods = new Proxy(baseMethods, {
  get(target, prop, receiver) {
    if (prop in target) {
      return Reflect.get(target, prop, receiver);
    }
    if (typeof prop === 'string') {
      if (prop.startsWith('get')) {
        return function () {
          const val = readJson('TAKEOVER_' + prop, {});
          return (val && typeof val === 'object' && !Array.isArray(val)) ? val : {};
        };
      }
      if (prop.startsWith('save') || prop.startsWith('set')) {
        return function (val) {
          writeJson('TAKEOVER_' + prop, val);
        };
      }
    }
    return undefined;
  }
});

const switchToSpace = async (newSpace) => {
  const sp = normalizeSpace(newSpace);
  if (!sp) {
    window.alert('只能输入或选择 A、B、C、D、E 中的一个空间');
    return false;
  }
  clearNewMapGuard();
  setActiveSpace(sp);

  let targetData = JSON.parse(JSON.stringify(DEFAULT_MIND_MAP_DATA));
  let resolvedLocalId = 'default';
  let resolvedTitle = '中心主题';
  let foundExisting = false;

  try {
    const listResp = await fetch('/api/maps?space=' + encodeURIComponent(sp) + '&t=' + Date.now());
    if (listResp.ok) {
      const listJson = await listResp.json();
      const first = Array.isArray(listJson.maps) && listJson.maps[0];
      if (first && first.id) {
        resolvedLocalId = toLocalMapId(sp, first.id);
        const detailResp = await fetch('/api/maps/' + encodeURIComponent(toFullMapId(sp, resolvedLocalId)) + '?t=' + Date.now());
        if (detailResp.ok) {
          const detail = await detailResp.json();
          if (detail && detail.content) {
            foundExisting = true;
            targetData = normalizeMindMapData(detail.content, null);
            const backendTitle = stripHtml(detail.title || first.title || '');
            const rootText = stripHtml(targetData && targetData.root && targetData.root.data && targetData.root.data.text || '');
            resolvedTitle = backendTitle || rootText || '中心主题';
          }
        }
      }
    }
  } catch (e) {}

  setActiveLocalMapId(resolvedLocalId);
  setActiveMapTitle(resolvedTitle);

  if (!foundExisting) {
    try {
      await saveToCloudNow(targetData, '中心主题', 'default', sp);
    } catch (e) {}
  }

  writeJson(STORAGE_KEY_DATA, targetData);
  writeJson(STORAGE_KEY_CLOUD, targetData);

  const modal = document.getElementById('mindmap-space-modal');
  if (modal) modal.remove();

  if (!applyDataToLiveInstance(targetData)) {
    window.location.reload();
  }
  return true;
};

const openSpaceModal = (allowCancel = true) => {
  const existing = document.getElementById('mindmap-space-modal');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'mindmap-space-modal';
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:100001',
    'background:rgba(0,0,0,0.55)',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'font-family:sans-serif'
  ].join(';');

  const panel = document.createElement('div');
  panel.style.cssText = [
    'width:400px',
    'max-width:92vw',
    'background:#fff',
    'border-radius:10px',
    'padding:20px',
    'box-shadow:0 14px 36px rgba(0,0,0,0.24)'
  ].join(';');

  const title = document.createElement('div');
  title.textContent = '选择或输入空间（A - E）';
  title.style.cssText = 'font-size:16px;font-weight:600;color:#1f1f1f;margin-bottom:8px;';

  const desc = document.createElement('div');
  desc.textContent = '请选择下方空间或输入 A、B、C、D、E 其中一个字母进入该空间导图库：';
  desc.style.cssText = 'font-size:13px;color:#666;margin-bottom:14px;';

  const currentSp = getActiveSpace();
  const chipsWrap = document.createElement('div');
  chipsWrap.style.cssText = 'display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:14px;';

  VALID_SPACES.forEach((sp) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = sp;
    const active = sp === currentSp;
    chip.style.cssText = [
      'padding:10px 0',
      'font-size:15px',
      'font-weight:600',
      'border-radius:8px',
      'cursor:pointer',
      'border:1px solid ' + (active ? '#1677ff' : '#d9d9d9'),
      'background:' + (active ? '#1677ff' : '#fafafa'),
      'color:' + (active ? '#fff' : '#222')
    ].join(';');
    chip.onclick = () => switchToSpace(sp);
    chipsWrap.appendChild(chip);
  });

  const inputRow = document.createElement('div');
  inputRow.style.cssText = 'display:flex;gap:8px;';

  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 1;
  input.placeholder = '输入 A / B / C / D / E';
  input.value = currentSp || '';
  input.style.cssText = [
    'flex:1',
    'padding:8px 10px',
    'font-size:14px',
    'border:1px solid #d9d9d9',
    'border-radius:6px',
    'text-transform:uppercase'
  ].join(';');

  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.textContent = '进入空间';
  confirmBtn.style.cssText = [
    'padding:8px 14px',
    'font-size:13px',
    'border-radius:6px',
    'border:1px solid #1677ff',
    'background:#1677ff',
    'color:#fff',
    'cursor:pointer'
  ].join(';');
  confirmBtn.onclick = () => switchToSpace(input.value);

  input.onkeydown = (e) => {
    if (e.key === 'Enter') switchToSpace(input.value);
  };

  inputRow.appendChild(input);
  inputRow.appendChild(confirmBtn);

  panel.appendChild(title);
  panel.appendChild(desc);
  panel.appendChild(chipsWrap);
  panel.appendChild(inputRow);

  if (allowCancel && currentSp) {
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.textContent = '取消';
    cancelBtn.style.cssText = 'margin-top:10px;width:100%;padding:6px;font-size:12px;border:none;background:transparent;color:#888;cursor:pointer;';
    cancelBtn.onclick = () => overlay.remove();
    panel.appendChild(cancelBtn);
  }

  overlay.appendChild(panel);
  document.body.appendChild(overlay);
  setTimeout(() => input.focus(), 20);
};

const promptSaveCurrentMap = async () => {
  const sp = getActiveSpace();
  if (!sp) {
    openSpaceModal(false);
    return false;
  }
  const currentData = getLiveMindMapData();
  if (isNewMapUnchanged(currentData)) {
    window.alert('当前为新建导图且没有任何内容变更，不能保存。请先修改或添加节点后再保存。');
    return false;
  }

  const isNew = localStorage.getItem(STORAGE_KEY_IS_NEW_MAP) === '1';
  const currentLocalId = getActiveLocalMapId();
  const suggestedName = isNew ? '' : (getActiveMapTitle() || extractTitle(currentData));
  const inputName = window.prompt('请输入要保存到空间 ' + sp + ' 的思维导图名称（同空间不可重名）：', suggestedName);
  if (inputName === null) {
    return false;
  }
  const finalName = stripHtml(inputName);
  if (!finalName) {
    window.alert('导图名称不能为空。');
    return false;
  }

  const saved = await saveToCloudNow(currentData, finalName, currentLocalId, sp, {
    checkDuplicateTitle: true,
    excludeLocalId: isNew ? '' : currentLocalId
  });
  if (!saved) {
    return false;
  }
  window.alert('已保存到空间 ' + sp + '：「' + finalName + '」');
  return true;
};

const createNewMindMap = async () => {
  const sp = getActiveSpace();
  if (!sp) {
    openSpaceModal(false);
    return;
  }
  const currentData = getLiveMindMapData();
  if (!isNewMapUnchanged(currentData)) {
    const shouldSave = window.confirm('是否先保存当前的思维导图？\n点击「确定」先保存当前图，点击「取消」直接新建空白导图。');
    if (shouldSave) {
      const saved = await promptSaveCurrentMap();
      if (!saved) {
        return;
      }
    }
  }
  const newLocalId = 'map_' + Date.now();
  const freshData = JSON.parse(JSON.stringify(DEFAULT_MIND_MAP_DATA));
  setActiveLocalMapId(newLocalId);
  setActiveMapTitle('');
  writeJson(STORAGE_KEY_DATA, freshData);
  writeJson(STORAGE_KEY_CLOUD, freshData);
  markNewMapBaseline(freshData);

  if (!applyDataToLiveInstance(freshData)) {
    window.location.reload();
  }
};

const openCloudMapById = async (localMapId) => {
  const sp = getActiveSpace();
  if (!sp) {
    openSpaceModal(false);
    return;
  }
  clearNewMapGuard();
  const fullId = toFullMapId(sp, localMapId);
  const resp = await fetch('/api/maps/' + encodeURIComponent(fullId) + '?t=' + Date.now());
  if (!resp.ok) {
    throw new Error('加载失败（HTTP ' + resp.status + '）');
  }
  const detail = await resp.json();
  const normalized = normalizeMindMapData(detail.content, null);
  setActiveLocalMapId(localMapId);
  setActiveMapTitle(detail.title || extractTitle(normalized));
  writeJson(STORAGE_KEY_DATA, normalized);
  writeJson(STORAGE_KEY_CLOUD, normalized);

  const modal = document.getElementById('mindmap-cloud-list-modal');
  if (modal) modal.remove();

  if (!applyDataToLiveInstance(normalized)) {
    window.location.reload();
  }
};

const deleteCloudMapById = async (localMapId, title) => {
  const sp = getActiveSpace();
  if (!sp) return false;
  const ok = window.confirm('确定要删除空间 ' + sp + ' 下的导图「' + (title || localMapId) + '」吗？此操作不可恢复。');
  if (!ok) return false;

  const fullId = toFullMapId(sp, localMapId);
  const resp = await fetch('/api/maps/' + encodeURIComponent(fullId), {
    method: 'DELETE'
  });
  if (!resp.ok) {
    throw new Error('删除失败（HTTP ' + resp.status + '）');
  }

  if (getActiveLocalMapId() === toLocalMapId(sp, localMapId)) {
    const listResp = await fetch('/api/maps?space=' + encodeURIComponent(sp) + '&t=' + Date.now());
    const listJson = listResp.ok ? await listResp.json() : { maps: [] };
    const rest = Array.isArray(listJson.maps) ? listJson.maps : [];
    if (rest.length > 0) {
      await openCloudMapById(rest[0].id);
    } else {
      const freshData = JSON.parse(JSON.stringify(DEFAULT_MIND_MAP_DATA));
      setActiveLocalMapId('default');
      setActiveMapTitle('中心主题');
      await saveToCloudNow(freshData, '中心主题', 'default', sp);
      if (!applyDataToLiveInstance(freshData)) {
        window.location.reload();
      }
    }
  }
  return true;
};

const formatUpdatedTime = (ts) => {
  if (!ts) return '';
  const d = new Date(Number(ts));
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('zh-CN', { hour12: false });
};

const openCloudMapListModal = async () => {
  const sp = getActiveSpace();
  if (!sp) {
    openSpaceModal(false);
    return;
  }

  const existing = document.getElementById('mindmap-cloud-list-modal');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'mindmap-cloud-list-modal';
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:100000',
    'background:rgba(0,0,0,0.45)',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'font-family:sans-serif'
  ].join(';');

  const panel = document.createElement('div');
  panel.style.cssText = [
    'width:480px',
    'max-width:92vw',
    'max-height:75vh',
    'background:#fff',
    'border-radius:10px',
    'box-shadow:0 12px 32px rgba(0,0,0,0.2)',
    'display:flex',
    'flex-direction:column',
    'overflow:hidden'
  ].join(';');

  const header = document.createElement('div');
  header.style.cssText = [
    'padding:14px 18px',
    'border-bottom:1px solid #f0f0f0',
    'display:flex',
    'align-items:center',
    'justify-content:space-between',
    'font-weight:600',
    'font-size:15px',
    'color:#1f1f1f'
  ].join(';');

  const titleEl = document.createElement('span');
  titleEl.textContent = '空间 ' + sp + ' - 云端思维导图列表';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  closeBtn.style.cssText = [
    'border:none',
    'background:transparent',
    'font-size:20px',
    'line-height:1',
    'cursor:pointer',
    'color:#666',
    'padding:2px 6px'
  ].join(';');
  closeBtn.onclick = () => overlay.remove();

  header.appendChild(titleEl);
  header.appendChild(closeBtn);

  const body = document.createElement('div');
  body.style.cssText = 'padding:12px 18px;overflow-y:auto;flex:1;';

  panel.appendChild(header);
  panel.appendChild(body);
  overlay.appendChild(panel);
  overlay.onclick = (e) => {
    if (e.target === overlay) overlay.remove();
  };
  document.body.appendChild(overlay);

  const renderList = async () => {
    body.innerHTML = '<div style="padding:20px 0;text-align:center;color:#888;font-size:13px;">正在加载空间 ' + sp + ' 导图列表...</div>';
    try {
      const resp = await fetch('/api/maps?space=' + encodeURIComponent(sp) + '&t=' + Date.now());
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      const list = Array.isArray(data.maps) ? data.maps : [];
      const activeId = getActiveLocalMapId();

      if (!list.length) {
        body.innerHTML = '<div style="padding:24px 0;text-align:center;color:#888;font-size:13px;">空间 ' + sp + ' 暂无已保存的思维导图</div>';
        return;
      }

      body.innerHTML = '';
      list.forEach((item) => {
        const row = document.createElement('div');
        const isCurrent = item.id === activeId;
        row.style.cssText = [
          'padding:10px 12px',
          'margin-bottom:8px',
          'border-radius:8px',
          'border:1px solid ' + (isCurrent ? '#1677ff' : '#e8e8e8'),
          'background:' + (isCurrent ? '#f0f7ff' : '#fafafa'),
          'display:flex',
          'align-items:center',
          'justify-content:space-between',
          'gap:10px'
        ].join(';');

        const info = document.createElement('div');
        info.style.cssText = 'min-width:0;flex:1;';

        const nameLine = document.createElement('div');
        nameLine.style.cssText = 'font-size:14px;font-weight:500;color:#222;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
        nameLine.textContent = (item.title || '未命名脑图') + (isCurrent ? '（当前）' : '');

        const metaLine = document.createElement('div');
        metaLine.style.cssText = 'font-size:12px;color:#888;margin-top:3px;';
        const timeStr = formatUpdatedTime(item.updated_at);
        metaLine.textContent = 'ID: ' + item.id + (timeStr ? ' · ' + timeStr : '');

        info.appendChild(nameLine);
        info.appendChild(metaLine);

        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex;gap:6px;flex-shrink:0;';

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.textContent = '打开编辑';
        openBtn.style.cssText = [
          'padding:5px 10px',
          'font-size:12px',
          'border-radius:6px',
          'cursor:pointer',
          'border:1px solid #1677ff',
          'background:#1677ff',
          'color:#fff'
        ].join(';');
        openBtn.onclick = async () => {
          openBtn.disabled = true;
          openBtn.textContent = '加载中...';
          try {
            await openCloudMapById(item.id);
          } catch (err) {
            openBtn.disabled = false;
            openBtn.textContent = '打开编辑';
            window.alert('打开失败：' + err.message);
          }
        };

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.textContent = '删除';
        delBtn.style.cssText = [
          'padding:5px 10px',
          'font-size:12px',
          'border-radius:6px',
          'cursor:pointer',
          'border:1px solid #ff4d4f',
          'background:#fff',
          'color:#ff4d4f'
        ].join(';');
        delBtn.onclick = async () => {
          try {
            const deleted = await deleteCloudMapById(item.id, item.title);
            if (deleted) await renderList();
          } catch (err) {
            window.alert('删除失败：' + err.message);
          }
        };

        actions.appendChild(openBtn);
        actions.appendChild(delBtn);
        row.appendChild(info);
        row.appendChild(actions);
        body.appendChild(row);
      });
    } catch (err) {
      body.innerHTML = '<div style="padding:20px 0;text-align:center;color:#cf1322;font-size:13px;">获取云端列表失败：' + stripHtml(err.message) + '</div>';
    }
  };

  await renderList();
};

const updateToolbarSpaceLabel = (sp) => {
  const spaceBtn = document.getElementById('mindmap-space-switch-btn');
  if (spaceBtn) {
    spaceBtn.textContent = '空间: ' + (sp || '未选');
  }
};

const mountActionToolbar = () => {
  if (!document.getElementById('mindmap-cloud-toolbar')) {
    const bar = document.createElement('div');
    bar.id = 'mindmap-cloud-toolbar';
    bar.style.cssText = [
      'position:fixed',
      'right:16px',
      'bottom:16px',
      'z-index:99999',
      'display:flex',
      'gap:8px',
      'padding:8px 10px',
      'background:rgba(255,255,255,0.95)',
      'border:1px solid #d9d9d9',
      'border-radius:8px',
      'box-shadow:0 4px 14px rgba(0,0,0,0.12)',
      'font-family:sans-serif'
    ].join(';');

    const btnStyle = [
      'padding:6px 12px',
      'font-size:13px',
      'border-radius:6px',
      'cursor:pointer',
      'border:1px solid #1677ff',
      'transition:all 0.15s ease'
    ].join(';');

    const spaceBtn = document.createElement('button');
    spaceBtn.id = 'mindmap-space-switch-btn';
    spaceBtn.type = 'button';
    spaceBtn.textContent = '空间: ' + (getActiveSpace() || '未选');
    spaceBtn.style.cssText = btnStyle + ';background:#f0f7ff;color:#1677ff;font-weight:600;';
    spaceBtn.onclick = () => openSpaceModal(true);

    const listBtn = document.createElement('button');
    listBtn.type = 'button';
    listBtn.textContent = '云端列表';
    listBtn.style.cssText = btnStyle + ';background:#fff;color:#1677ff;';
    listBtn.onclick = () => openCloudMapListModal();

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.textContent = '保存导图';
    saveBtn.style.cssText = btnStyle + ';background:#1677ff;color:#fff;';
    saveBtn.onclick = async () => {
      try {
        await promptSaveCurrentMap();
      } catch (err) {
        window.alert('保存失败：' + err.message);
      }
    };

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.textContent = '新建导图';
    newBtn.style.cssText = btnStyle + ';background:#fff;color:#1677ff;';
    newBtn.onclick = async () => {
      try {
        await createNewMindMap();
      } catch (err) {
        window.alert('新建失败：' + err.message);
      }
    };

    bar.appendChild(spaceBtn);
    bar.appendChild(listBtn);
    bar.appendChild(saveBtn);
    bar.appendChild(newBtn);
    document.body.appendChild(bar);
  }

  if (!getActiveSpace()) {
    openSpaceModal(false);
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountActionToolbar);
} else {
  mountActionToolbar();
}
