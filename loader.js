// Start screen (web only): a cassette that spins while the game downloads and the room is built,
// then a START button. The click also unlocks sound in the browser, so music can start at once.
// Godot talks to it through window.__ylPct (0-100, room build), __ylLang, __ylReady;
// it reads window.__ylStart to know the player pressed start.
(function () {
  var T = {
    az: { dl: 'Yüklənir', build: 'Otaq qurulur', ready: 'Hazırdır', go: '▶ BAŞLA', hint: 'klik et və ya istənilən düyməni bas · səsi aç 🎧', sub: 'Oyun Tərtibatçısı Portfolio',
          tips: ['Kaseti götür və televizora at', 'Sol tərəfdəki plak çalara klik et: mahnı dəyişir', 'Rəfdəki ikonlar sosial hesablara aparır', 'Yuxarıdakı kitablara klik et: dil dəyişir', 'Otaqdakı hər əşya bir şey edir: ördəyi də yoxla'] },
    en: { dl: 'Loading', build: 'Building the room', ready: 'Ready', go: '▶ START', hint: 'click or press any key · sound on 🎧', sub: 'Game Developer Portfolio',
          tips: ['Grab a cassette and drop it into the TV', 'Click the record player on the left to change the song', 'The icons on the shelf open the social pages', 'Click the books at the top to change the language', 'Every object in the room does something: try the duck'] },
    tr: { dl: 'Yükleniyor', build: 'Oda hazırlanıyor', ready: 'Hazır', go: '▶ BAŞLA', hint: 'tıkla ya da bir tuşa bas · sesi aç 🎧', sub: 'Oyun Geliştirici Portfolyosu',
          tips: ['Bir kaseti al ve televizyona bırak', 'Soldaki pikaba tıkla: şarkı değişir', 'Raftaki simgeler sosyal hesaplara götürür', 'Üstteki kitaplara tıkla: dil değişir', 'Odadaki her eşya bir şey yapar: ördeği de dene'] },
    ru: { dl: 'Загрузка', build: 'Собираем комнату', ready: 'Готово', go: '▶ СТАРТ', hint: 'нажмите или любую клавишу · включите звук 🎧', sub: 'Портфолио разработчика игр',
          tips: ['Возьмите кассету и вставьте её в телевизор', 'Нажмите на проигрыватель слева, чтобы сменить песню', 'Значки на полке ведут на соцсети', 'Нажмите на книги вверху, чтобы сменить язык', 'Каждый предмет в комнате что-то делает: попробуйте утку'] }
  };
  var nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
  var lang = T[nav] ? nav : 'en';

  // remember every AudioContext the engine makes, to resume it inside the START click
  var ctxs = [];
  ['AudioContext', 'webkitAudioContext'].forEach(function (name) {
    var C = window[name];
    if (!C) return;
    var W = function (a, b) { var c = new C(a, b); ctxs.push(c); return c; };
    W.prototype = C.prototype;
    window[name] = W;
  });

  function build() {
    var el = document.createElement('div');
    el.id = 'yl';
    el.innerHTML =
      '<h1>YUNUS MEHRƏLİYEV</h1><div class="sub"></div>' +
      '<div class="tape"><div class="label"><b>YM</b><span>PORTFOLIO</span></div><div class="win"></div>' +
      '<div class="reel l"></div><div class="reel r"></div></div>' +
      '<div class="bar">' + new Array(21).join('<i></i>') + '</div>' +
      '<div class="phase"></div><button class="go" type="button"></button><div class="hint"></div><div class="tip"></div><div class="err"></div>';
    document.body.appendChild(el);
    var q = function (s) { return el.querySelector(s); };
    var segs = el.querySelectorAll('.bar i');
    var tipI = Math.floor(Math.random() * 5), tipT = 0, shown = -1, ready = false, started = false;

    function text() {
      var t = T[lang];
      q('.sub').textContent = t.sub;
      q('.go').textContent = t.go;
      q('.hint').textContent = ready ? t.hint : '';
      q('.tip').textContent = t.tips[tipI % t.tips.length];
    }
    function start() {
      if (!ready || started) return;
      started = true;
      window.__ylStart = true;
      ctxs.forEach(function (c) { try { c.resume(); } catch (e) {} });
      el.classList.add('out');
      setTimeout(function () { el.remove(); }, 800);
    }
    q('.go').addEventListener('click', start);
    el.addEventListener('pointerup', start);
    document.addEventListener('keydown', function (e) { if (ready && !started) { e.preventDefault(); start(); } }, true);
    text();

    var timer = setInterval(function () {
      if (window.__ylLang && T[window.__ylLang] && window.__ylLang !== lang) { lang = window.__ylLang; text(); }
      var t = T[lang], pct = 0, phase = t.dl;
      var prog = document.getElementById('status-progress');
      if (prog && prog.max > 0) pct = 70 * prog.value / prog.max;
      if (typeof window.__ylPct === 'number') { pct = 70 + 0.3 * window.__ylPct; phase = t.build; }
      else if (!prog && window.__ylLang) { pct = 70; phase = t.build; }
      if (window.__ylReady && !ready) { ready = true; el.classList.add('ready'); q('.phase').textContent = t.ready; text(); }
      if (!ready) q('.phase').textContent = phase + '  ' + Math.round(pct) + '%';
      var on = Math.round(pct / 5);
      if (on !== shown) { shown = on; for (var i = 0; i < segs.length; i++) segs[i].classList.toggle('on', i < on); }
      if (++tipT % 35 === 0) { tipI++; text(); }
      var note = document.getElementById('status-notice');
      if (note && note.textContent.trim() && getComputedStyle(note).display !== 'none') q('.err').textContent = note.textContent;
      if (started) clearInterval(timer);
    }, 120);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
