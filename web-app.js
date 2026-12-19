(() => {
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  document.getElementById('install-help').hidden = Boolean(installed);
  const installButton = document.getElementById('install-app');
  let installPrompt;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
  });
  installButton.addEventListener('click', async () => {
    const prompt = installPrompt;
    if (!prompt) return;
    installPrompt = null;
    installButton.hidden = true;
    await prompt.prompt();
  });
  window.addEventListener('appinstalled', () => {
    document.getElementById('install-help').hidden = true;
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

  const prefix = 'dessert-run-';
  const format = 'dessert-run-save-v1';
  const numbers = ['best', 'candy', 'easy-best-meters', 'eggs', 'equipped', 'halloween-eggs', 'pet'];
  const strings = ['dress', 'friend-id', 'nickname', 'player-id', 'reward-title',
    'nyang-pet-recovery-v2', 'nyang-recovery-202612-v1'];
  const arrays = ['friends', 'gift-sent', 'gift-used', 'hero-quick-slots-v1', 'house',
    'owned', 'pet-quick-slots-v1', 'ranking', 'resource-gift-sent', 'resource-gift-used',
    'shop-owned', 'shop-unequipped', 'unlocked-pets'];
  const objects = ['christmas-2026-v1', 'house-positions', 'missions', 'stage-rewards'];
  const keys = [...numbers, ...strings, ...arrays, ...objects];
  const fileInput = document.getElementById('save-file');
  const status = document.getElementById('transfer-status');

  function snapshot() {
    const values = {};
    for (const key of keys) {
      const value = storage.getItem(prefix + key);
      if (value !== null) values[key] = value;
    }
    return values;
  }

  document.getElementById('export-save').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ format, values: snapshot() })], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dessert-run-backup.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    status.textContent = '파일을 저장하고 새 앱에서 불러와 줘.';
  });

  function validValue(key, raw) {
    if (typeof raw !== 'string') return false;
    if (numbers.includes(key)) return /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw));
    if (strings.includes(key)) {
      if (key === 'nickname') return raw.length <= 12;
      return /^[\w.-]{0,128}$/.test(raw);
    }
    const value = JSON.parse(raw);
    if (arrays.includes(key)) {
      if (!Array.isArray(value)) return false;
      if (key === 'ranking') return value.every(run => run && typeof run.name === 'string' &&
        Number.isSafeInteger(run.meters) && Number.isSafeInteger(run.score));
      if (key === 'friends') return value.every(friend => friend && typeof friend.name === 'string' &&
        typeof friend.id === 'string' && /^f[a-z0-9]+$/.test(friend.id));
      return value.every(entry => entry === null || Number.isSafeInteger(entry) ||
        (typeof entry === 'string' && /^[\w.-]+$/.test(entry)));
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    if (key === 'missions') return typeof value.date === 'string' && Array.isArray(value.claimed) &&
      value.claimed.every(Number.isSafeInteger) && ['meters','runs','jellies'].every(k => Number.isFinite(value[k]));
    if (key === 'christmas-2026-v1') return Number.isSafeInteger(value.wins) &&
      Array.isArray(value.characters) && value.characters.every(Number.isSafeInteger);
    return Object.entries(value).every(([k,v]) => /^[\w:-]+$/.test(k) &&
      (typeof v === 'boolean' || Number.isSafeInteger(v)));
  }

  function replaceSave(values) {
    for (const key of keys) {
      if (Object.hasOwn(values, key)) localStorage.setItem(prefix + key, values[key]);
      else localStorage.removeItem(prefix + key);
    }
  }

  document.getElementById('import-save').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    try {
      if (file.size > 16 * 1024 * 1024) throw Error();
      const { format: version, values } = JSON.parse(await file.text());
      if (version !== format || !values || typeof values !== 'object' || Array.isArray(values) ||
          !Object.keys(values).length || !Object.entries(values).every(([key,raw]) =>
            keys.includes(key) && validValue(key,raw))) throw Error();
      if (!confirm('백업 파일의 기록으로 이 앱의 현재 게임 기록을 교체할까?')) return;
      const old = snapshot();
      try {
        replaceSave(values);
      } catch {
        replaceSave(old);
        throw Error();
      }
      window.restoringDessertSave = true;
      location.reload();
    } catch {
      status.textContent = '불러오지 못했어. 디저트런에서 저장한 백업 파일과 기기 저장 공간을 확인해 줘.';
    }
  });
})();
