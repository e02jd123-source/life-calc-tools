/* 날짜·D-day 계산기 */
(function () {
  'use strict';
  var $ = UI.$;
  var today = new Date();
  today = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  var diffStart = $('#diffStart');
  var diffEnd = $('#diffEnd');
  var includeStart = $('#diffIncludeStart');

  var addBase = $('#addBase');
  var addDaysInput = $('#addDaysInput');

  var ddayTarget = $('#ddayTarget');

  /* ---------- 기본값 ---------- */
  function iso(d) { return Core.formatDate(d); }
  diffStart.value = iso(today);
  diffEnd.value = iso(Core.addDays(today, 30));
  addBase.value = iso(today);
  ddayTarget.value = iso(Core.addDays(today, 100));

  /* ---------- 1. 두 날짜 차이 ---------- */
  function renderDiff() {
    var s = Core.parseDate(diffStart.value);
    var e = Core.parseDate(diffEnd.value);
    var outDays = $('#diffDays');
    var outSub = $('#diffSub');

    if (!s || !e) {
      outDays.textContent = '—';
      outSub.textContent = '시작일과 종료일을 모두 선택해 주세요.';
      ['#diffInclusive', '#diffWeeks', '#diffWeekdays', '#diffWeekend'].forEach(function (id) {
        $(id).textContent = '—';
      });
      return;
    }

    var diff = Core.diffDays(s, e);
    if (diff < 0) {
      outDays.textContent = '—';
      outSub.textContent = '종료일이 시작일보다 빠릅니다. 날짜를 바꿔 주세요.';
      ['#diffInclusive', '#diffWeeks', '#diffWeekdays', '#diffWeekend'].forEach(function (id) {
        $(id).textContent = '—';
      });
      return;
    }

    var withStart = includeStart.checked;
    var span = withStart ? diff + 1 : diff;
    var weekdays = Core.countWeekdays(s, e, withStart) || 0;
    var weekend = span - weekdays;

    outDays.textContent = Core.formatNumber(diff, 0);
    outSub.textContent = Core.formatDateKo(s) + ' → ' + Core.formatDateKo(e);

    $('#diffInclusive').textContent = Core.formatNumber(diff + 1, 0);
    $('#diffWeeks').textContent = Math.floor(diff / 7) + '주 ' + (diff % 7) + '일';
    $('#diffWeekdays').textContent = Core.formatNumber(weekdays, 0);
    $('#diffWeekend').textContent = Core.formatNumber(weekend, 0);
  }

  /* ---------- 2. N일 후·전 ---------- */
  function renderAdd() {
    var base = Core.parseDate(addBase.value);
    var outDate = $('#addResultDate');
    var outSub = $('#addSub');
    var nRaw = String(addDaysInput.value || '').trim();

    if (!base || nRaw === '' || !/^-?\d+$/.test(nRaw)) {
      outDate.textContent = '—';
      outSub.textContent = '기준일과 일수를 정확히 입력해 주세요.';
      $('#addWeekday').textContent = '—';
      $('#addFromToday').textContent = '—';
      return;
    }

    var n = parseInt(nRaw, 10);
    var result = Core.addDays(base, n);
    outDate.textContent = Core.formatDateKo(result);
    outSub.textContent = Core.formatDateKo(base) + '에서 ' +
      (n === 0 ? '0일' : (n > 0 ? n + '일 뒤' : (-n) + '일 전')) + '입니다.';
    $('#addWeekday').textContent = ['일', '월', '화', '수', '목', '금', '토'][result.getDay()] + '요일';

    var fromToday = Core.diffDays(today, result);
    var txt;
    if (fromToday === 0) txt = '오늘';
    else if (fromToday > 0) txt = fromToday + '일 남음';
    else txt = (-fromToday) + '일 지남';
    $('#addFromToday').textContent = txt;
  }

  /* ---------- 3. D-day ---------- */
  function renderDday() {
    var target = Core.parseDate(ddayTarget.value);
    var labelEl = $('#ddayLabel');
    if (!target) {
      labelEl.textContent = '—';
      $('#ddaySub').textContent = '목표일을 선택해 주세요.';
      $('#ddayDays').textContent = '—';
      $('#ddayWeekdays').textContent = '—';
      $('#ddayDate').textContent = '—';
      return;
    }

    var info = Core.ddayLabel(target, today);
    labelEl.textContent = info.label;
    labelEl.style.color = info.kind === 'past' ? 'var(--muted)' : 'var(--brand)';
    $('#ddaySub').textContent = Core.formatDateKo(target) + ' 기준 · 오늘은 ' + Core.formatDateKo(today);

    var daysStat = $('#ddayDays');
    daysStat.textContent = Core.formatNumber(Math.abs(info.diff), 0);
    var kEl = daysStat.parentNode.querySelector('.k');
    if (kEl) kEl.textContent = info.diff >= 0 ? '남은 일수' : '지난 일수';

    var left = info.diff >= 0 ? (Core.countWeekdays(today, target, false) || 0) : 0;
    $('#ddayWeekdays').textContent = Core.formatNumber(left, 0);
    $('#ddayDate').textContent = Core.formatDate(target);
  }

  function renderAll() {
    renderDiff();
    renderAdd();
    renderDday();
  }

  [diffStart, diffEnd].forEach(function (el) { el.addEventListener('change', renderDiff); });
  includeStart.addEventListener('change', renderDiff);
  [addBase, addDaysInput].forEach(function (el) {
    el.addEventListener('input', renderAdd);
    el.addEventListener('change', renderAdd);
  });
  ddayTarget.addEventListener('change', renderDday);
  ddayTarget.addEventListener('input', renderDday);

  Array.prototype.forEach.call(document.querySelectorAll('[data-add]'), function (btn) {
    btn.addEventListener('click', function () {
      addDaysInput.value = btn.getAttribute('data-add');
      renderAdd();
    });
  });

  $('#todayDate').addEventListener('click', function () {
    var t = iso(today);
    diffStart.value = t;
    addBase.value = t;
    renderDiff();
    renderAdd();
    UI.toast('오늘 날짜를 넣었습니다.');
  });

  $('#copyDate').addEventListener('click', function () {
    var active = document.querySelector('.tab[aria-selected="true"]');
    var text = '';
    if (active && active.id === 'tab-add') {
      text = $('#addResultDate').textContent + ' (' + $('#addSub').textContent + ')';
    } else if (active && active.id === 'tab-dday') {
      text = $('#ddayLabel').textContent + ' · ' + $('#ddaySub').textContent;
    } else {
      text = '두 날짜 차이 ' + $('#diffDays').textContent + '일 (시작일 포함 ' +
        $('#diffInclusive').textContent + '일), 평일 ' + $('#diffWeekdays').textContent + '일';
    }
    UI.copy(text, '계산 결과를 복사했습니다.');
  });

  renderAll();
})();
