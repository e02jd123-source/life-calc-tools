/*!
 * 연봉 실수령액 계산기 — 2026년 기준 4대보험·소득세 계산 로직 + 화면 UI
 * 브라우저(window.SalaryCore)와 테스트(node require / QuickJS) 양쪽에서 동작합니다.
 * 모든 계산은 브라우저 안에서만 이루어지며 입력값은 전송·저장되지 않습니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SalaryCore = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ===================== 2026년 기준 요율 ===================== */
  /* 출처: 보건복지부 고시(건강보험 7.19%·장기요양 0.9448%), 국민연금법(9.5%, 2026.7~ 기준소득월액 41만~659만),
     고용보험법(실업급여 1.8% 중 근로자 0.9%), 소득세법 제47조·제55조·제59조, 소득세법 시행령 별표 2(간이세액표). */

  var RATES_2026 = {
    year: 2026,
    pension: {
      employeeRate: 0.0475,      // 국민연금 총 9.5% 중 근로자 4.75%
      minBase: 410000,            // 기준소득월액 하한 (2026.7.1~2027.6.30)
      maxBase: 6590000            // 기준소득월액 상한
    },
    health: {
      employeeRate: 0.03595,      // 건강보험 총 7.19% 중 근로자 3.595%
      maxEmployee: 4591740        // 보수월액보험료 근로자 부담 상한(월)
    },
    care: {
      rate: 0.1314                // 장기요양보험료 = 건강보험료 × 13.14%
    },
    employment: {
      employeeRate: 0.009         // 고용보험(실업급여) 근로자 0.9%
    },
    mealTaxFreeLimit: 200000,     // 비과세 식대 한도(월 20만원)
    localTaxRate: 0.1             // 지방소득세 = 소득세의 10%
  };

  /* ===================== 공통 ===================== */
  function floor10(n) {
    if (!isFinite(n) || n <= 0) return 0;
    // 부동소수점 오차(예: 3,000,000×0.9% = 26999.999…)로 10원이 깎이지 않도록 보정
    return Math.floor((n + 0.000001) / 10) * 10;
  }

  function fmt(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '-';
    var s = String(Math.round(n));
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s;
  }

  function fmtMan(n) {
    // 원 단위 금액을 '만원' 표기로 (표용)
    if (!isFinite(n)) return '-';
    var man = n / 10000;
    if (Math.abs(man - Math.round(man)) < 1e-9) return fmt(Math.round(man));
    return man.toFixed(1);
  }

  /* ===================== 4대보험 ===================== */
  function pensionBase(monthlyTaxable) {
    var base = Math.floor(monthlyTaxable / 1000) * 1000; // 천원 미만 절사
    if (base < RATES_2026.pension.minBase) base = RATES_2026.pension.minBase;
    if (base > RATES_2026.pension.maxBase) base = RATES_2026.pension.maxBase;
    return base;
  }

  function insurance(monthlyTaxable) {
    var taxable = Math.max(0, monthlyTaxable);
    var pBase = pensionBase(taxable);
    var pension = floor10(pBase * RATES_2026.pension.employeeRate);
    var health = floor10(taxable * RATES_2026.health.employeeRate);
    if (health > RATES_2026.health.maxEmployee) {
      health = RATES_2026.health.maxEmployee;
    }
    var care = floor10(health * RATES_2026.care.rate);
    var employment = floor10(taxable * RATES_2026.employment.employeeRate);
    return {
      pensionBase: pBase,
      pension: pension,
      health: health,
      care: care,
      employment: employment,
      total: pension + health + care + employment
    };
  }

  /* ===================== 소득세 ===================== */

  // 근로소득공제 (소득세법 제47조, 한도 2,000만원)
  function earnedIncomeDeduction(annualGross) {
    var g = Math.max(0, annualGross);
    var d;
    if (g <= 5000000) d = g * 0.7;
    else if (g <= 15000000) d = 3500000 + (g - 5000000) * 0.4;
    else if (g <= 45000000) d = 7500000 + (g - 15000000) * 0.15;
    else if (g <= 100000000) d = 12000000 + (g - 45000000) * 0.05;
    else d = 14750000 + (g - 100000000) * 0.02;
    return Math.min(d, 20000000);
  }

  // 간이세액표가 반영하는 '특별소득공제 및 특별세액공제 중 일부' 계산식
  // (소득세법 시행령 별표 2 제1호)
  function specialDeduction(annualGross, dependents) {
    var g = Math.max(0, annualGross);
    var fam = Math.max(1, Math.min(11, dependents || 1));
    var base, rate;
    if (fam === 1) { base = 3100000; rate = 0.04; }
    else if (fam === 2) { base = 3600000; rate = 0.04; }
    else { base = 5000000; rate = 0.07; }

    var s;
    if (g <= 30000000) {
      s = base + g * rate;
      if (fam >= 3 && g > 40000000) s += (g - 40000000) * 0.04;
    } else if (g <= 45000000) {
      s = base + g * rate - (g - 30000000) * 0.05;
    } else if (g <= 70000000) {
      s = base + g * (fam === 1 ? 0.015 : fam === 2 ? 0.02 : 0.05);
    } else if (g <= 120000000) {
      s = base + g * (fam === 1 ? 0.005 : fam === 2 ? 0.01 : 0.03);
    } else {
      // 1억 2,000만원 초과 구간은 표에서 별도 계산식을 쓰므로, 초과 직전 값을 동결해 사용
      s = base + 120000000 * (fam === 1 ? 0.005 : fam === 2 ? 0.01 : 0.03);
    }
    return Math.max(0, s);
  }

  // 종합소득세 기본세율 (산출세액 = 과세표준 × 세율 − 누진공제)
  var TAX_BRACKETS = [
    { upTo: 14000000, rate: 0.06, progressive: 0 },
    { upTo: 50000000, rate: 0.15, progressive: 1260000 },
    { upTo: 88000000, rate: 0.24, progressive: 5760000 },
    { upTo: 150000000, rate: 0.35, progressive: 15440000 },
    { upTo: 300000000, rate: 0.38, progressive: 19940000 },
    { upTo: 500000000, rate: 0.40, progressive: 25940000 },
    { upTo: 1000000000, rate: 0.42, progressive: 35940000 },
    { upTo: Infinity, rate: 0.45, progressive: 65940000 }
  ];

  function incomeTaxByRate(taxBase) {
    var b = Math.max(0, taxBase);
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      if (b <= TAX_BRACKETS[i].upTo) {
        return Math.max(0, b * TAX_BRACKETS[i].rate - TAX_BRACKETS[i].progressive);
      }
    }
    return 0;
  }

  // 근로소득세액공제 (소득세법 제59조)
  function earnedTaxCredit(tax, annualGross) {
    if (tax <= 0) return 0;
    var credit = tax <= 1300000 ? tax * 0.55 : 715000 + (tax - 1300000) * 0.3;
    var g = Math.max(0, annualGross);
    var limit;
    if (g <= 33000000) limit = 740000;
    else if (g <= 70000000) limit = Math.max(660000, 740000 - (g - 33000000) * 0.008);
    else if (g <= 120000000) limit = Math.max(500000, 660000 - (g - 70000000) * 0.5);
    else limit = Math.max(200000, 500000 - (g - 120000000) * 0.5);
    return Math.min(credit, limit);
  }

  // 8세 이상 20세 이하 자녀 수에 따른 월 세액 차감 (간이세액표 제3호)
  function childMonthlyCredit(children) {
    var n = Math.max(0, Math.floor(children || 0));
    if (n <= 0) return 0;
    if (n === 1) return 20830;
    if (n === 2) return 45830;
    return 45830 + (n - 2) * 33330;
  }

  /* ===================== 핵심 계산 =====================
     options:
       monthlyGross   세전 월 급여(원) — 연봉 입력 시 연봉/12
       mealAllowance  비과세 식대(월, 원). 20만원 초과분은 과세
       dependents     공제대상가족 수(본인 포함, 1~11)
       children       8~20세 자녀 수(0~)
       withholdingRate 원천징수 비율(0.8 / 1.0 / 1.2)
  */
  function calcSalary(options) {
    var o = options || {};
    var monthlyGross = Math.max(0, Math.round(Number(o.monthlyGross) || 0));
    var mealInput = Math.max(0, Math.round(Number(o.mealAllowance) || 0));
    var meal = Math.min(mealInput, RATES_2026.mealTaxFreeLimit, monthlyGross);
    var monthlyTaxable = Math.max(0, monthlyGross - meal);
    var annualGross = monthlyTaxable * 12;

    var ins = insurance(monthlyTaxable);

    var dependents = Math.max(1, Math.min(11, Math.round(Number(o.dependents) || 1)));
    var children = Math.max(0, Math.round(Number(o.children) || 0));
    var rate = Number(o.withholdingRate);
    if (rate !== 0.8 && rate !== 1.2) rate = 1.0;

    var earnedDed = earnedIncomeDeduction(annualGross);
    var basicDed = 1500000 * dependents;
    var pensionDed = ins.pension * 12;
    var specialDed = specialDeduction(annualGross, dependents);
    var taxBase = Math.max(0, annualGross - earnedDed - basicDed - pensionDed - specialDed);

    var computedTax = incomeTaxByRate(taxBase);
    var credit = earnedTaxCredit(computedTax, annualGross);
    var annualIncomeTax = Math.max(0, computedTax - credit);

    var monthlyBeforeCredit = annualIncomeTax / 12 * rate;
    var childCredit = Math.min(childMonthlyCredit(children), floor10(monthlyBeforeCredit));
    var incomeTax = Math.max(0, floor10(monthlyBeforeCredit) - childCredit);
    var localTax = floor10(incomeTax * RATES_2026.localTaxRate);
    var taxTotal = incomeTax + localTax;

    var insuranceTotal = ins.total;
    var totalDeduction = insuranceTotal + taxTotal;
    var netMonthly = monthlyGross - totalDeduction;

    return {
      monthlyGross: monthlyGross,
      mealAllowance: meal,
      monthlyTaxable: monthlyTaxable,
      annualGross: annualGross,
      pension: ins.pension,
      pensionBase: ins.pensionBase,
      health: ins.health,
      care: ins.care,
      employment: ins.employment,
      insuranceTotal: insuranceTotal,
      incomeTax: incomeTax,
      localTax: localTax,
      taxTotal: taxTotal,
      totalDeduction: totalDeduction,
      netMonthly: netMonthly,
      netAnnual: netMonthly * 12,
      annualDeduction: totalDeduction * 12,
      monthlyDeductionRate: monthlyGross > 0 ? (totalDeduction / monthlyGross) * 100 : 0,
      annualTaxBase: taxBase,
      annualComputedTax: computedTax,
      annualTaxCredit: credit,
      dependents: dependents,
      children: children,
      withholdingRate: rate
    };
  }

  /* ===================== 연봉 구간별 표 ===================== */
  function bandList() {
    var list = [];
    var a;
    for (a = 24000000; a <= 50000000; a += 2000000) list.push(a);
    for (a = 55000000; a <= 100000000; a += 5000000) list.push(a);
    for (a = 110000000; a <= 150000000; a += 10000000) list.push(a);
    return list;
  }

  function calcBands(options) {
    var o = options || {};
    return bandList().map(function (annual) {
      var r = calcSalary({
        monthlyGross: Math.round(annual / 12),
        mealAllowance: o.mealAllowance,
        dependents: o.dependents,
        children: o.children,
        withholdingRate: o.withholdingRate
      });
      return {
        annual: annual,
        monthlyGross: r.monthlyGross,
        insuranceTotal: r.insuranceTotal,
        taxTotal: r.taxTotal,
        totalDeduction: r.totalDeduction,
        netMonthly: r.netMonthly,
        netAnnual: r.netAnnual,
        deductionRate: r.monthlyDeductionRate
      };
    });
  }

  return {
    RATES_2026: RATES_2026,
    floor10: floor10,
    fmt: fmt,
    fmtMan: fmtMan,
    pensionBase: pensionBase,
    insurance: insurance,
    earnedIncomeDeduction: earnedIncomeDeduction,
    specialDeduction: specialDeduction,
    incomeTaxByRate: incomeTaxByRate,
    earnedTaxCredit: earnedTaxCredit,
    childMonthlyCredit: childMonthlyCredit,
    calcSalary: calcSalary,
    bandList: bandList,
    calcBands: calcBands
  };
});

