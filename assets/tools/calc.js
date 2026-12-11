/* 일반 계산기 — 사칙연산·괄호·퍼센트·계산 기록 */
(function () {
  'use strict';

  var exprEl = document.getElementById('calcExpr');
  var resultEl = document.getElementById('calcResult');
  var msgEl = document.getElementById('calcMsg');
  var keysEl = document.getElementById('calcKeys');
  var historyList = document.getElementById('historyList');
  var copyBtn = document.getElementById('copyResult');
  var clearHistBtn = document.getElementById('clearHistory');

  var MAX_HISTORY = 10;

  var expr = '';            // 현재 입력 중인 수식 (원본 문자열)
  var lastValue = null;     // 마지막으로 확정된 결과
  var currentValue = null;  // 화면에 보이는 값 (미리보기 포함)
  var justEvaluated = false;
  var history = [];         // [{ expr: '1+2', result: 3 }, ...] 최신이 앞

  /* ---------- 수식 편집 도우미 ---------- */

  function valueToExpr(v) {
    if (typeof v !== 'number' || !isFinite(v)) return '';
    var s = String(Number(v.toPrecision(12)));
    if (s.indexOf('e') >= 0) {
      // 지수 표기로 나오는 값은 일반 소수 문자열로 펼칩니다.
      s = v.toFixed(20).replace(/0+$/, '').replace(/\.$/, '');
    }
    return s;
  }

  function lastChar() {
    return expr ? expr.charAt(expr.length - 1) : '';
  }

  function endsWithOperator(s) {
    if (!s) return true;
    return '+-*/%('.indexOf(s.charAt(s.length - 1)) >= 0;
  }

  function openParenCount() {
    var open = 0;
    for (var i = 0; i < expr.length; i++) {
      if (expr.charAt(i) === '(') open++;
      else if (expr.charAt(i) === ')') open--;
    }
    return open;
  }

  /* ---------- 렌더 ---------- */

  function renderPreview() {
    exprEl.textContent = expr ? Core.formatCalcExpression(expr) : '';

    if (!expr) {
      currentValue = null;
      resultEl.textContent = '0';
      resultEl.className = 'calc-result is-muted';
      msgEl.textContent = '버튼을 누르거나 키보드로 입력하세요.';
      return;
    }

    if (endsWithOperator(expr)) {
      currentValue = null;
      resultEl.textContent = '';
      resultEl.className = 'calc-result is-muted';
      msgEl.textContent = '계속 입력하세요. Enter 또는 = 로 계산합니다.';
      return;
    }

    try {
      var v = Core.evalCalculationLenient(expr);
      currentValue = v;
      resultEl.textContent = '= ' + Core.formatCalcNumber(v);
      resultEl.className = 'calc-result is-preview';
      msgEl.textContent = 'Enter 또는 = 를 누르면 결과가 확정되고 기록에 남습니다.';
    } catch (e) {
      currentValue = null;
      resultEl.textContent = '';
      resultEl.className = 'calc-result is-muted';
      msgEl.textContent = (e && e.message) ? e.message : '수식을 확인해 주세요.';
    }
  }

  function showResult(value, usedExpr) {
    exprEl.textContent = Core.formatCalcExpression(usedExpr);
    resultEl.textContent = Core.formatCalcNumber(value);
    resultEl.className = 'calc-result is-final';
    msgEl.textContent = '결과 복사 버튼으로 값을 복사할 수 있습니다.';
    lastValue = value;
    currentValue = value;
  }

  function showError(message) {
    resultEl.textContent = '계산 오류';
    resultEl.className = 'calc-result is-error';
    msgEl.textContent = message;
    currentValue = null;
  }

  /* ---------- 계산 기록 ---------- */

  function renderHistory() {
    if (!historyList) return;
    historyList.innerHTML = '';
    if (!history.length) {
      var empty = document.createElement('li');
      empty.className = 'calc-history-empty';
      empty.textContent = '아직 계산 기록이 없습니다. = 를 누르면 최근 10건이 여기에 쌓입니다.';
      historyList.appendChild(empty);
      return;
    }
    history.forEach(function (entry, index) {
      var li = document.createElement('li');
      li.className = 'calc-history-item';

      var load = document.createElement('button');
      load.type = 'button';
      load.className = 'load';
      load.setAttribute('data-index', String(index));
      load.setAttribute('aria-label', '이 계산을 다시 불러오기: ' + Core.formatCalcExpression(entry.expr));

      var exprSpan = document.createElement('span');
      exprSpan.className = 'h-expr';
      exprSpan.textContent = Core.formatCalcExpression(entry.expr);

      var resSpan = document.createElement('span');
      resSpan.className = 'h-result';
      resSpan.textContent = '= ' + Core.formatCalcNumber(entry.result);

      load.appendChild(exprSpan);
      load.appendChild(resSpan);

      var copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'btn btn-sm';
      copy.setAttribute('data-copy-index', String(index));
      copy.textContent = '복사';

      li.appendChild(load);
      li.appendChild(copy);
      historyList.appendChild(li);
    });
  }

  function addHistory(usedExpr, value) {
    if (history.length && history[0].expr === usedExpr && history[0].result === value) {
      return;
    }
    history.unshift({ expr: usedExpr, result: value });
    if (history.length > MAX_HISTORY) history = history.slice(0, MAX_HISTORY);
    renderHistory();
  }

  /* ---------- 입력 동작 ---------- */

  function resetIfEvaluated() {
    if (justEvaluated) {
      expr = '';
      justEvaluated = false;
    }
  }

  function pushDigit(ch) {
    resetIfEvaluated();
    if (lastChar() === ')' || lastChar() === '%') expr += '*';
    expr += ch;
    renderPreview();
  }

  function pushDot() {
    resetIfEvaluated();
    if (lastChar() === ')' || lastChar() === '%') return;
    var tail = /(\d*\.?\d*)$/.exec(expr)[1];
    if (tail.indexOf('.') >= 0) return;
    if (tail === '') expr += '0';
    expr += '.';
    renderPreview();
  }

  function pushOperator(op) {
    if (justEvaluated && lastValue !== null) {
      expr = valueToExpr(lastValue);
      justEvaluated = false;
    }
    if (!expr) {
      if (op === '-') {
        expr = '-';
        renderPreview();
      }
      return;
    }
    var last = lastChar();
    if (last === '(') {
      if (op === '-') {
        expr += '-';
        renderPreview();
      }
      return;
    }
    if ('+-*/'.indexOf(last) >= 0) {
      expr = expr.slice(0, -1) + op;
      renderPreview();
      return;
    }
    expr += op;
    renderPreview();
  }

  function pushPercent() {
    if (justEvaluated && lastValue !== null) {
      expr = valueToExpr(lastValue);
      justEvaluated = false;
    }
    var last = lastChar();
    if (last === '' || '+-*/(%'.indexOf(last) >= 0) return;
    expr += '%';
    renderPreview();
  }

  function pushParen(ch) {
    if (ch === '(') {
      if (justEvaluated) {
        expr = '';
        justEvaluated = false;
      }
      expr += '(';
      renderPreview();
      return;
    }
    if (openParenCount() <= 0) return;
    var last = lastChar();
    if (last === '' || '+-*/(.'.indexOf(last) >= 0) return;
    expr += ')';
    justEvaluated = false;
    renderPreview();
  }

  function backspace() {
    if (!expr) {
      justEvaluated = false;
      renderPreview();
      return;
    }
    expr = expr.slice(0, -1);
    justEvaluated = false;
    lastValue = null;
    renderPreview();
  }

  function clearAll() {
    expr = '';
    lastValue = null;
    currentValue = null;
    justEvaluated = false;
    renderPreview();
  }

  function evaluate() {
    if (!expr.trim()) {
      UI.toast('계산할 수식을 입력해 주세요.');
      return;
    }
    var used = Core.balanceCalcParens(expr);
    var value;
    try {
      value = Core.evalCalculation(used);
    } catch (e) {
      showError((e && e.message) ? e.message : '수식을 확인해 주세요.');
      UI.toast((e && e.message) ? e.message : '수식을 확인해 주세요.');
      return;
    }
    expr = used;
    justEvaluated = true;
    showResult(value, used);
    addHistory(used, value);
  }

  function loadHistory(index) {
    var entry = history[index];
    if (!entry) return;
    expr = entry.expr;
    lastValue = null;
    justEvaluated = false;
    renderPreview();
  }

  function copyValue(value) {
    if (typeof value !== 'number' || !isFinite(value)) {
      UI.toast('먼저 계산을 해 주세요.');
      return;
    }
    UI.copy(valueToExpr(value), '결과 ' + Core.formatCalcNumber(value) + ' 을 복사했습니다.');
  }

  /* ---------- 이벤트 ---------- */

  function handleKey(key) {
    if (key === 'AC') { clearAll(); return; }
    if (key === 'DEL') { backspace(); return; }
    if (key === '=') { evaluate(); return; }
    if (key === '(' || key === ')') { pushParen(key); return; }
    if (key === '%') { pushPercent(); return; }
    if (key === '.') { pushDot(); return; }
    if ('+-*/'.indexOf(key) >= 0) { pushOperator(key); return; }
    if (/^[0-9]$/.test(key)) { pushDigit(key); return; }
  }

  // 키패드와 보조 버튼(한 글자 지우기·전체 지우기)을 한 번에 처리합니다.
  document.addEventListener('click', function (event) {
    if (!event.target.closest) return;
    var btn = event.target.closest('button[data-key]');
    if (!btn) return;
    handleKey(btn.getAttribute('data-key'));
  });

  document.addEventListener('keydown', function (event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    var target = event.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' || target.isContentEditable)) {
      return;
    }
    var key = event.key;
    if (/^[0-9]$/.test(key)) { event.preventDefault(); pushDigit(key); return; }
    if (key === '.') { event.preventDefault(); pushDot(); return; }
    if (key === '+' || key === '-' || key === '*' || key === '/') {
      event.preventDefault(); pushOperator(key); return;
    }
    if (key === 'x' || key === 'X') { event.preventDefault(); pushOperator('*'); return; }
    if (key === '%') { event.preventDefault(); pushPercent(); return; }
    if (key === '(' || key === ')') { event.preventDefault(); pushParen(key); return; }
    if (key === 'Enter' || key === '=') { event.preventDefault(); evaluate(); return; }
    if (key === 'Backspace') { event.preventDefault(); backspace(); return; }
    if (key === 'Escape' || key === 'Delete' || key === 'c' || key === 'C') {
      event.preventDefault(); clearAll();
    }
  });

  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      copyValue(currentValue !== null ? currentValue : lastValue);
    });
  }

  if (clearHistBtn) {
    clearHistBtn.addEventListener('click', function () {
      if (!history.length) { UI.toast('지울 기록이 없습니다.'); return; }
      history = [];
      renderHistory();
      UI.toast('계산 기록을 지웠습니다.');
    });
  }

  if (historyList) {
    historyList.addEventListener('click', function (event) {
      var copy = event.target.closest ? event.target.closest('button[data-copy-index]') : null;
      if (copy) {
        var ci = Number(copy.getAttribute('data-copy-index'));
        if (history[ci]) copyValue(history[ci].result);
        return;
      }
      var load = event.target.closest ? event.target.closest('button[data-index]') : null;
      if (load) loadHistory(Number(load.getAttribute('data-index')));
    });
  }

  /* ---------- 퍼센트 빠른 계산 ---------- */

  var pctMode = document.getElementById('pctMode');
  var pctA = document.getElementById('pctA');
  var pctB = document.getElementById('pctB');
  var pctALabel = document.getElementById('pctALabel');
  var pctBLabel = document.getElementById('pctBLabel');
  var pctResult = document.getElementById('pctResult');
  var pctSub = document.getElementById('pctSub');

  var PCT_LABELS = {
    of: { a: 'A — 기준 값', b: 'B — 퍼센트(%)' },
    ratio: { a: 'A — 부분 값', b: 'B — 전체 값' },
    discount: { a: 'A — 정가(원)', b: 'B — 할인율(%)' },
    change: { a: 'A — 이전 값', b: 'B — 이후 값' }
  };

  function readNum(el) {
    if (!el) return null;
    var raw = String(el.value || '').replace(/,/g, '').trim();
    if (raw === '') return null;
    var n = Number(raw);
    return isFinite(n) ? n : null;
  }

  function renderPct() {
    if (!pctMode || !pctResult) return;
    var mode = pctMode.value;
    var labels = PCT_LABELS[mode] || PCT_LABELS.of;
    pctALabel.textContent = labels.a;
    pctBLabel.textContent = labels.b;

    var a = readNum(pctA);
    var b = readNum(pctB);
    if (a === null || b === null) {
      pctResult.textContent = '—';
      pctSub.textContent = 'A와 B 두 값을 입력하면 바로 계산됩니다.';
      return;
    }

    if (mode === 'of') {
      var v = Core.percentOf(a, b);
      pctResult.textContent = Core.formatCalcNumber(v);
      pctSub.textContent = Core.formatCalcNumber(a) + '의 ' + Core.formatCalcNumber(b) +
        '% 는 ' + Core.formatCalcNumber(v) + ' 입니다. (' + Core.formatCalcNumber(a) + ' × ' +
        Core.formatCalcNumber(b) + ' ÷ 100)';
      return;
    }
    if (mode === 'ratio') {
      var r = Core.percentRatio(a, b);
      if (r === null) {
        pctResult.textContent = '—';
        pctSub.textContent = '전체 값(B)이 0이면 비율을 구할 수 없습니다.';
        return;
      }
      pctResult.textContent = Core.formatCalcNumber(r) + '%';
      pctSub.textContent = Core.formatCalcNumber(a) + '는 ' + Core.formatCalcNumber(b) +
        '의 ' + Core.formatCalcNumber(r) + '% 입니다.';
      return;
    }
    if (mode === 'discount') {
      var d = Core.discountOf(a, b);
      pctResult.textContent = Core.formatCalcNumber(d.final) + '원';
      pctSub.textContent = '할인 금액 ' + Core.formatCalcNumber(d.discount) + '원 · 할인 후 판매가 ' +
        Core.formatCalcNumber(d.final) + '원 (정가 ' + Core.formatCalcNumber(a) + '원의 ' +
        Core.formatCalcNumber(b) + '% 할인)';
      return;
    }
    var c = Core.percentChange(a, b);
    if (c === null) {
      pctResult.textContent = '—';
      pctSub.textContent = '이전 값(A)이 0이면 증감률을 구할 수 없습니다.';
      return;
    }
    pctResult.textContent = (c > 0 ? '+' : '') + Core.formatCalcNumber(c) + '%';
    pctSub.textContent = Core.formatCalcNumber(a) + ' → ' + Core.formatCalcNumber(b) + ' : ' +
      (c > 0 ? '증가' : c < 0 ? '감소' : '변화 없음') + ' (' + Core.formatCalcNumber(Math.abs(c)) + '%)';
  }

  if (pctMode) {
    pctMode.addEventListener('change', renderPct);
    pctA.addEventListener('input', renderPct);
    pctB.addEventListener('input', renderPct);
    renderPct();
  }

  /* ---------- 시작 ---------- */

  renderPreview();
  renderHistory();
})();
