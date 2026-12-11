/* 글자수·바이트 세기 */
(function () {
  'use strict';
  var $ = UI.$;
  var input = $('#textInput');
  var LIMIT = 1000;

  function render() {
    var r = Core.countText(input.value);
    $('#cWith').textContent = Core.formatNumber(r.charsWithSpaces, 0);
    $('#cNo').textContent = Core.formatNumber(r.charsNoSpaces, 0);
    $('#cWords').textContent = Core.formatNumber(r.words, 0);
    $('#cLines').textContent = Core.formatNumber(r.lines, 0);
    $('#bUtf8').textContent = Core.formatNumber(r.bytesUtf8, 0);
    $('#bEuc').textContent = Core.formatNumber(r.bytesEucKr, 0);
    $('#cSheets').textContent = Core.formatNumber(r.manuscriptSheets, 0);

    var pct = Math.min(100, (r.charsWithSpaces / LIMIT) * 100);
    $('#progressBar').style.width = pct + '%';
    var bar = $('#progressBar').parentNode;
    bar.setAttribute('aria-valuenow', String(Math.min(r.charsWithSpaces, LIMIT)));

    var remain = LIMIT - r.charsWithSpaces;
    $('#progressBar').style.background = remain < 0 ? 'var(--danger)' : 'var(--accent)';
    $('#cLimitLabel').textContent = remain >= 0 ? '1,000자까지' : '1,000자 초과';
    $('#cRemain').textContent = Core.formatNumber(Math.abs(remain), 0);
  }

  input.addEventListener('input', render);

  $('#copyText').addEventListener('click', function () {
    var r = Core.countText(input.value);
    var text = '공백 포함 ' + r.charsWithSpaces + '자 / 공백 제외 ' + r.charsNoSpaces +
      '자 / 단어 ' + r.words + '개 / UTF-8 ' + r.bytesUtf8 + 'byte / EUC-KR ' + r.bytesEucKr +
      'byte / 원고지 ' + r.manuscriptSheets + '매';
    UI.copy(text, '글자수 결과를 복사했습니다.');
  });

  $('#clearText').addEventListener('click', function () {
    input.value = '';
    input.focus();
    render();
  });

  $('#sampleText').addEventListener('click', function () {
    input.value = '안녕하세요. 저는 매일 쓰는 계산을 더 빠르게 하려고 생활계산기를 만들었습니다.\n' +
      '평수 변환과 날짜 계산, 글자수 세기처럼 자주 쓰지만 매번 검색하기 번거로운 일을 한곳에 모았습니다.';
    render();
  });

  render();
})();
