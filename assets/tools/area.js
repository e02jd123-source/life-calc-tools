/* 평수 계산기 */
(function () {
  'use strict';
  var valueEl = document.getElementById('areaValue');
  var unitEl = document.getElementById('areaUnit');
  var mainValue = document.getElementById('mainValue');
  var mainUnit = document.getElementById('mainUnit');
  var subLine = document.getElementById('subLine');
  var outPyeong = document.getElementById('outPyeong');
  var outM2 = document.getElementById('outM2');
  var outFt2 = document.getElementById('outFt2');

  var UNIT_LABEL = { pyeong: '평', m2: '㎡', ft2: 'ft²' };
  var current = null;

  function parseInput() {
    var raw = String(valueEl.value || '').replace(/,/g, '').trim();
    if (raw === '') return null;
    var n = Number(raw);
    if (!isFinite(n) || n < 0) return null;
    return n;
  }

  function render() {
    var v = parseInput();
    if (v === null) {
      current = null;
      mainValue.textContent = '—';
      mainUnit.textContent = '';
      subLine.textContent = '0 이상의 숫자를 입력해 주세요.';
      outPyeong.textContent = outM2.textContent = outFt2.textContent = '—';
      return;
    }

    var unit = unitEl.value;
    var r = Core.areaConvert(v, unit);
    current = { input: v, unit: unit, result: r };

    if (unit === 'pyeong') {
      mainValue.textContent = Core.formatNumber(r.m2, 2);
      mainUnit.textContent = '㎡';
      subLine.textContent = Core.formatNumber(v, 2) + '평을 제곱미터로 바꾼 값입니다.';
    } else if (unit === 'm2') {
      mainValue.textContent = Core.formatNumber(r.pyeong, 2);
      mainUnit.textContent = '평';
      subLine.textContent = Core.formatNumber(v, 2) + '㎡를 평으로 바꾼 값입니다.';
    } else {
      mainValue.textContent = Core.formatNumber(r.m2, 2);
      mainUnit.textContent = '㎡';
      subLine.textContent = Core.formatNumber(v, 2) + 'ft²를 제곱미터로 바꾼 값입니다.';
    }

    outPyeong.textContent = Core.formatNumber(r.pyeong, 2);
    outM2.textContent = Core.formatNumber(r.m2, 2);
    outFt2.textContent = Core.formatNumber(r.ft2, 2);
  }

  valueEl.addEventListener('input', render);
  unitEl.addEventListener('change', render);

  Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (btn) {
    btn.addEventListener('click', function () {
      valueEl.value = btn.getAttribute('data-quick');
      unitEl.value = btn.getAttribute('data-unit');
      render();
      valueEl.focus();
    });
  });

  document.getElementById('copyArea').addEventListener('click', function () {
    if (!current) { UI.toast('먼저 면적을 입력해 주세요.'); return; }
    var r = current.result;
    var text = Core.formatNumber(r.pyeong, 2) + '평 = ' +
      Core.formatNumber(r.m2, 2) + '㎡ = ' +
      Core.formatNumber(r.ft2, 2) + 'ft²';
    UI.copy(text, '변환 결과를 복사했습니다.');
  });

  document.getElementById('resetArea').addEventListener('click', function () {
    valueEl.value = '24';
    unitEl.value = 'pyeong';
    render();
  });

  render();
})();
