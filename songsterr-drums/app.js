'use strict';
(function () {

  var STEPS = 32;
  var LOOKAHEAD = 0.12;
  var TICK_MS = 30;
  var MISS_WINDOW = 0.22;
  var PERFECT = 0.06;
  var GOOD = 0.12;

  var INSTRUMENTS = [
    { id: 'kick',  name: 'Kick',   key: ' ', label: '␣', color: '#ff5252' },
    { id: 'snare', name: 'Snare',  key: 's', label: 'S', color: '#ffd740' },
    { id: 'hihat', name: 'Hi-Hat', key: 'h', label: 'H', color: '#69f0ae' },
    { id: 'crash', name: 'Crash',  key: 'c', label: 'C', color: '#40c4ff' },
    { id: 'ride',  name: 'Ride',   key: 'r', label: 'R', color: '#b388ff' },
    { id: 'tom1',  name: 'Tom 1',  key: '1', label: '1', color: '#ff8a65' },
    { id: 'tom2',  name: 'Tom 2',  key: '2', label: '2', color: '#ffab40' },
    { id: 'tom3',  name: 'Tom 3',  key: '3', label: '3', color: '#e040fb' }
  ];

  var KEYMAP = {};
  INSTRUMENTS.forEach(function (i) { KEYMAP[i.key] = i.id; });
  var INST_BY_ID = {};
  INSTRUMENTS.forEach(function (i) { INST_BY_ID[i.id] = i; });

  var S = {
    song: null,
    steps: null,
    playing: false,
    mode: 'play',
    loop: true,
    click: true,
    countIn: true,
    tempo: 1.0,
    step: 0,
    nextTime: 0,
    timer: null,
    stepTimes: {},
    pending: [],
    score: 0,
    streak: 0,
    judged: 0
  };

  var actx = null;
  var master = null;
  var noiseBuf = null;

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    home: $('screen-home'),
    player: $('screen-player'),
    songList: $('song-list'),
    back: $('btn-back'),
    title: $('p-title'),
    bpm: $('p-bpm'),
    modeListen: $('btn-mode-listen'),
    modePlay: $('btn-mode-play'),
    score: $('s-score'),
    streak: $('s-streak'),
    acc: $('s-acc'),
    judge: $('s-judge'),
    canvas: $('lanes'),
    kit: $('kit'),
    start: $('btn-start'),
    tempo: $('tempo'),
    tempoLabel: $('tempo-label'),
    loop: $('btn-loop'),
    click: $('btn-click'),
    countin: $('btn-countin')
  };
  var ctx = els.canvas.getContext('2d');

  function initAudio() {
    if (!actx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      actx = new AC();
      master = actx.createGain();
      master.gain.value = 0.9;
      master.connect(actx.destination);
      noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (actx.state === 'suspended') actx.resume();
  }

  function now() {
    return (actx && actx.state === 'running') ? actx.currentTime : performance.now() / 1000;
  }

  function playKick(t) {
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.3);
    var n = actx.createBufferSource(); n.buffer = noiseBuf;
    var hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1000;
    var g2 = actx.createGain();
    g2.gain.setValueAtTime(0.35, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    n.connect(hp); hp.connect(g2); g2.connect(master);
    n.start(t); n.stop(t + 0.04);
  }

  function playSnare(t) {
    var n = actx.createBufferSource(); n.buffer = noiseBuf;
    var bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.8;
    var g = actx.createGain();
    g.gain.setValueAtTime(0.7, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    n.connect(bp); bp.connect(g); g.connect(master);
    n.start(t); n.stop(t + 0.2);
    var o = actx.createOscillator(), g2 = actx.createGain();
    o.type = 'triangle'; o.frequency.value = 190;
    g2.gain.setValueAtTime(0.4, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(g2); g2.connect(master);
    o.start(t); o.stop(t + 0.1);
  }

  function playHiHat(t) {
    var n = actx.createBufferSource(); n.buffer = noiseBuf;
    var hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7500;
    var g = actx.createGain();
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    n.connect(hp); hp.connect(g); g.connect(master);
    n.start(t); n.stop(t + 0.06);
  }

  function playCrash(t) {
    var n = actx.createBufferSource(); n.buffer = noiseBuf;
    var hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5000;
    var g = actx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    n.connect(hp); hp.connect(g); g.connect(master);
    n.start(t); n.stop(t + 1);
    [540, 812, 1210].forEach(function (f) {
      var o = actx.createOscillator(), g2 = actx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g2.gain.setValueAtTime(0.12, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(g2); g2.connect(master);
      o.start(t); o.stop(t + 0.55);
    });
  }

  function playRide(t) {
    var n = actx.createBufferSource(); n.buffer = noiseBuf;
    var hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6000;
    var g = actx.createGain();
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    n.connect(hp); hp.connect(g); g.connect(master);
    n.start(t); n.stop(t + 0.65);
    var o = actx.createOscillator(), g2 = actx.createGain();
    o.type = 'sine'; o.frequency.value = 620;
    g2.gain.setValueAtTime(0.18, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(g2); g2.connect(master);
    o.start(t); o.stop(t + 0.45);
  }

  function playTom(t, base) {
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * 0.55, t + 0.1);
    g.gain.setValueAtTime(0.8, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.25);
  }

  function playClick(t, accent) {
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = 'square';
    o.frequency.value = accent ? 1320 : 880;
    g.gain.setValueAtTime(accent ? 0.25 : 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.06);
  }

  function playInstrument(id, t) {
    if (id === 'kick') playKick(t);
    else if (id === 'snare') playSnare(t);
    else if (id === 'hihat') playHiHat(t);
    else if (id === 'crash') playCrash(t);
    else if (id === 'ride') playRide(t);
    else if (id === 'tom1') playTom(t, 220);
    else if (id === 'tom2') playTom(t, 180);
    else if (id === 'tom3') playTom(t, 140);
  }

  function parsePattern(dsl) {
    var steps = [];
    for (var i = 0; i < STEPS; i++) steps.push([]);
    dsl.split(';').forEach(function (part) {
      var kv = part.split(':');
      if (kv.length !== 2) return;
      var id = kv[0].trim();
      if (!INST_BY_ID[id]) return;
      kv[1].split(',').forEach(function (n) {
        var s = parseInt(n.trim(), 10);
        if (s >= 0 && s < STEPS) steps[s].push(id);
      });
    });
    return steps;
  }

  function stepDur() {
    return 60 / (S.song.bpm * S.tempo) / 4;
  }

  function beatDur() {
    return 60 / (S.song.bpm * S.tempo);
  }

  function schedulerTick() {
    while (S.nextTime < actx.currentTime + LOOKAHEAD) {
      scheduleStep(S.step, S.nextTime);
      advanceStep();
    }
  }

  function advanceStep() {
    S.step++;
    if (S.step >= STEPS) {
      if (S.loop) {
        S.step = 0;
      } else {
        var endAt = S.nextTime;
        setTimeout(function () {
          if (S.playing && !S.loop && S.step >= STEPS) stopPlay();
        }, Math.max(0, (endAt - actx.currentTime) * 1000) + 60);
      }
    }
    S.nextTime += stepDur();
  }

  function scheduleStep(step, t) {
    if (step < 0) {
      if (S.click) playClick(t, step === -1);
      return;
    }
    if (step >= STEPS) return;
    S.stepTimes[step] = t;
    if (S.click) playClick(t, step % 4 === 0);
    S.steps[step].forEach(function (id) {
      playInstrument(id, t);
      flashPadLater(id, t);
      if (S.mode === 'play') S.pending.push({ id: id, t: t, judged: false });
    });
  }

  function startPlay() {
    if (!S.song) return;
    initAudio();
    S.playing = true;
    S.step = S.countIn ? -4 : 0;
    S.nextTime = actx.currentTime + 0.08;
    S.stepTimes = {};
    S.pending = [];
    S.score = 0;
    S.streak = 0;
    S.judged = 0;
    updateScore();
    els.start.textContent = '⏹ Stopp';
    S.timer = setInterval(schedulerTick, TICK_MS);
  }

  function stopPlay() {
    S.playing = false;
    if (S.timer) clearInterval(S.timer);
    S.timer = null;
    els.start.textContent = '▶ Start';
    saveResult();
  }

  function tap(id) {
    initAudio();
    var t = actx.currentTime;
    playInstrument(id, t);
    flashPadNow(id);
    if (!S.playing || S.mode !== 'play') return;
    var best = null, bestAbs = Infinity;
    for (var i = 0; i < S.pending.length; i++) {
      var p = S.pending[i];
      if (p.id !== id || p.judged) continue;
      var a = Math.abs(t - p.t);
      if (a < bestAbs) { bestAbs = a; best = p; }
    }
    if (best && bestAbs <= MISS_WINDOW) {
      for (var j = 0; j < S.pending.length; j++) {
        var q = S.pending[j];
        if (!q.judged && Math.abs(q.t - best.t) <= 0.04) q.judged = true;
      }
      judge(t - best.t);
    }
  }

  function judge(dt) {
    var a = Math.abs(dt), pts, label, cls;
    if (a <= PERFECT) { pts = 100; label = 'PERFEKT'; cls = 'perfect'; S.streak++; }
    else if (a <= GOOD) { pts = 60; label = 'GUT'; cls = 'good'; S.streak++; }
    else if (dt < 0) { pts = 25; label = 'ZU FRÜH'; cls = 'early'; S.streak = 0; }
    else { pts = 25; label = 'ZU SPÄT'; cls = 'late'; S.streak = 0; }
    S.score += pts;
    S.judged++;
    showJudge(label, cls);
    updateScore();
  }

  function checkMissed() {
    if (!S.playing || S.mode !== 'play') return;
    var t = now();
    var missed = false;
    for (var i = 0; i < S.pending.length; i++) {
      var p = S.pending[i];
      if (!p.judged && p.t < t - MISS_WINDOW) {
        p.judged = true;
        S.judged++;
        S.streak = 0;
        missed = true;
      }
    }
    if (missed) {
      showJudge('VERPASST', 'miss');
      updateScore();
    }
  }

  function accuracy() {
    return S.judged > 0 ? S.score / (S.judged * 100) : 1;
  }

  function updateScore() {
    els.score.textContent = S.score;
    els.streak.textContent = S.streak;
    els.acc.textContent = Math.round(accuracy() * 100) + '%';
  }

  function showJudge(label, cls) {
    els.judge.textContent = label;
    els.judge.className = 'judge show ' + cls;
  }

  function loadProgress() {
    try { return JSON.parse(localStorage.getItem('drumflow_v1')) || {}; }
    catch (e) { return {}; }
  }

  function saveResult() {
    if (!S.song || S.mode !== 'play' || S.judged < 8) return;
    var acc = accuracy();
    var stars = acc >= 0.9 ? 3 : acc >= 0.75 ? 2 : acc >= 0.5 ? 1 : 0;
    var prog = loadProgress();
    var prev = prog[S.song.id] || { acc: 0, stars: 0 };
    prog[S.song.id] = { acc: Math.max(prev.acc, acc), stars: Math.max(prev.stars, stars) };
    try { localStorage.setItem('drumflow_v1', JSON.stringify(prog)); } catch (e) {}
  }

  function diffLabel(d) {
    return d === 1 ? '🟢 Leicht' : d === 2 ? '🟡 Mittel' : '🔴 Schwer';
  }

  function renderHome() {
    var prog = loadProgress();
    els.songList.innerHTML = '';
    SONGS.forEach(function (song) {
      var p = prog[song.id];
      var card = document.createElement('button');
      card.className = 'song-card';
      var stars = p ? '★'.repeat(p.stars) + '☆'.repeat(3 - p.stars) : '☆☆☆';
      card.innerHTML =
        '<h2></h2>' +
        '<div class="song-meta"><span class="bpm-badge">' + song.bpm + ' BPM</span>' +
        '<span class="diff-badge diff-' + song.diff + '">' + diffLabel(song.diff) + '</span></div>' +
        '<div class="song-progress"><span class="stars">' + stars + '</span>' +
        (p ? ' · Best: ' + Math.round(p.acc * 100) + '%' : ' · Noch nicht gespielt') + '</div>';
      card.querySelector('h2').textContent = song.title;
      card.addEventListener('click', function () { openPlayer(song); });
      els.songList.appendChild(card);
    });
  }

  function openPlayer(song) {
    S.song = song;
    S.steps = parsePattern(song.pattern);
    S.pending = [];
    S.score = 0;
    S.streak = 0;
    S.judged = 0;
    els.title.textContent = song.title;
    els.bpm.textContent = song.bpm + ' BPM · ' + diffLabel(song.diff);
    els.home.classList.remove('active');
    els.player.classList.add('active');
    updateScore();
    updateTempoLabel();
    resizeCanvas();
  }

  function goHome() {
    if (S.playing) stopPlay();
    els.player.classList.remove('active');
    els.home.classList.add('active');
    renderHome();
  }

  function buildKit() {
    els.kit.innerHTML = '';
    INSTRUMENTS.forEach(function (inst) {
      var pad = document.createElement('button');
      pad.className = 'pad';
      pad.dataset.id = inst.id;
      pad.style.borderColor = inst.color + '55';
      pad.innerHTML = '<span class="pad-name"></span><span class="pad-key"></span>';
      pad.querySelector('.pad-name').textContent = inst.name;
      pad.querySelector('.pad-key').textContent = 'Taste: ' + (inst.key === ' ' ? 'Leertaste' : inst.key.toUpperCase());
      pad.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        tap(inst.id);
      });
      els.kit.appendChild(pad);
    });
  }

  function padEl(id) {
    return els.kit.querySelector('.pad[data-id="' + id + '"]');
  }

  function flashPadNow(id) {
    var el = padEl(id);
    if (!el) return;
    el.classList.add('hit');
    el.style.borderColor = INST_BY_ID[id].color;
    setTimeout(function () {
      el.classList.remove('hit');
      el.style.borderColor = INST_BY_ID[id].color + '55';
    }, 140);
  }

  function flashPadLater(id, t) {
    var delay = Math.max(0, (t - now()) * 1000);
    setTimeout(function () { flashPadNow(id); }, delay);
  }

  function resizeCanvas() {
    var dpr = window.devicePixelRatio || 1;
    var w = els.canvas.clientWidth, h = els.canvas.clientHeight;
    els.canvas.width = Math.round(w * dpr);
    els.canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    requestAnimationFrame(draw);
    checkMissed();
    if (!S.song) return;
    var w = els.canvas.clientWidth, h = els.canvas.clientHeight;
    if (els.canvas.width !== Math.round(w * (window.devicePixelRatio || 1))) resizeCanvas();
    ctx.clearRect(0, 0, w, h);

    var rows = INSTRUMENTS.length;
    var rowH = h / rows;
    var t = now();

    for (var r = 0; r < rows; r++) {
      var y = r * rowH + rowH / 2;
      if (r % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.025)';
        ctx.fillRect(0, r * rowH, w, rowH);
      }
      ctx.fillStyle = '#9a9aad';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(INSTRUMENTS[r].name, 8, y);
    }

    var nowX, pps;
    if (S.playing) {
      nowX = w * 0.22;
      pps = (w * 0.74) / (2 * beatDur());
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(nowX, 0);
      ctx.lineTo(nowX, h);
      ctx.stroke();
    } else {
      nowX = 0;
      pps = 0;
    }

    var margin = 46;
    for (var s = 0; s < STEPS; s++) {
      var x;
      if (S.playing && S.stepTimes[s] !== undefined) {
        x = nowX + (S.stepTimes[s] - t) * pps;
      } else {
        x = margin + (s + 0.5) * ((w - margin - 12) / STEPS);
      }
      if (x < -20 || x > w + 20) continue;
      if (s % 4 === 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (var k = 0; k < S.steps[s].length; k++) {
        var inst = INST_BY_ID[S.steps[s][k]];
        var rowIdx = INSTRUMENTS.indexOf(inst);
        var cy = rowIdx * rowH + rowH / 2;
        var rad = Math.min(rowH * 0.32, 13);
        ctx.beginPath();
        ctx.arc(x, cy, rad, 0, Math.PI * 2);
        ctx.fillStyle = inst.color;
        ctx.fill();
        ctx.fillStyle = '#121218';
        ctx.font = 'bold ' + Math.round(rad) + 'px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(inst.label, x, cy + 0.5);
      }
    }

    if (!S.playing) {
      ctx.fillStyle = '#9a9aad';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('2 Takte · 32 Sechzehntel – starte die Wiedergabe', w / 2, h - 10);
    }
  }

  function updateTempoLabel() {
    var v = parseInt(els.tempo.value, 10);
    els.tempoLabel.textContent = v + '%' + (S.song ? ' (' + Math.round(S.song.bpm * v / 100) + ' BPM)' : '');
  }

  els.back.addEventListener('click', goHome);
  els.start.addEventListener('click', function () {
    if (S.playing) stopPlay(); else startPlay();
  });
  els.modeListen.addEventListener('click', function () {
    S.mode = 'listen';
    els.modeListen.classList.add('active');
    els.modePlay.classList.remove('active');
  });
  els.modePlay.addEventListener('click', function () {
    S.mode = 'play';
    els.modePlay.classList.add('active');
    els.modeListen.classList.remove('active');
  });
  els.tempo.addEventListener('input', function () {
    S.tempo = parseInt(els.tempo.value, 10) / 100;
    updateTempoLabel();
  });
  els.loop.addEventListener('click', function () {
    S.loop = !S.loop;
    els.loop.classList.toggle('active', S.loop);
  });
  els.click.addEventListener('click', function () {
    S.click = !S.click;
    els.click.classList.toggle('active', S.click);
  });
  els.countin.addEventListener('click', function () {
    S.countIn = !S.countIn;
    els.countin.classList.toggle('active', S.countIn);
  });

  window.addEventListener('keydown', function (e) {
    if (!els.player.classList.contains('active')) return;
    if (e.repeat) return;
    var id = KEYMAP[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (id) {
      e.preventDefault();
      tap(id);
    }
  });

  window.addEventListener('resize', resizeCanvas);

  buildKit();
  renderHome();
  resizeCanvas();
  draw();

})();
