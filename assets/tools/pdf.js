/* PDF 합치기·페이지 추출 (pdf-lib, 100% 브라우저 로컬 처리) */
(function () {
  'use strict';
  var $ = UI.$;
  var MAX_BYTES = 50 * 1024 * 1024;
  var hasLib = !!(window.PDFLib && window.PDFLib.PDFDocument);
  var mergeItems = [];
  var extractState = { file: null, bytes: null, pageCount: 0, busy: false };
  var busy = false;

  function readBytes(file) {
    if (file.arrayBuffer) return file.arrayBuffer().then(function (b) { return new Uint8Array(b); });
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(new Uint8Array(fr.result)); };
      fr.onerror = function () { reject(new Error('파일을 읽지 못했습니다.')); };
      fr.readAsArrayBuffer(file);
    });
  }

  function friendlyError(err) {
    var msg = err && err.message ? String(err.message) : String(err);
    if (/encrypt/i.test(msg)) return '암호가 걸린 PDF입니다. 암호를 해제한 사본으로 다시 시도해 주세요.';
    if (/Invalid PDF|Failed to parse|No PDF header/i.test(msg)) return 'PDF 파일을 읽지 못했습니다. 파일이 손상되었는지 확인해 주세요.';
    if (/memory|allocation/i.test(msg)) return '파일이 너무 커서 처리하지 못했습니다. 페이지를 나눈 뒤 시도해 주세요.';
    return msg;
  }

  function todayStamp() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return '' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  /* ================= 합치기 ================= */

  function renderMerge() {
    var list = $('#mergeList');
    list.textContent = '';
    mergeItems.forEach(function (item, idx) {
      var li = document.createElement('li');
      li.className = 'file-item';

      var icon = document.createElement('div');
      icon.className = 'thumb';
      icon.style.display = 'grid';
      icon.style.placeItems = 'center';
      icon.style.fontSize = '22px';
      icon.textContent = '📄';
      li.appendChild(icon);

      var meta = document.createElement('div');
      meta.className = 'meta';
      var name = document.createElement('span');
      name.className = 'name';
      name.textContent = item.name;
      name.title = item.name;
      var sub = document.createElement('span');
      sub.className = 'sub';
      if (item.error) {
        sub.textContent = '⚠ ' + item.error;
        sub.style.color = 'var(--danger)';
      } else if (item.pageCount == null) {
        sub.textContent = Core.formatBytes(item.size) + ' · 확인 중…';
      } else {
        sub.textContent = Core.formatBytes(item.size) + ' · ' + item.pageCount + '쪽';
      }
      meta.appendChild(name);
      meta.appendChild(sub);
      li.appendChild(meta);

      var actions = document.createElement('div');
      actions.className = 'actions';

      var up = document.createElement('button');
      up.type = 'button'; up.className = 'btn btn-sm'; up.textContent = '↑';
      up.setAttribute('aria-label', item.name + ' 위로');
      up.disabled = idx === 0;
      up.addEventListener('click', function () {
        var t = mergeItems[idx - 1]; mergeItems[idx - 1] = mergeItems[idx]; mergeItems[idx] = t;
        renderMerge();
      });

      var down = document.createElement('button');
      down.type = 'button'; down.className = 'btn btn-sm'; down.textContent = '↓';
      down.setAttribute('aria-label', item.name + ' 아래로');
      down.disabled = idx === mergeItems.length - 1;
      down.addEventListener('click', function () {
        var t = mergeItems[idx + 1]; mergeItems[idx + 1] = mergeItems[idx]; mergeItems[idx] = t;
        renderMerge();
      });

      var rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'btn btn-sm btn-ghost'; rm.textContent = '삭제';
      rm.setAttribute('aria-label', item.name + ' 삭제');
      rm.addEventListener('click', function () {
        mergeItems.splice(idx, 1);
        renderMerge();
      });

      actions.appendChild(up); actions.appendChild(down); actions.appendChild(rm);
      li.appendChild(actions);
      list.appendChild(li);
    });
  }

  async function addMergeFiles(fileList) {
    var added = 0;
    for (var i = 0; i < fileList.length; i++) {
      var file = fileList[i];
      var isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      if (!isPdf) { UI.toast(file.name + ' — PDF 파일이 아닙니다.'); continue; }
      if (file.size > MAX_BYTES) { UI.toast(file.name + ' — 50MB를 넘어 추가하지 않았습니다.'); continue; }
      var item = { file: file, name: file.name, size: file.size, bytes: null, pageCount: null, error: null };
      mergeItems.push(item);
      added++;
      renderMerge();
      if (!hasLib) continue;
      try {
        var bytes = await readBytes(file);
        var doc = await window.PDFLib.PDFDocument.load(bytes);
        item.bytes = bytes;
        item.pageCount = doc.getPageCount();
      } catch (err) {
        item.error = friendlyError(err);
      }
      renderMerge();
    }
    if (added) UI.toast(added + '개 파일을 추가했습니다.');
    $('#mergeInput').value = '';
  }

  async function doMerge() {
    if (busy) return;
    var status = $('#mergeStatus');
    if (!hasLib) {
      status.textContent = 'PDF 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인하거나, PDF 뷰어의 ‘인쇄 → PDF로 저장’을 이용해 주세요.';
      return;
    }
    var usable = mergeItems.filter(function (it) { return it.bytes && it.pageCount; });
    if (!usable.length) { status.textContent = '합칠 PDF를 먼저 추가해 주세요.'; return; }

    busy = true;
    $('#mergeBtn').disabled = true;
    status.textContent = '합치는 중… (' + usable.length + '개 파일)';
    try {
      var merged = await window.PDFLib.PDFDocument.create();
      var total = 0;
      for (var i = 0; i < usable.length; i++) {
        var src = await window.PDFLib.PDFDocument.load(usable[i].bytes);
        var pages = await merged.copyPages(src, src.getPageIndices());
        pages.forEach(function (p) { merged.addPage(p); });
        total += pages.length;
      }
      var out = await merged.save();
      UI.downloadBlob(new Blob([out], { type: 'application/pdf' }), 'merged-' + todayStamp() + '.pdf');
      status.textContent = '완료: ' + total + '쪽 PDF를 저장했습니다. 다운로드 폴더를 확인해 주세요.';
      UI.toast('PDF 합치기 완료');
    } catch (err) {
      status.textContent = '합치지 못했습니다: ' + friendlyError(err);
    } finally {
      busy = false;
      $('#mergeBtn').disabled = false;
    }
  }

  /* ================= 페이지 추출 ================= */

  async function loadExtract(file) {
    var info = $('#extractInfo');
    var status = $('#extractStatus');
    extractState = { file: file, bytes: null, pageCount: 0, busy: false };
    $('#pageRange').value = '';
    status.textContent = '';

    if (!file) { info.textContent = '파일을 선택하면 전체 페이지 수가 표시됩니다.'; return; }
    if (!hasLib) {
      info.textContent = 'PDF 라이브러리를 불러오지 못해 페이지 수를 확인할 수 없습니다.';
      return;
    }
    info.textContent = '파일을 확인하는 중…';
    try {
      var bytes = await readBytes(file);
      var doc = await window.PDFLib.PDFDocument.load(bytes);
      extractState.bytes = bytes;
      extractState.pageCount = doc.getPageCount();
      info.textContent = '전체 ' + extractState.pageCount + '쪽 · 추출할 페이지를 입력하세요 (예: 1-3, 5).';
      $('#pageRange').value = '1-' + extractState.pageCount;
    } catch (err) {
      info.textContent = '파일을 열지 못했습니다: ' + friendlyError(err);
    }
  }

  async function doExtract() {
    if (busy) return;
    var status = $('#extractStatus');
    if (!extractState.bytes) { status.textContent = '먼저 PDF 파일을 선택해 주세요.'; return; }
    var indices;
    try {
      indices = Core.parsePageRanges($('#pageRange').value, extractState.pageCount);
    } catch (err) {
      status.textContent = err.message;
      return;
    }

    busy = true;
    $('#extractBtn').disabled = true;
    status.textContent = '추출하는 중…';
    try {
      var src = await window.PDFLib.PDFDocument.load(extractState.bytes);
      var outDoc = await window.PDFLib.PDFDocument.create();
      var pages = await outDoc.copyPages(src, indices);
      pages.forEach(function (p) { outDoc.addPage(p); });
      var out = await outDoc.save();
      var base = Core.safeFilename(extractState.file.name, 'pdf').replace(/\.pdf$/i, '');
      UI.downloadBlob(new Blob([out], { type: 'application/pdf' }), base + '-pages-' + todayStamp() + '.pdf');
      status.textContent = '완료: ' + indices.length + '쪽을 추출했습니다. 다운로드 폴더를 확인해 주세요.';
      UI.toast('페이지 추출 완료');
    } catch (err) {
      status.textContent = '추출하지 못했습니다: ' + friendlyError(err);
    } finally {
      busy = false;
      $('#extractBtn').disabled = false;
    }
  }

  /* ================= 이벤트 ================= */

  function wireDropzone(zoneEl, inputEl, handler) {
    zoneEl.addEventListener('click', function () { inputEl.click(); });
    zoneEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputEl.click(); }
    });
    ['dragenter', 'dragover'].forEach(function (evt) {
      zoneEl.addEventListener(evt, function (e) { e.preventDefault(); zoneEl.classList.add('is-over'); });
    });
    ['dragleave', 'drop'].forEach(function (evt) {
      zoneEl.addEventListener(evt, function (e) { e.preventDefault(); zoneEl.classList.remove('is-over'); });
    });
    zoneEl.addEventListener('drop', function (e) {
      if (e.dataTransfer && e.dataTransfer.files) handler(e.dataTransfer.files);
    });
  }

  wireDropzone($('#mergeDrop'), $('#mergeInput'), addMergeFiles);
  wireDropzone($('#extractDrop'), $('#extractInput'), async function (files) {
    if (files[0]) await loadExtract(files[0]);
  });
  $('#mergeInput').addEventListener('change', function () { addMergeFiles($('#mergeInput').files); });
  $('#extractInput').addEventListener('change', function () { loadExtract($('#extractInput').files[0]); });

  $('#mergeBtn').addEventListener('click', doMerge);
  $('#mergeClear').addEventListener('click', function () {
    mergeItems = [];
    renderMerge();
    $('#mergeStatus').textContent = '';
  });
  $('#extractBtn').addEventListener('click', doExtract);

  if (!hasLib) {
    var msg = 'PDF 라이브러리를 불러오지 못했습니다. 페이지를 새로고침하거나, PDF 뷰어의 ‘인쇄 → PDF로 저장’을 이용해 주세요.';
    $('#mergeStatus').textContent = msg;
    $('#extractInfo').textContent = msg;
    $('#mergeBtn').disabled = true;
    $('#extractBtn').disabled = true;
  }
})();