/* ===================== 화면 UI ===================== */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var S = window.SalaryCore;
  if (!S) return;

  function $(id) { return document.getElementById(id); }
  function num(v) {
    if (v === null || typeof v === 'undefined') return 0;
    var s = String(v).replace(/[^0-9.\-]/g, '');
    var n = Number(s);
    return isFinite(n) ? n : 0;
  }

  var annualEl, monthlyEl, mealEl, depEl, childEl, rateEl, tableBody;
  var syncing = false;

  function readOptions() {
    return {
      mealAllowance: num(mealEl.value),
      dependents: num(depEl.value) || 1,
      children: num(childEl.value) || 0,
      withholdingRate: num(rateEl.value) / 100 || 1
    };
  }

  function paint() {
    var annualMan = num(annualEl.value);
    var monthly = Math.round(annualMan * 10000 / 12);
    var opts = readOptions();
    opts.monthlyGross = monthly;
    var r = S.calcSalary(opts);

    $('netMonthly').textContent = S.fmt(r.netMonthly) + '원';
    $('netSub').textContent = '연봉 ' + S.fmt(annualMan) + '만원 · 월 급여(세전) ' + S.fmt(r.monthlyGross) +
      '원 · 공제 ' + S.fmt(r.totalDeduction) + '원 (' + r.monthlyDeductionRate.toFixed(1) + '%)';
    $('netAnnual').textContent = S.fmt(r.netAnnual) + '원';
    $('annualDeduction').textContent = S.fmt(r.annualDeduction) + '원';
    $('annualGrossOut').textContent = S.fmt(r.annualGross) + '원';
    $('monthlyGrossOut').textContent = S.fmt(r.monthlyGross) + '원';
    $('taxableOut').textContent = S.fmt(r.monthlyTaxable) + '원';

    $('bdGross').textContent = S.fmt(r.monthlyGross);
    $('bdMeal').textContent = r.mealAllowance > 0 ? '−' + S.fmt(r.mealAllowance) : '0';
    $('bdTaxable').textContent = S.fmt(r.monthlyTaxable);
    $('bdPension').textContent = S.fmt(r.pension);
    $('bdHealth').textContent = S.fmt(r.health);
    $('bdCare').textContent = S.fmt(r.care);
    $('bdEmployment').textContent = S.fmt(r.employment);
    $('bdIncomeTax').textContent = S.fmt(r.incomeTax);
    $('bdLocalTax').textContent = S.fmt(r.localTax);
    $('bdTotal').textContent = S.fmt(r.totalDeduction);
    $('bdNet').textContent = S.fmt(r.netMonthly);

    var note = $('calcNote');
    if (note) {
      note.textContent = r.withholdingRate === 1
        ? '2026년 요율·간이세액표 방식으로 계산한 추정치입니다.'
        : '원천징수 ' + Math.round(r.withholdingRate * 100) + '% 적용 추정치입니다. 연말정산에서 차액이 정산됩니다.';
    }

    paintBands(opts);
    return r;
  }

  function paintBands(opts) {
    if (!tableBody) return;
    var rows = S.calcBands(opts);
    var annualMan = num(annualEl.value);
    var html = '';
    rows.forEach(function (row) {
      var current = Math.abs(row.annual / 10000 - annualMan) < 100;
      html += '<tr class="salary-row' + (current ? ' is-current' : '') + '" data-annual="' + row.annual + '">' +
        '<th scope="row">' + S.fmtMan(row.annual) + '만원</th>' +
        '<td>' + S.fmt(row.monthlyGross) + '</td>' +
        '<td>' + S.fmt(row.insuranceTotal) + '</td>' +
        '<td>' + S.fmt(row.taxTotal) + '</td>' +
        '<td class="net">' + S.fmt(row.netMonthly) + '</td>' +
        '<td>' + row.deductionRate.toFixed(1) + '%</td>' +
        '</tr>';
    });
    tableBody.innerHTML = html;
  }

  function setAnnual(man) {
    if (!isFinite(man) || man < 0) man = 0;
    annualEl.value = String(Math.round(man));
    syncing = true;
    monthlyEl.value = S.fmt(Math.round(man * 10000 / 12));
    syncing = false;
    paint();
  }

  function init() {
    annualEl = $('salaryAnnual');
    monthlyEl = $('salaryMonthly');
    mealEl = $('mealAllowance');
    depEl = $('dependents');
    childEl = $('children');
    rateEl = $('withholdingRate');
    tableBody = $('salaryTableBody');
    if (!annualEl || !monthlyEl) return;

    var initial = 5000; // 만원
    annualEl.value = String(initial);
    monthlyEl.value = S.fmt(Math.round(initial * 10000 / 12));

    annualEl.addEventListener('input', function () {
      if (syncing) return;
      var man = num(annualEl.value);
      syncing = true;
      monthlyEl.value = S.fmt(Math.round(man * 10000 / 12));
      syncing = false;
      paint();
    });

    monthlyEl.addEventListener('input', function () {
      if (syncing) return;
      var m = num(monthlyEl.value);
      syncing = true;
      annualEl.value = String(Math.round(m * 12 / 10000));
      syncing = false;
      paint();
    });

    [mealEl, depEl, childEl, rateEl].forEach(function (el) {
      if (el) el.addEventListener('change', paint);
    });

    var chipRow = $('salaryChips');
    if (chipRow) {
      chipRow.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-salary]');
        if (!btn) return;
        setAnnual(Number(btn.getAttribute('data-salary')));
      });
    }

    if (tableBody) {
      tableBody.addEventListener('click', function (e) {
        var tr = e.target.closest('tr[data-annual]');
        if (!tr) return;
        setAnnual(Number(tr.getAttribute('data-annual')) / 10000);
      });
      tableBody.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var tr = e.target.closest('tr[data-annual]');
        if (!tr) return;
        e.preventDefault();
        setAnnual(Number(tr.getAttribute('data-annual')) / 10000);
      });
    }

    var copyBtn = $('copyNet');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var text = $('netMonthly').textContent.replace(/[^0-9]/g, '');
        if (window.UI && window.UI.copy) window.UI.copy(text, '월 실수령액을 복사했습니다');
      });
    }

    paint();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
