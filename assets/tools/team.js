/* 팀 나누기·랜덤 추첨 */
(function () {
  'use strict';
  var $ = UI.$;
  var namesInput = $('#namesInput');
  var teamCountEl = $('#teamCount');
  var winnersCountEl = $('#winnersCount');
  var teamGrid = $('#teamGrid');
  var winnerList = $('#winnerList');
  var lastTeams = null;
  var lastWinners = [];
  var picking = false;

  function secureRng() {
    if (window.crypto && window.crypto.getRandomValues) {
      var buf = new Uint32Array(1);
      return function () {
        window.crypto.getRandomValues(buf);
        return buf[0] / 4294967296;
      };
    }
    return Math.random;
  }

  function names() { return Core.parseNames(namesInput.value); }

  function updateCount() {
    var n = names().length;
    $('#participantCount').textContent = '(' + n + '명)';
  }

  function clampInt(value, min, max, fallback) {
    var n = Math.floor(Number(value));
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function makeTeams() {
    var list = names();
    if (list.length < 2) { UI.toast('참가자를 2명 이상 입력해 주세요.'); return; }
    var want = clampInt(teamCountEl.value, 2, 20, 2);
    if (want > list.length) want = list.length;
    teamCountEl.value = want;

    var rng = secureRng();
    var teams = Core.splitTeams(list, want, rng);
    lastTeams = teams;

    teamGrid.textContent = '';
    teams.forEach(function (team, i) {
      var card = document.createElement('div');
      card.className = 'team-card';
      var h = document.createElement('h3');
      h.textContent = (i + 1) + '팀 · ' + team.length + '명';
      var ol = document.createElement('ol');
      team.forEach(function (name) {
        var li = document.createElement('li');
        li.textContent = name;
        ol.appendChild(li);
      });
      card.appendChild(h);
      card.appendChild(ol);
      teamGrid.appendChild(card);
    });
  }

  function teamsToText() {
    if (!lastTeams) return '';
    return lastTeams.map(function (team, i) {
      return (i + 1) + '팀: ' + team.join(', ');
    }).join('\n');
  }

  function renderWinners(list) {
    winnerList.textContent = '';
    list.forEach(function (name, i) {
      var li = document.createElement('li');
      var rank = document.createElement('span');
      rank.className = 'rank';
      rank.textContent = String(i + 1);
      li.appendChild(rank);
      li.appendChild(document.createTextNode(name));
      winnerList.appendChild(li);
    });
  }

  async function pick() {
    if (picking) return;
    var list = names();
    if (!list.length) { UI.toast('참가자를 입력해 주세요.'); return; }
    var count = clampInt(winnersCountEl.value, 1, list.length, 1);
    winnersCountEl.value = count;

    picking = true;
    $('#pickWinners').disabled = true;
    var rng = secureRng();

    // 짧은 추첨 연출 (0.7초)
    var ticks = 8;
    for (var t = 0; t < ticks; t++) {
      var fake = Core.shuffle(list, rng).slice(0, count);
      renderWinners(fake);
      await new Promise(function (r) { setTimeout(r, t < 5 ? 60 : 110); });
    }

    lastWinners = Core.pickWinners(list, count, rng);
    renderWinners(lastWinners);
    picking = false;
    $('#pickWinners').disabled = false;
    UI.toast(count + '명을 뽑았습니다.');
  }

  namesInput.addEventListener('input', function () {
    updateCount();
    lastTeams = null;
  });

  $('#sampleNames').addEventListener('click', function () {
    namesInput.value = ['김민수', '이서연', '박준호', '최지우', '정하늘', '한지민', '오세훈', '윤아름'].join('\n');
    updateCount();
    UI.toast('예시 이름 8명을 넣었습니다.');
  });

  $('#clearNames').addEventListener('click', function () {
    namesInput.value = '';
    lastTeams = null;
    lastWinners = [];
    teamGrid.textContent = '';
    winnerList.textContent = '';
    updateCount();
  });

  $('#makeTeams').addEventListener('click', makeTeams);
  $('#reshuffleTeams').addEventListener('click', makeTeams);

  $('#copyTeams').addEventListener('click', function () {
    var text = teamsToText();
    if (!text) { UI.toast('먼저 팀을 나눠 주세요.'); return; }
    UI.copy(text, '팀 편성 결과를 복사했습니다.');
  });

  $('#pickWinners').addEventListener('click', pick);

  $('#copyWinners').addEventListener('click', function () {
    if (!lastWinners.length) { UI.toast('먼저 당첨자를 뽑아 주세요.'); return; }
    UI.copy(lastWinners.join(', '), '당첨자를 복사했습니다.');
  });

  updateCount();
})();
