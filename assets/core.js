/*!
 * 생활계산기 core.js — 순수 계산 로직
 * 브라우저(window.Core)와 테스트(node require) 양쪽에서 동작합니다.
 * 라이선스: MIT (이 프로젝트 자체 코드)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Core = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ===================== 공통 ===================== */

  var M2_PER_PYEONG = 400 / 121;          // 3.3057851239669422
  var FT2_PER_M2 = 10.763910416709722;    // 1㎡ = 10.7639ft²

  function trimNumber(n, maxDigits) {
    if (typeof n !== 'number' || !isFinite(n)) return '-';
    var digits = typeof maxDigits === 'number' ? maxDigits : 2;
    var s = n.toFixed(digits);
    if (s.indexOf('.') >= 0) {
      s = s.replace(/0+$/, '').replace(/\.$/, '');
    }
    if (s === '-0') s = '0';
    return s;
  }

  function formatNumber(n, maxDigits) {
    var s = trimNumber(n, maxDigits);
    if (s === '-') return s;
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + parts.join('.');
  }

  /* ===================== 1. 평수 변환 ===================== */

  function areaConvert(value, unit) {
    var v = Number(value);
    if (!isFinite(v)) return null;
    var m2;
    if (unit === 'pyeong') m2 = v * M2_PER_PYEONG;
    else if (unit === 'ft2') m2 = v / FT2_PER_M2;
    else m2 = v;
    return {
      m2: m2,
      pyeong: m2 / M2_PER_PYEONG,
      ft2: m2 * FT2_PER_M2
    };
  }

  /* ===================== 2. 날짜 계산 ===================== */

  var DAY_MS = 86400000;
  var WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'];

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function parseDate(str) {
    if (typeof str !== 'string') return null;
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(str.trim());
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function formatDate(dt) {
    if (!dt || isNaN(dt.getTime())) return '';
    return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
  }

  function formatDateKo(dt) {
    if (!dt || isNaN(dt.getTime())) return '';
    return dt.getFullYear() + '년 ' + (dt.getMonth() + 1) + '월 ' + dt.getDate() + '일 (' +
      WEEKDAY_KO[dt.getDay()] + ')';
  }

  function dayNumber(dt) {
    return Math.round(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) / DAY_MS);
  }

  function addDays(dt, n) {
    var d = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    d.setDate(d.getDate() + Number(n));
    return d;
  }

  /** b - a (일 단위, b가 미래면 양수) */
  function diffDays(a, b) {
    return dayNumber(b) - dayNumber(a);
  }

  function isWeekend(dt) {
    var w = dt.getDay();
    return w === 0 || w === 6;
  }

  /**
   * 두 날짜 사이 평일(월~금) 수.
   * includeStart=false 이면 시작일을 빼고 (start, end] 구간을 셉니다.
   * 공휴일은 반영하지 않습니다.
   */
  function countWeekdays(start, end, includeStart) {
    var diff = diffDays(start, end);
    if (diff < 0) return null;
    var total = 0;
    var from = includeStart ? 0 : 1;
    for (var i = from; i <= diff; i++) {
      if (!isWeekend(addDays(start, i))) total++;
    }
    return total;
  }

  /** D-day 라벨: 오늘= D-day, 미래= D-12, 과거= D+3 */
  function ddayLabel(target, today) {
    var diff = diffDays(today, target);
    if (diff === 0) return { diff: 0, label: 'D-day', kind: 'today' };
    if (diff > 0) return { diff: diff, label: 'D-' + diff, kind: 'future' };
    return { diff: diff, label: 'D+' + (-diff), kind: 'past' };
  }

  /** 시작일부터 종료일까지 전체 일수(양끝 포함) */
  function inclusiveDays(start, end) {
    var diff = diffDays(start, end);
    if (diff < 0) return null;
    return diff + 1;
  }

  /* ===================== 3. 글자수·바이트 ===================== */

  function codePoints(text) {
    // 서로게이트 쌍(이모지 등)을 1글자로 셉니다.
    return Array.from(String(text));
  }

  function eucKrBytesOfCodePoint(cp) {
    if (cp < 0x80) return 1;
    // 한글 음절/자모, 한자, 전각 기호 등 EUC-KR 2바이트 영역(근사)
    if ((cp >= 0xAC00 && cp <= 0xD7A3) ||   // 한글 음절
        (cp >= 0x1100 && cp <= 0x11FF) ||   // 한글 자모
        (cp >= 0x3130 && cp <= 0x318F) ||   // 호환 자모
        (cp >= 0x4E00 && cp <= 0x9FFF) ||   // 한자
        (cp >= 0x3000 && cp <= 0x303F) ||   // CJK 기호/구두점
        (cp >= 0xFF00 && cp <= 0xFFEF)) {   // 전각 영숫자/기호
      return 2;
    }
    return 3; // EUC-KR로 표현되지 않는 문자(이모지 등)는 3바이트로 추정
  }

  function utf8Length(text) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(String(text)).length;
    }
    // 폴백(구형 브라우저)
    var s = String(text), bytes = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) bytes += 1;
      else if (c < 0x800) bytes += 2;
      else if (c >= 0xD800 && c <= 0xDBFF) { bytes += 4; i++; }
      else bytes += 3;
    }
    return bytes;
  }

  function countText(text) {
    var s = String(text == null ? '' : text);
    var chars = codePoints(s);
    var noSpaceChars = codePoints(s.replace(/\s/g, ''));
    var trimmed = s.trim();
    var words = trimmed === '' ? 0 : trimmed.split(/\s+/).length;
    var lines = s === '' ? 0 : s.split(/\r\n|\r|\n/).length;
    var euc = 0;
    for (var i = 0; i < chars.length; i++) {
      euc += eucKrBytesOfCodePoint(chars[i].codePointAt(0));
    }
    var withSpaces = chars.length;
    return {
      charsWithSpaces: withSpaces,
      charsNoSpaces: noSpaceChars.length,
      words: words,
      lines: lines,
      bytesUtf8: utf8Length(s),
      bytesEucKr: euc,
      manuscriptSheets: withSpaces === 0 ? 0 : Math.ceil(withSpaces / 200),
      manuscriptRemainder: withSpaces % 200
    };
  }

  /* ===================== 4. 팀 나누기·추첨 ===================== */

  function parseNames(text) {
    return String(text == null ? '' : text)
      .split(/[\n,]/)
      .map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length > 0; });
  }

  /** Fisher–Yates. rng()는 [0,1) 난수 */
  function shuffle(list, rng) {
    var a = list.slice();
    var random = rng || Math.random;
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /** n개 팀으로 균등 분배(팀 크기 차이 최대 1) */
  function splitTeams(names, n, rng) {
    var list = names.slice();
    var teamCount = Math.floor(Number(n));
    if (!(teamCount >= 1)) return [];
    if (teamCount > list.length) teamCount = list.length;
    var mixed = shuffle(list, rng);
    var teams = [];
    for (var i = 0; i < teamCount; i++) teams.push([]);
    for (var k = 0; k < mixed.length; k++) {
      teams[k % teamCount].push(mixed[k]);
    }
    return teams;
  }

  /** k명 추첨(중복 없음, 순서는 당첨 순) */
  function pickWinners(names, k, rng) {
    var count = Math.floor(Number(k));
    if (!(count >= 1)) return [];
    var mixed = shuffle(names, rng);
    return mixed.slice(0, Math.min(count, mixed.length));
  }

  /* ===================== 5. PDF 페이지 범위 ===================== */

  /**
   * "1-3, 5, 8-10" → [0,1,2,4,7,8,9] (0부터 시작하는 페이지 인덱스)
   * 형식이 틀리면 Error를 던집니다. 중복은 제거하며 입력 순서를 유지합니다.
   */
  function parsePageRanges(str, max) {
    var m = Math.floor(Number(max));
    if (!(m >= 1)) throw new Error('전체 페이지 수를 확인할 수 없습니다.');
    if (!str || String(str).trim() === '') throw new Error('추출할 페이지 범위를 입력해 주세요.');
    var out = [];
    String(str).split(',').forEach(function (part) {
      var p = part.trim();
      if (!p) return;
      var mm = /^(\d+)\s*(?:[-~]\s*(\d+))?$/.exec(p);
      if (!mm) throw new Error('"' + p + '" 형식을 이해할 수 없습니다. 예: 1-3, 5');
      var a = parseInt(mm[1], 10);
      var b = mm[2] ? parseInt(mm[2], 10) : a;
      if (a < 1 || b < 1) throw new Error('페이지 번호는 1부터 시작합니다.');
      if (a > m || b > m) throw new Error('페이지 번호가 전체 ' + m + '쪽을 넘습니다.');
      if (a > b) throw new Error('"' + p + '"에서 시작 페이지가 끝 페이지보다 큽니다.');
      for (var i = a; i <= b; i++) {
        if (out.indexOf(i - 1) === -1) out.push(i - 1);
      }
    });
    if (!out.length) throw new Error('추출할 페이지를 하나 이상 입력해 주세요.');
    return out;
  }

  /* ===================== 6. 기타 ===================== */

  function formatBytes(bytes) {
    var b = Number(bytes);
    if (!isFinite(b) || b < 0) return '-';
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return trimNumber(b / 1024, 1) + ' KB';
    return trimNumber(b / 1024 / 1024, 2) + ' MB';
  }

  function safeFilename(name, ext) {
    var base = String(name || 'file').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80);
    if (!base) base = 'file';
    return base + '.' + ext;
  }

  return {
    M2_PER_PYEONG: M2_PER_PYEONG,
    FT2_PER_M2: FT2_PER_M2,
    trimNumber: trimNumber,
    formatNumber: formatNumber,
    areaConvert: areaConvert,
    parseDate: parseDate,
    formatDate: formatDate,
    formatDateKo: formatDateKo,
    dayNumber: dayNumber,
    addDays: addDays,
    diffDays: diffDays,
    isWeekend: isWeekend,
    countWeekdays: countWeekdays,
    ddayLabel: ddayLabel,
    inclusiveDays: inclusiveDays,
    countText: countText,
    utf8Length: utf8Length,
    eucKrBytesOfCodePoint: eucKrBytesOfCodePoint,
    parseNames: parseNames,
    shuffle: shuffle,
    splitTeams: splitTeams,
    pickWinners: pickWinners,
    parsePageRanges: parsePageRanges,
    formatBytes: formatBytes,
    safeFilename: safeFilename
  };
});
