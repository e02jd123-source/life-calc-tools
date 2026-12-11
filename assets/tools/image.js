/* 이미지 변환·압축 (100% 브라우저 로컬 처리) */
(function () {
  'use strict';
  var $ = UI.$;
  var MAX_BYTES = 25 * 1024 * 1024;
  var items = [];
  var seq = 0;
  var queue = Promise.resolve();
  var lastSettingsKey = '';

  var dropzone = $('#dropzone');
  var fileInput = $('#fileInput');
  var listEl = $('#fileList');
  var formatSelect = $('#formatSelect');
  var qualityRange = $('#qualityRange');
  var qualityValue = $('#qualityValue');
  var qualityHint = $('#qualityHint');
  var maxWidthEl = $('#maxWidth');

  var MIME_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  function webpSupported() {
    try {
      var c = document.createElement('canvas');
      c.width = c.height = 1;
      return c.toDataURL('image/webp').indexOf('data:image/webp') === 0;
    } catch (e) { return false; }
  }
  var HAS_WEBP = webpSupported();
  if (!HAS_WEBP) {
    var opt = formatSelect.querySelector('option[value="image/webp"]');
    if (opt) { opt.disabled = true; opt.textContent = 'WebP (이 브라우저 미지원)'; }
  }

  function currentSettings() {
    var mime = formatSelect.value;
    var q = Number(qualityRange.value) / 100;
    var maxW = Number(maxWidthEl.value);
    if (!isFinite(maxW) || maxW < 0) maxW = 0;
    return { mime: mime, quality: q, maxWidth: Math.round(maxW) };
  }

  function settingsKey() {
    var s = currentSettings();
    return s.mime + '|' + s.quality + '|' + s.maxWidth;
  }

  /** 설정이 실제로 바뀌었을 때만 재변환 (포커스 이동으로 생기는 중복 change 이벤트 무시) */
  function maybeReprocess() {
    var key = settingsKey();
    if (key === lastSettingsKey || !items.length) return;
    lastSettingsKey = key;
    processAll();
  }

  function updateQualityUI() {
    qualityValue.textContent = qualityRange.value + '%';
    var mime = formatSelect.value;
    var lossy = mime !== 'image/png';
    qualityRange.disabled = !lossy;
    qualityHint.textContent = lossy
      ? 'JPG·WebP에 적용됩니다. 낮을수록 용량이 줄어듭니다.'
      : 'PNG는 무손실 압축이라 품질 설정이 적용되지 않습니다.';
  }

  function decode(file) {
    return new Promise(function (resolve, reject) {
      if (window.createImageBitmap) {
        createImageBitmap(file, { imageOrientation: 'from-image' })
          .then(resolve)
          .catch(function () { decodeWithImg(file, resolve, reject); });
      } else {
        decodeWithImg(file, resolve, reject);
      }
    });
  }

  function decodeWithImg(file, resolve, reject) {
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      reject(new Error('이미지를 열 수 없습니다. HEIC 등 브라우저가 지원하지 않는 형식일 수 있습니다.'));
    };
    img.src = url;
  }

  function toBlob(canvas, mime, quality) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (blob) resolve(blob);
          else reject(new Error('변환에 실패했습니다.'));
        }, mime, quality);
      } else {
        try {
          var dataUrl = canvas.toDataURL(mime, quality);
          var bin = atob(dataUrl.split(',')[1]);
          var arr = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          resolve(new Blob([arr], { type: mime }));
        } catch (e) { reject(e); }
      }
    });
  }

  function renderCanvas(src, settings) {
    var w = src.width || src.naturalWidth;
    var h = src.height || src.naturalHeight;
    var scale = settings.maxWidth > 0 ? Math.min(1, settings.maxWidth / w) : 1;
    var cw = Math.max(1, Math.round(w * scale));
    var ch = Math.max(1, Math.round(h * scale));
    var canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    var ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('이 브라우저에서는 Canvas를 사용할 수 없습니다.');
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    if (settings.mime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cw, ch);
    }
    ctx.drawImage(src, 0, 0, cw, ch);
    return { canvas: canvas, width: cw, height: ch };
  }

  async function processItem(item) {
    var settings = currentSettings();
    item.status = 'working';
    item.error = null;
    // 이전 결과는 새 변환이 끝날 때까지 유지 (다운로드 버튼이 사라지지 않도록)
    render();
    var src = null;
    try {
      src = await decode(item.file);
      var drawn = renderCanvas(src, settings);
      var blob = await toBlob(drawn.canvas, settings.mime, settings.quality);
      item.outBlob = blob;
      item.outSize = blob.size;
      item.outW = drawn.width;
      item.outH = drawn.height;
      item.outMime = settings.mime;
      item.status = 'done';
    } catch (err) {
      item.status = 'error';
      item.error = err && err.message ? err.message : '변환에 실패했습니다.';
    } finally {
      if (src && typeof src.close === 'function') src.close();
      if (item.status === 'working') item.status = 'done';
      render();
    }
  }

  function processAll() {
    var snapshot = items.slice();
    queue = queue.then(async function () {
      for (var i = 0; i < snapshot.length; i++) {
        if (items.indexOf(snapshot[i]) === -1) continue; // 목록에서 삭제된 항목은 건너뜀
        await processItem(snapshot[i]);
      }
    }).catch(function (e) { console.error(e); });
    return queue;
  }

  function addFiles(fileList) {
    var added = 0;
    Array.prototype.forEach.call(fileList, function (file) {
      if (!file.type || file.type.indexOf('image/') !== 0) {
        UI.toast(file.name + ' — 이미지 파일이 아닙니다.');
        return;
      }
      if (file.size > MAX_BYTES) {
        UI.toast(file.name + ' — 25MB를 넘어 추가하지 않았습니다.');
        return;
      }
      items.push({
        id: ++seq,
        file: file,
        name: file.name,
        origSize: file.size,
        thumbUrl: URL.createObjectURL(file),
        status: 'waiting',
        error: null,
        outBlob: null,
        outSize: 0,
        outW: 0,
        outH: 0,
        outMime: ''
      });
      added++;
    });
    if (added) {
      render();
      lastSettingsKey = settingsKey();
      processAll();
    }
    fileInput.value = '';
  }

  function removeItem(item) {
    var idx = items.indexOf(item);
    if (idx >= 0) items.splice(idx, 1);
    if (item.el && item.el.parentNode) item.el.parentNode.removeChild(item.el);
    if (item.thumbUrl) URL.revokeObjectURL(item.thumbUrl);
    render();
  }

  function downloadName(item) {
    var ext = MIME_EXT[item.outMime] || 'jpg';
    return Core.safeFilename(item.name, ext).replace(/\.([a-z0-9]+)$/, '-min.$1');
  }

  /** 항목 DOM은 한 번만 만들고, 이후에는 내용만 갱신한다(클릭이 re-render에 먹히지 않도록). */
  function buildItemEl(item) {
    var li = document.createElement('li');
    li.className = 'file-item';

    var img = document.createElement('img');
    img.className = 'thumb';
    img.src = item.thumbUrl;
    img.alt = '';
    li.appendChild(img);

    var meta = document.createElement('div');
    meta.className = 'meta';
    var name = document.createElement('span');
    name.className = 'name';
    name.textContent = item.name;
    name.title = item.name;
    var sub = document.createElement('span');
    sub.className = 'sub';
    meta.appendChild(name);
    meta.appendChild(sub);
    li.appendChild(meta);

    var actions = document.createElement('div');
    actions.className = 'actions';

    var dl = document.createElement('button');
    dl.type = 'button';
    dl.className = 'btn btn-sm btn-primary';
    dl.textContent = '다운로드';
    dl.hidden = true;
    dl.addEventListener('click', function () {
      if (item.outBlob) UI.downloadBlob(item.outBlob, downloadName(item));
    });
    actions.appendChild(dl);

    var rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'btn btn-sm btn-ghost';
    rm.textContent = '삭제';
    rm.setAttribute('aria-label', item.name + ' 삭제');
    rm.addEventListener('click', function () { removeItem(item); });
    actions.appendChild(rm);

    li.appendChild(actions);
    li._refs = { name: name, sub: sub, dl: dl };
    item.el = li;
    return li;
  }

  function render() {
    // 삭제된 항목의 DOM 정리
    Array.prototype.slice.call(listEl.children).forEach(function (child) {
      var alive = items.some(function (it) { return it.el === child; });
      if (!alive) listEl.removeChild(child);
    });

    items.forEach(function (item, idx) {
      var li = item.el || buildItemEl(item);
      if (listEl.children[idx] !== li) {
        listEl.insertBefore(li, listEl.children[idx] || null);
      }
      var r = li._refs;
      r.name.textContent = item.name;
      r.name.title = item.name;

      if (item.status === 'working' || item.status === 'waiting') {
        r.sub.textContent = Core.formatBytes(item.origSize) + ' · 변환 중…' +
          (item.outBlob ? ' (이전 결과 ' + Core.formatBytes(item.outSize) + ')' : '');
        r.sub.style.color = '';
      } else if (item.status === 'error') {
        r.sub.textContent = '⚠ ' + item.error;
        r.sub.style.color = 'var(--danger)';
      } else {
        var saved = item.origSize > 0 ? Math.round((1 - item.outSize / item.origSize) * 100) : 0;
        var savedText = saved > 0 ? saved + '% 감소' : (saved < 0 ? Math.abs(saved) + '% 증가' : '용량 동일');
        r.sub.textContent = Core.formatBytes(item.origSize) + ' → ' + Core.formatBytes(item.outSize) +
          ' · ' + item.outW + '×' + item.outH + 'px · ' + savedText;
        r.sub.style.color = '';
      }
      r.dl.hidden = !item.outBlob;
    });
  }

  /* ---------- 이벤트 ---------- */
  dropzone.addEventListener('click', function () { fileInput.click(); });
  dropzone.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener('change', function () { addFiles(fileInput.files); });

  ['dragenter', 'dragover'].forEach(function (evt) {
    dropzone.addEventListener(evt, function (e) {
      e.preventDefault();
      dropzone.classList.add('is-over');
    });
  });
  ['dragleave', 'drop'].forEach(function (evt) {
    dropzone.addEventListener(evt, function (e) {
      e.preventDefault();
      dropzone.classList.remove('is-over');
    });
  });
  dropzone.addEventListener('drop', function (e) {
    if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
  });

  formatSelect.addEventListener('change', function () {
    updateQualityUI();
    maybeReprocess();
  });
  qualityRange.addEventListener('input', function () {
    qualityValue.textContent = qualityRange.value + '%';
  });
  qualityRange.addEventListener('change', maybeReprocess);
  maxWidthEl.addEventListener('change', maybeReprocess);

  $('#convertAll').addEventListener('click', function () {
    if (!items.length) { UI.toast('먼저 이미지를 추가해 주세요.'); return; }
    lastSettingsKey = settingsKey();
    processAll();
    UI.toast('현재 설정으로 다시 변환합니다.');
  });

  $('#clearAll').addEventListener('click', function () {
    if (!items.length) return;
    items.forEach(function (it) { if (it.thumbUrl) URL.revokeObjectURL(it.thumbUrl); });
    items = [];
    render();
    UI.toast('목록을 비웠습니다.');
  });

  updateQualityUI();
  render();
})();
