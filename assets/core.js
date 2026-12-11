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

  /* ===================== 6. 일반 계산기 ===================== */

  function CalcError(message) {
    this.name = 'CalcError';
    this.message = message;
  }
  CalcError.prototype = Object.create(Error.prototype);
  CalcError.prototype.constructor = CalcError;

  var SUPERSCRIPT = {
    '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
    '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻', '+': ''
  };

  function superscript(text) {
    return String(text).split('').map(function (c) {
      return SUPERSCRIPT[c] !== undefined ? SUPERSCRIPT[c] : c;
    }).join('');
  }

  function groupThousands(digits) {
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function exponentialCalc(a, neg) {
    var exp = a.toExponential(8).replace(/\.?0+e/, 'e');
    var parts = exp.split('e');
    return (neg ? '-' : '') + parts[0] + '×10' + superscript(parts[1]);
  }

  /** 계산기 결과 표시용 숫자 포맷: 천 단위 콤마 + 부동소수점 오차 정리 + 아주 큰 수는 지수 표기 */
  function formatCalcNumber(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '—';
    var neg = n < 0;
    var a = Math.abs(n);
    if (a === 0) return '0';
    if (a >= 1e15 || a < 1e-9) return exponentialCalc(a, neg);
    var s = String(Number(a.toPrecision(12)));
    if (s.indexOf('e') >= 0) return exponentialCalc(a, neg);
    var p = s.split('.');
    return (neg ? '-' : '') + groupThousands(p[0]) + (p.length > 1 ? '.' + p[1] : '');
  }

  /** 입력 중인 수식을 보기 좋게: ×, ÷ 기호와 천 단위 콤마 */
  function formatCalcExpression(src) {
    var s = String(src == null ? '' : src);
    var out = '';
    var i = 0;
    var lastWasValue = false;
    while (i < s.length) {
      var ch = s.charAt(i);
      if ((ch >= '0' && ch <= '9') || ch === '.') {
        var start = i;
        while (i < s.length && ((s.charAt(i) >= '0' && s.charAt(i) <= '9') || s.charAt(i) === '.')) i++;
        var parts = s.slice(start, i).split('.');
        out += groupThousands(parts[0]) + (parts.length > 1 ? '.' + parts.slice(1).join('') : '');
        lastWasValue = true;
        continue;
      }
      if (ch === '(' || ch === ')') {
        out += ch;
        lastWasValue = ch === ')';
        i++;
        continue;
      }
      if (ch === '%') {
        out += '%';
        lastWasValue = true;
        i++;
        continue;
      }
      var symbol = ch === '*' ? '×' : ch === '/' ? '÷' : ch === '-' ? '−' : ch === '+' ? '+' : ch;
      out += lastWasValue ? ' ' + symbol + ' ' : symbol;
      lastWasValue = false;
      i++;
    }
    return out.trim();
  }

  /** 닫히지 않은 괄호를 뒤에 붙여 줍니다. */
  function balanceCalcParens(src) {
    var s = String(src == null ? '' : src);
    var open = 0;
    for (var i = 0; i < s.length; i++) {
      if (s.charAt(i) === '(') open++;
      else if (s.charAt(i) === ')') open--;
    }
    if (open <= 0) return s;
    var out = s;
    for (var k = 0; k < open; k++) out += ')';
    return out;
  }

  /** 수식을 토큰으로 나눕니다. (eval 없이 직접 계산하기 위한 1단계) */
  function tokenizeCalc(src) {
    var s = String(src == null ? '' : src)
      .replace(/×/g, '*').replace(/÷/g, '/')
      .replace(/[−–—]/g, '-').replace(/[,\s]/g, '');
    var raw = [];
    var i = 0;
    while (i < s.length) {
      var ch = s.charAt(i);
      if ((ch >= '0' && ch <= '9') || ch === '.') {
        var start = i;
        var dots = 0;
        while (i < s.length && ((s.charAt(i) >= '0' && s.charAt(i) <= '9') || s.charAt(i) === '.')) {
          if (s.charAt(i) === '.') {
            dots++;
            if (dots > 1) throw new CalcError('소수점이 두 번 들어갔습니다.');
          }
          i++;
        }
        var text = s.slice(start, i);
        if (text === '.') throw new CalcError('소수점 앞에 숫자가 없습니다.');
        raw.push({ type: 'num', value: parseFloat(text) });
        continue;
      }
      if ('+-*/%()'.indexOf(ch) >= 0) {
        raw.push({ type: 'op', value: ch });
        i++;
        continue;
      }
      throw new CalcError('“' + ch + '”는 계산에 쓸 수 없는 문자입니다.');
    }
    // 2(3+4), (1+2)(3+4), (1+2)3 처럼 곱셈 기호를 생략한 경우 보정
    var tokens = [];
    for (var k = 0; k < raw.length; k++) {
      var t = raw[k];
      if (tokens.length) {
        var prev = tokens[tokens.length - 1];
        var prevValue = prev.type === 'num' || (prev.type === 'op' && prev.value === ')');
        var curOpen = t.type === 'op' && t.value === '(';
        var prevClose = prev.type === 'op' && prev.value === ')';
        var curNum = t.type === 'num';
        if ((prevValue && curOpen) || (prevClose && (curNum || curOpen))) {
          tokens.push({ type: 'op', value: '*' });
        }
      }
      tokens.push(t);
    }
    return tokens;
  }

  /** 4칙연산 + 괄호 + 퍼센트(%) 재귀 하강 파서. 잘못된 수식은 CalcError를 던집니다. */
  function parseCalcTokens(tokens) {
    var pos = 0;
    function peek() { return tokens[pos]; }

    function expression() {
      var v = term();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        var op = tokens[pos++].value;
        var r = term();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    }

    function term() {
      var v = unary();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        var op = tokens[pos++].value;
        var r = unary();
        if (op === '*') {
          v = v * r;
        } else {
          if (r === 0) throw new CalcError('0으로 나눌 수 없습니다.');
          v = v / r;
        }
      }
      return v;
    }

    function unary() {
      var t = peek();
      if (t && t.type === 'op' && (t.value === '+' || t.value === '-')) {
        pos++;
        var v = unary();
        return t.value === '-' ? -v : v;
      }
      return postfix();
    }

    function postfix() {
      var v = primary();
      while (peek() && peek().type === 'op' && peek().value === '%') {
        pos++;
        v = v / 100;
      }
      return v;
    }

    function primary() {
      var t = peek();
      if (!t) throw new CalcError('수식이 끝나지 않았습니다. 숫자를 더 입력해 주세요.');
      if (t.type === 'num') { pos++; return t.value; }
      if (t.value === '(') {
        pos++;
        var v = expression();
        var close = peek();
        if (!close || close.type !== 'op' || close.value !== ')') {
          throw new CalcError('괄호가 닫히지 않았습니다.');
        }
        pos++;
        return v;
      }
      throw new CalcError('“' + t.value + '” 앞에 숫자가 와야 합니다.');
    }

    var result = expression();
    if (pos < tokens.length) throw new CalcError('수식을 끝까지 읽지 못했습니다. 연산자 위치를 확인해 주세요.');
    return result;
  }

  /** 수식 문자열을 계산해 숫자를 돌려줍니다. 오류 시 CalcError. */
  function evalCalculation(src) {
    var text = String(src == null ? '' : src);
    if (!text.trim()) throw new CalcError('수식을 입력해 주세요.');
    var tokens = tokenizeCalc(text);
    if (!tokens.length) throw new CalcError('수식을 입력해 주세요.');
    var value = parseCalcTokens(tokens);
    if (typeof value !== 'number' || isNaN(value)) throw new CalcError('계산할 수 없는 수식입니다.');
    if (!isFinite(value)) throw new CalcError('계산 결과가 너무 큽니다.');
    return value === 0 ? 0 : value;
  }

  /** 괄호가 닫히지 않았으면 채워서 계산 (입력 중 미리보기용) */
  function evalCalculationLenient(src) {
    try {
      return evalCalculation(src);
    } catch (e) {
      var balanced = balanceCalcParens(src);
      if (balanced !== String(src == null ? '' : src)) return evalCalculation(balanced);
      throw e;
    }
  }

  /* ===================== 7. 퍼센트 계산 ===================== */

  /** A의 B% */
  function percentOf(base, pct) {
    var a = Number(base), b = Number(pct);
    if (!isFinite(a) || !isFinite(b)) return null;
    return a * b / 100;
  }

  /** A는 B의 몇 %인가 */
  function percentRatio(part, whole) {
    var a = Number(part), b = Number(whole);
    if (!isFinite(a) || !isFinite(b) || b === 0) return null;
    return a / b * 100;
  }

  /** A에서 B로 변했을 때 증감률(%) */
  function percentChange(from, to) {
    var a = Number(from), b = Number(to);
    if (!isFinite(a) || !isFinite(b) || a === 0) return null;
    return (b - a) / a * 100;
  }

  /** 정가에서 할인: 할인 금액과 판매가 */
  function discountOf(price, pct) {
    var p = Number(price), r = Number(pct);
    if (!isFinite(p) || !isFinite(r)) return null;
    var cut = p * r / 100;
    return { discount: cut, final: p - cut };
  }

  /* ===================== 8. 기타 ===================== */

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
    safeFilename: safeFilename,
    CalcError: CalcError,
    formatCalcNumber: formatCalcNumber,
    formatCalcExpression: formatCalcExpression,
    balanceCalcParens: balanceCalcParens,
    tokenizeCalc: tokenizeCalc,
    evalCalculation: evalCalculation,
    evalCalculationLenient: evalCalculationLenient,
    percentOf: percentOf,
    percentRatio: percentRatio,
    percentChange: percentChange,
    discountOf: discountOf
  };
});
