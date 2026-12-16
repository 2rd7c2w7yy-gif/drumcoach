    (function () {
      'use strict';
      // Debug: JS-Fehler als Toast sichtbar machen + Live-Handle fuer die Konsole
      window.addEventListener('error', function (e) {
        var t = document.getElementById('toast');
        if (t) { t.textContent = 'JS-Fehler: ' + e.message; t.classList.add('show'); setTimeout(function () { t.classList.remove('show'); }, 9000); }
      });
      window.__dc = { get S() { return S; }, getActx: function () { return actx; }, nowS: nowS, initAudio: initAudio };
      try { if (navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)) document.documentElement.classList.add('standalone-mode'); } catch (e) {}

      /* 1. BULLETPROOF iOS / iPadOS TOUCHEND + CLICK UNIFIED DISPATCHER */
      var actions = {}, lastActionTs = 0, touchPt = null;
      function dispatchUI(e, isTouch) {
        var now = Date.now();
        if (isTouch) lastActionTs = now;
        else if (now - lastActionTs < 340) return;
        var t = e.target;
        var btn = t && t.closest ? t.closest('[data-action]') : null;
        if (!btn) {
          if (t && t.classList && t.classList.contains('modal-backdrop')) t.classList.remove('open');
          return;
        }
        if (isTouch && e.cancelable) e.preventDefault();
        var act = btn.getAttribute('data-action');
        if (actions[act]) { try { actions[act](btn, e); } catch (err) { toast('Hinweis: ' + err.message); } }
      }
      document.addEventListener('touchstart', function (e) {
        initAudio(); // Audio-Context frueh im Gesture entsperren (iOS Autoplay-Policy)
        if (e.touches && e.touches.length === 1) touchPt = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }, { passive: true });
      document.addEventListener('touchend', function (e) {
        if (!touchPt || !e.changedTouches || !e.changedTouches.length) return;
        var dx = Math.abs(e.changedTouches[0].clientX - touchPt.x), dy = Math.abs(e.changedTouches[0].clientY - touchPt.y);
        touchPt = null;
        if (dx < 14 && dy < 14) dispatchUI(e, true);
      }, { passive: false });
      document.addEventListener('click', function (e) { dispatchUI(e, false); });

      var toastTm = null;
      function toast(m) { var el = document.getElementById('toast'); el.textContent = m; el.classList.add('show'); clearTimeout(toastTm); toastTm = setTimeout(function () { el.classList.remove('show'); }, 2600); }
      function lsGet(k, d) { try { var v = localStorage.getItem(k); return v !== null ? v : d; } catch (e) { return d; } }
      function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

      /* Lernfortschritt: bester Score & Genauigkeit pro Song + Stufe */
      function progGet() { try { return JSON.parse(lsGet('dc_progress', '{}')) || {}; } catch (e) { return {}; } }
      function saveProgress() {
        var tot = S.st.p + S.st.g + S.st.o + S.st.m;
        if (!tot) return;
        var acc = Math.round(((S.st.p + S.st.g * 0.8 + S.st.o * 0.4) / tot) * 100);
        var p = progGet(), key = S.song.title + '|' + S.lvl;
        var cur = p[key] || { best: 0, acc: 0, plays: 0 };
        cur.plays++; cur.best = Math.max(cur.best, S.score); cur.acc = Math.max(cur.acc, acc);
        p[key] = cur;
        lsSet('dc_progress', JSON.stringify(p));
      }
      function renderProgress() {
        var el = document.getElementById('stProg'); if (!el) return;
        var p = progGet(), keys = Object.keys(p).sort();
        el.innerHTML = keys.length ? keys.map(function (k) {
          var e = p[k], parts = k.split('|');
          return '<div class="sec" style="padding:6px;display:flex;justify-content:space-between;gap:6px;"><span style="color:#bae6fd;font-weight:800;">' + parts[0] + ' · Stufe ' + (Number(parts[1]) + 1) + '</span><span class="mono" style="color:#6ee7b7;">Best: ' + e.best + ' · Ø ' + e.acc + '% · ' + e.plays + '×</span></div>';
        }).join('') : '<div style="font-size:11px;color:#94a3b8;">Noch keine gespeicherten Sessions – spiele eine Runde und stoppe sie.</div>';
      }

      /* 2. ALESIS 8-PAD MAP + COMPACT 32-STEP ENGINE + 2-HANDS VALIDATOR */
      var PADS = {
        hihat: { id:'hihat', name:'Hi-Hat',   code:'HH', color:'#38bdf8', type:'cym',  nx:0.16,  ny:0.35, rx:0.12,  ry:0.092, l7:0, l4:0, mRow:0, hand:1, def:'R', band:'hi' },
        crash: { id:'crash', name:'Crash',    code:'CR', color:'#facc15', type:'cym',  nx:0.39,  ny:0.18, rx:0.115, ry:0.086, l7:1, l4:3, mRow:1, hand:1, def:'R', band:'hi' },
        snare: { id:'snare', name:'Snare',    code:'SN', color:'#fb923c', type:'mesh', nx:0.255, ny:0.67, rx:0.112, ry:0.10,  l7:2, l4:1, mRow:2, hand:1, def:'L', band:'mid' },
        tom1:  { id:'tom1',  name:'Tom 1',    code:'T1', color:'#4ade80', type:'mesh', nx:0.465, ny:0.47, rx:0.096, ry:0.088, l7:3, l4:3, mRow:3, hand:1, def:'L', band:'mid' },
        kick:  { id:'kick',  name:'Kick',     code:'KK', color:'#f87171', type:'kick', nx:0.59,  ny:0.77, rx:0.072, ry:0.078, l7:4, l4:2, mRow:4, hand:0, def:'F', band:'lo' },
        tom2:  { id:'tom2',  name:'Tom 2',    code:'T2', color:'#2dd4bf', type:'mesh', nx:0.68,  ny:0.49, rx:0.098, ry:0.09,  l7:5, l4:3, mRow:3, hand:1, def:'R', band:'mid' },
        ride:  { id:'ride',  name:'Ride',     code:'RD', color:'#c084fc', type:'cym',  nx:0.845, ny:0.25, rx:0.12,  ry:0.092, l7:6, l4:0, mRow:0, hand:1, def:'R', band:'hi' },
        tom3:  { id:'tom3',  name:'Standtom', code:'T3', color:'#f472b6', type:'mesh', nx:0.855, ny:0.67, rx:0.112, ry:0.10,  l7:6, l4:3, mRow:3, hand:1, def:'R', band:'mid' },
        bass:  { id:'bass',  name:'E-Bass',   code:'B', color:'#a78bfa', type:'bass', nx:0.5, ny:0.5, rx:0.42, ry:0.42, l7:0, l4:0, mRow:0, hand:1, def:'R', band:'lo' },
        guitar:{ id:'guitar', name:'E-Gitarre', code:'G', color:'#fb923c', type:'bass', nx:0.5, ny:0.5, rx:0.42, ry:0.42, l7:0, l4:0, mRow:0, hand:1, def:'R', band:'mid' }
      };
      var ALIAS = { hh:'hihat', cr:'crash', sn:'snare', t1:'tom1', kk:'kick', t2:'tom2', rd:'ride', t3:'tom3', hihat:'hihat', crash:'crash', snare:'snare', tom1:'tom1', kick:'kick', tom2:'tom2', ride:'ride', tom3:'tom3' };
      var ORDER = ['kick','tom1','tom2','snare','tom3','crash','ride','hihat'];
      var PAD_LIST = ['hihat','crash','snare','tom1','kick','tom2','ride','tom3'];
      var L7 = [{l:'HH',c:'#38bdf8'},{l:'CR',c:'#facc15'},{l:'SN',c:'#fb923c'},{l:'T1',c:'#4ade80'},{l:'KICK',c:'#f87171'},{l:'T2',c:'#2dd4bf'},{l:'RD/T3',c:'#f472b6'}];
      var L4 = [{l:'HH/RD',c:'#38bdf8'},{l:'SNARE',c:'#fb923c'},{l:'KICK',c:'#f87171'},{l:'TOM/CR',c:'#4ade80'}];
      var M_ROWS = [{l:'HH/RD',c:'#38bdf8'},{l:'CRASH',c:'#facc15'},{l:'SNARE',c:'#fb923c'},{l:'TOMS',c:'#4ade80'},{l:'KICK',c:'#f87171'}];
      var SYL = ['1','e','+','a','2','e','+','a','3','e','+','a','4','e','+','a'];

      function parseSteps(dsl) {
        var map = {};
        dsl.split('|').forEach(function (seg) {
          var p = seg.split(':'), id = ALIAS[p[0]], limb = p[2] || (PADS[id] && PADS[id].def);
          if (!id || !p[1]) return;
          p[1].split(',').forEach(function (tok) {
            var s = Number(tok);
            if (s >= 0 && s < 32) { (map[s] = map[s] || []).push({ id: id, limb: limb }); }
          });
        });
        return Object.keys(map).map(Number).sort(function (a, b) { return a - b; }).map(function (s) { return { step: s, pads: map[s] }; });
      }

      function validateAndAuditSong(song) {
        var prio = { crash:1, snare:2, tom1:3, tom2:4, tom3:5, ride:6, hihat:7 }, fixes = [];
        song.bpm = Math.max(48, Math.min(185, Math.round(Number(song.bpm) || 108)));
        (song.levels || []).forEach(function (lv, li) {
          var by = {};
          (lv.events || []).forEach(function (ev) {
            var s = Math.max(0, Math.min(31, Math.round(Number(ev.step) || 0)));
            by[s] = by[s] || [];
            (ev.pads || []).forEach(function (x) {
              var id = ALIAS[String(x.id || '').toLowerCase()];
              if (id && !by[s].some(function (y) { return y.id === id; })) by[s].push({ id: id, limb: id === 'kick' ? 'F' : (x.limb || PADS[id].def) });
            });
          });
          var ks = Object.keys(by).map(Number).sort(function (a, b) { return a - b; });
          if (ks.length && ks[ks.length - 1] < 16) {
            ks.forEach(function (k) { by[k + 16] = by[k].map(function (p) { return { id: p.id, limb: p.limb }; }); });
            ks = Object.keys(by).map(Number).sort(function (a, b) { return a - b; });
          }
          lv.events = ks.map(function (s) {
            var ft = by[s].filter(function (p) { return !PADS[p.id].hand; }), hd = by[s].filter(function (p) { return PADS[p.id].hand; });
            if (hd.length > 2) { hd.sort(function (a, b) { return prio[a.id] - prio[b.id]; }); hd = hd.slice(0, 2); fixes.push('Stufe ' + (li + 1) + ' Step ' + s + ': 3. Handschlag bereinigt.'); }
            if (hd.length === 2) {
              if (hd[0].id === 'snare') { hd[0].limb = 'L'; hd[1].limb = 'R'; }
              else if (hd[1].id === 'snare') { hd[1].limb = 'L'; hd[0].limb = 'R'; }
            }
            return { step: s, pads: hd.concat(ft) };
          });
        });
        song.audit = song.audit || { status: 'Geprüft ✓', origBpm: song.bpm, notes: [] };
        fixes.forEach(function (f) { if (song.audit.notes.length < 5) song.audit.notes.push(f); });
        if (!song.audit.notes.length) song.audit.notes.push('2-Hände-Regel & Studio-Groove über alle 32 Sechzehntel bestätigt.');
        return song;
      }

      var Q = '0,4,8,12,16,20,24,28', E = '0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30', E_NO0 = '2,4,6,8,10,12,14,16,18,20,22,24,26,28,30', SN24 = '4,12,20,28';
      var PRESETS = [
        validateAndAuditSong({ title:'Seven Nation Army', diff:0, artist:'The White Stripes', bpm:124,
          audit:{ status:'Studio-Verifiziert ✓', origBpm:124, notes:['Original Meg-White-Groove: KEINE Achtel-Hi-Hat! Viertel liegen auf Standtom (Tom 3) + Kick.','Stufe 3 ergänzt Snare auf 2 & 4; Stufe 4 öffnet Takt 1 mit Crash (2-Hände-sauber) + Takt-2-Aufbau.'] },
          levels:[
            { tip:'Keine Hi-Hat! Spiele ruhige Viertel mit rechts (R) auf dem Standtom (Tom 3).', events:parseSteps('t3:'+Q+':R') },
            { tip:'Echte Studio-Strophe: Kick (F) und Standtom (R) schlagen exakt gleichzeitig auf 1, 2, 3, 4!', events:parseSteps('kk:'+Q+'|t3:'+Q+':R') },
            { tip:'Chorus-Groove: Kick + Standtom laufen durch, auf 2 & 4 kommt links die Snare dazu!', events:parseSteps('kk:'+Q+'|t3:'+Q+':R|sn:'+SN24+':L') },
            { tip:'Studio-Phrase (124 BPM): Crash auf Takt 1 „1“ und Achtel-Aufbau am Ende von Takt 2!', events:parseSteps('cr:0:R|t3:4,8,12,16,20,24,28,30:R|kk:'+Q+'|sn:4,12,20,28,30:L') }
          ] }),
        validateAndAuditSong({ title:'We Will Rock You', diff:0, artist:'Queen', bpm:81,
          audit:{ status:'Studio-Verifiziert ✓', origBpm:81, notes:['Stomp-Stomp-Clap bei 81 BPM ohne Hi-Hat: Stampfer auf 1, 1+ und 3, 3+, Snare auf 2 & 4.','Strikte Pausen auf 2+ (Step 6) und 4+ (Step 14) exakt eingehalten.'] },
          levels:[
            { tip:'Nur der Fuß: Zwei Stampfer auf „1 +“ und „3 +“, auf 2 & 4 komplett Pause!', events:parseSteps('kk:0,2,8,10,16,18,24,26') },
            { tip:'Bumm-Bumm-Tschack! Nach der Snare auf 2 & 4 bleibt „2+“ und „4+“ absolut still.', events:parseSteps('kk:0,2,8,10,16,18,24,26|sn:'+SN24+':L') },
            { tip:'Voller Stadion-Wumms: Doppelt die Stampfer rechts auf dem Standtom (Tom 3)!', events:parseSteps('kk:0,2,8,10,16,18,24,26|t3:0,2,8,10,16,18,24,26:R|sn:'+SN24+':L') },
            { tip:'81 BPM inkl. Tom-Steigerung & Roger Taylors Crash-Akzent auf Zählzeit 4 in Takt 2!', events:parseSteps('kk:0,2,8,10,16,18,24,26|t3:0,2,8,10,16,18:R|t1:24:L|t2:26:R|sn:'+SN24+':L|cr:28:R') }
          ] }),
        validateAndAuditSong({ title:'Billie Jean', diff:1, artist:'Michael Jackson', bpm:117,
          audit:{ status:'Studio-Verifiziert ✓', origBpm:120, notes:['Wahres Studio-Masterband-Tempo 117 BPM (statt gerundeter 120 BPM).','Ndugu Chanclers „Money Beat“: Achtel-Hi-Hat, Kick strikt auf 1 & 3, Snare auf 2 & 4.'] },
          levels:[
            { tip:'Gleichmäßige Achtelnoten mit rechts (R) auf der Hi-Hat.', events:parseSteps('hh:'+E+':R') },
            { tip:'Trockenes Fundament: Kick auf 1 & 3, Snare auf 2 & 4.', events:parseSteps('kk:0,8,16,24|sn:'+SN24+':L') },
            { tip:'Der legendäre Billie-Jean-Groove: Hi-Hat + Kick (1,3) + Snare (2,4) präzise übereinander!', events:parseSteps('hh:'+E+':R|kk:0,8,16,24|sn:'+SN24+':L') },
            { tip:'Original 117 BPM mit sauberem Crash-Akzent auf Takt 1 Schlag 1.', events:parseSteps('cr:0:R|hh:'+E_NO0+':R|kk:0,8,16,24|sn:'+SN24+':L') }
          ] }),
        validateAndAuditSong({ title:'Back in Black', diff:1, artist:'AC/DC', bpm:92,
          audit:{ status:'Studio-Verifiziert ✓', origBpm:92, notes:['Schweres Phil-Rudd-Pocket bei 92 BPM.', 'Stufe 4 enthält die echte AC/DC-Crash+Snare-Synkope auf „4+“ (Step 30) in Takt 2.'] },
          levels:[
            { tip:'Entspannte 92-BPM-Achtel auf der Hi-Hat – nicht nach vorne treiben!', events:parseSteps('hh:'+E+':R') },
            { tip:'Schwerer Rock-Backbeat: Kick auf 1 & 3, Snare satt auf 2 & 4.', events:parseSteps('kk:0,8,16,24|sn:'+SN24+':L') },
            { tip:'Strophen-Groove: Achtel-Hi-Hat + Kick (1,3) + Snare (2,4).', events:parseSteps('hh:'+E+':R|kk:0,8,16,24|sn:'+SN24+':L') },
            { tip:'Original 92 BPM inkl. Crash auf 1 und Phil Rudds Akzent auf Takt 2 „4+“ (Step 30)!', events:parseSteps('cr:0,30:R|hh:2,4,6,8,10,12,14,16,18,20,22,24,26,28:R|kk:0,8,16,24|sn:4,12,20,28,30:L') }
          ] }),
        validateAndAuditSong({ title:'Boulevard of Broken Dreams', diff:1, artist:'Green Day', bpm:84,
          audit:{ status:'Studio-Verifiziert ✓', origBpm:168, notes:['Double-Time-Fehler (168 BPM) korrigiert auf echte 84 BPM.', 'Tré Cools synkopierte Kick-Figur: Takt 1 (1, 2+, 3) und Takt 2 (1, 2+, 3, 3+).'] },
          levels:[
            { tip:'Ruhige Achtel bei 84 BPM auf der Hi-Hat.', events:parseSteps('hh:'+E+':R') },
            { tip:'Kick-Synkope: Fuß auf „1“ sowie nach der Snare auf „2+ → 3“!', events:parseSteps('kk:0,6,8,16,22,24,26|sn:'+SN24+':L') },
            { tip:'Kompletter 2-Takt-Strophen-Groove mit synkopierter Bassdrum.', events:parseSteps('hh:'+E+':R|kk:0,6,8,16,22,24,26|sn:'+SN24+':L') },
            { tip:'Chorus auf dem Ride-Becken rechts oben + Tom-Fill am Ende von Takt 2!', events:parseSteps('cr:0:R|rd:2,4,6,8,10,12,14,16,18,20,22,24,26:R|kk:0,6,8,16,22,24,26|sn:4,12,20:L|t1:28:L|t2:30:R|t3:31:R') }
          ] }),
        validateAndAuditSong({ title:'Smoke on the Water', diff:1, artist:'Deep Purple', bpm:114,
          audit:{ status:'Studio-Verifiziert ✓', origBpm:114, notes:['Authentischer Ian-Paice-Groove bei 114 BPM: Kick synkopiert auf 1, 2+, 3+ (Zählzeit 3 bleibt frei!).','Stufe 4 mit Sechzehntel-Tom-Abstieg (T1→T2→T3) am Ende von Takt 2.'] },
          levels:[
            { tip:'Lockere Achtel aus dem Handgelenk auf der Hi-Hat.', events:parseSteps('hh:'+E+':R') },
            { tip:'Ian Paices Kick-Synkope: Fuß auf „1“, „2+“ und „3+“ – auf 3 selbst kein Kick!', events:parseSteps('kk:0,6,10,16,22,26|sn:'+SN24+':L') },
            { tip:'Haupt-Groove: Durchlaufende Achtel-Hi-Hat über der Kick-Synkope 1, 2+, 3+.', events:parseSteps('hh:'+E+':R|kk:0,6,10,16,22,26|sn:'+SN24+':L') },
            { tip:'114 BPM mit Crash-Start und Sechzehntel-Tom-Fill (T1→T2→T3) am Ende von Takt 2!', events:parseSteps('cr:0:R|hh:2,4,6,8,10,12,14,16,18,20,22,24,26:R|kk:0,6,10,16,22,26|sn:4,12,20:L|t1:28,29:L|t2:30:R|t3:31:R') }
          ] }),
        validateAndAuditSong({ title:'Heathens', diff:1, artist:'Twenty One Pilots', bpm:90,
          audit:{ status:'Studio-Verifiziert ✓', origBpm:90, notes:['Original-Tempo 90 BPM (statt Double-Time 180 BPM) – entspannter Josh-Dun-Groove.','Kick-Synkope auf 1, 2+, 3, 4+ (Stufe 3/4), Snare strikt auf 2 & 4, durchlaufende Achtel-Hi-Hat.'] },
          levels:[
            { tip:'Entspannte Achtel auf der Hi-Hat – im 90-BPM-Pocket bleiben!', events:parseSteps('hh:'+E+':R') },
            { tip:'Kick auf 1 & 3, Snare auf 2 & 4 – das Fundament des Beats.', events:parseSteps('kk:0,8,16,24|sn:'+SN24+':L') },
            { tip:'Josh-Dun-Groove: Kick zusätzlich auf 2+ und 4+ (synkopiert), Hi-Hat läuft durch.', events:parseSteps('hh:'+E+':R|kk:0,6,8,14,16,22,24,30|sn:'+SN24+':L') },
            { tip:'Stufe 4 mit Crash auf Takt 1 und Kick-Doppelschlag auf 4+ in Takt 2!', events:parseSteps('cr:0:R|hh:'+E_NO0+':R|kk:0,6,8,14,16,22,24,30,31|sn:'+SN24+':L|t3:31:R') }
          ] }),
        validateAndAuditSong({ title:'Drum Show', diff:2, artist:'Twenty One Pilots', bpm:164,
          audit:{ status:'Studio-Verifiziert ✓', origBpm:164, notes:['Original-Tempo 164 BPM – treibender 2025er-Rock-Beat von Josh Dun.','Ride-Becken statt Hi-Hat (Stufe 1/3/4), Kick auf 1 & 3 plus 3+ in Stufe 3/4, Snare auf 2 & 4.'] },
          levels:[
            { tip:'Treibende Achtel auf dem Ride-Becken rechts – volles Handgelenk bei 164 BPM!', events:parseSteps('rd:'+E+':R') },
            { tip:'Kick auf 1 & 3, Snare auf 2 & 4 – der treibende Backbone.', events:parseSteps('kk:0,8,16,24|sn:'+SN24+':L') },
            { tip:'Rock-Groove: Ride durchgehend + Kick auf 1, 3, 3+ und Snare auf 2 & 4.', events:parseSteps('rd:'+E+':R|kk:0,8,10,16,24,26|sn:'+SN24+':L') },
            { tip:'164 BPM mit Crash auf Takt 1 und Sechzehntel-Tom-Fill (T1→T2→T3) am Ende von Takt 2!', events:parseSteps('cr:0:R|rd:'+E_NO0+':R|kk:0,8,10,16,24,26|sn:'+SN24+':L|t1:28,29:L|t2:30:R|t3:31:R') }
          ] }),
        validateAndAuditSong({ title:'Junge', diff:1, artist:'Die Ärzte', bpm:105,
          audit:{ status:'Studio-Verifiziert ✓', origBpm:105, notes:['Original-Tempo ca. 105 BPM (Punk-Puls, Double-Time 210 nicht nötig).','Klassischer Punk-Beat: Kick auf 1, 2+, 3, 4+ (alle „und“-Positionen), Snare auf 2 & 4, Achtel-Hi-Hat.'] },
          levels:[
            { tip:'Punk-Grundlage: Achtelnoten auf der Hi-Hat – gleichmäßig und driving!', events:parseSteps('hh:'+E+':R') },
            { tip:'Punk-Kick: Fuß auf 1, 2+, 3 und 4+ – durchgehende Bewegung, Snare auf 2 & 4.', events:parseSteps('kk:0,6,8,14,16,22,24,30|sn:'+SN24+':L') },
            { tip:'Voller Punk-Beat: Hi-Hat-Achtel + Kick auf allen „1, 2+, 3, 4+“ + Snare 2 & 4.', events:parseSteps('hh:'+E+':R|kk:0,6,8,14,16,22,24,30|sn:'+SN24+':L') },
            { tip:'105 BPM mit Crash auf Takt 1 und Tom-Abstieg (T1→T2→T3) am Ende von Takt 2!', events:parseSteps('cr:0:R|hh:'+E_NO0+':R|kk:0,6,8,14,16,22,24,30|sn:'+SN24+':L|t1:28:L|t2:30:R|t3:31:R') }
          ] }),
        validateAndAuditSong({ title:'Monsterparty', diff:2, artist:'Die Ärzte', bpm:150,
          audit:{ status:'Studio-Verifiziert ✓', origBpm:150, notes:['Party-Punk bei 150 BPM – geradliniger Achtel-Beat.','Kick auf 1, 2+ und 3 in Takt 1 bzw. 1, 2+, 3, 3+ in Takt 2 (synkopiert), Snare auf 2 & 4, Hi-Hat-Achtel.'] },
          levels:[
            { tip:'Achtel-Hi-Hat bei 150 BPM – nicht hetzen, locker bleiben!', events:parseSteps('hh:'+E+':R') },
            { tip:'Kick auf 1, 3 und Snare auf 2 & 4 – solider Party-Backbeat.', events:parseSteps('kk:0,8,16,24|sn:'+SN24+':L') },
            { tip:'Monsterparty-Groove: Hi-Hat + Kick auf 1, 2+, 3 (Takt 1) bzw. 1, 2+, 3, 3+ (Takt 2).', events:parseSteps('hh:'+E+':R|kk:0,6,8,16,22,24,26|sn:'+SN24+':L') },
            { tip:'150 BPM mit Crash auf Takt 1 und Snare-Akzent auf 4+ in Takt 2 + Tom-Fill!', events:parseSteps('cr:0:R|hh:'+E_NO0+':R|kk:0,6,8,16,22,24,26|sn:4,12,20,28,30:L|t1:30:L|t3:31:R') }
          ] }),
        validateAndAuditSong({ title:'Come Together', diff:0, diffStr:0, artist:'The Beatles', bpm:85,
          audit:{ status:'Studio-Verifiziert ✓', origBpm:85, notes:['Key D-Moll — Bass-Riff auf D1, extrem repetitiv: ideal für E-Bass-Einsteiger.','Swampiger 85-BPM-Groove: Kick auf 1 & 3 (+ 2+ in Stufe 4), Snare auf 2 & 4, Achtel-Hi-Hat.'] },
          levels:[
            { tip:'Kick auf 1 & 3, Snare auf 2 & 4 — entspannter Basis-Beat.', events:parseSteps('kk:0,8,16,24|sn:'+SN24+':L') },
            { tip:'Durchlaufende Achtel-Hi-Hat + Kick (1, 3) + Snare (2, 4).', events:parseSteps('hh:'+E+':R|kk:0,8,16,24|sn:'+SN24+':L') },
            { tip:'Mit Crash auf Takt 1 und Kick zusätzlich auf 2+ (Takt 1) bzw. 2+, 4+ (Takt 2).', events:parseSteps('cr:0:R|hh:'+E_NO0+':R|kk:0,6,8,16,22,24,30|sn:'+SN24+':L') },
            { tip:'85 BPM voller Groove mit Tom-Fill (T1→T2→T3) am Ende von Takt 2!', events:parseSteps('cr:0:R|hh:'+E_NO0+':R|kk:0,6,8,16,22,24,30|sn:'+SN24+':L|t1:28:L|t2:30:R|t3:31:R') }
          ] }),
        validateAndAuditSong({ title:'Stand By Me', diff:0, diffStr:0, artist:'Ben E. King', bpm:118, chords:['Bb1','Bb1','G1','G1','F1','F1','Bb1','Bb1'],
          sections:[
            { name:'Strophe', lvl:1, events:parseSteps('hh:'+E+':R|kk:0,8,16,24|sn:'+SN24+':L') },
            { name:'Refrain', lvl:3, events:parseSteps('cr:0:R|hh:'+E_NO0+':R|kk:0,6,8,14,16,22,24,30|sn:'+SN24+':L|t1:28:L|t2:30:R|t3:31:R') }
          ],
          audit:{ status:'Studio-Verifiziert ✓', origBpm:118, notes:['Key Bb-Dur — Bass spielt simple Grundton-Pattern auf Bb1, perfekt für Anfänger.','Doo-Wop-Beat bei 118 BPM: Kick auf 1, 2+, 3, 4+ (Takte 1/2 leicht variiert), Snare auf 2 & 4, Achtel-Hi-Hat.'] },
          levels:[
            { tip:'Kick auf 1 & 3, Snare auf 2 & 4 — der klassische Vier-Viertel-Beat.', events:parseSteps('kk:0,8,16,24|sn:'+SN24+':L') },
            { tip:'Achtel-Hi-Hat dazu + Kick auf 2+ und 4+ (alle „und“-Positionen der Snare).', events:parseSteps('hh:'+E+':R|kk:0,6,8,14,16,22,24,30|sn:'+SN24+':L') },
            { tip:'Mit Crash auf Takt 1, Hi-Hat läuft durch, Kick auf allen Vierteln + „und“.', events:parseSteps('cr:0:R|hh:'+E_NO0+':R|kk:0,6,8,14,16,22,24,30|sn:'+SN24+':L') },
            { tip:'118 BPM mit Tom-Fill (T1→T2→T3) am Ende von Takt 2!', events:parseSteps('cr:0:R|hh:'+E_NO0+':R|kk:0,6,8,14,16,22,24,30|sn:'+SN24+':L|t1:28:L|t2:30:R|t3:31:R') }
          ] }),
        validateAndAuditSong({ title:'These Boots are made for Walking', diff:1, diffStr:0, artist:'Nancy Sinatra', bpm:96, chords:['E1','E1','A1','A1','B1','B1','E1','E1'],
          audit:{ status:'Studio-Verifiziert ✓', origBpm:96, notes:['Original-Tempo ca. 96 BPM (Nancy Sinatra 1966, produced by Lee Hazlewood).','Key E — die ikonische Walking-Bass-Linie von Lee Hazlewood: Grundton-Viertel auf E, A, B (I–IV–V).','Beat: Kick auf 1 & 3 (+ Synkopen in Stufe 4), Snare auf 2 & 4, durchlaufende Achtel-Hi-Hat.'] },
          levels:[
            { tip:'Achtel-Hi-Hat bei 96 BPM – locker im „Boots“-Pocket bleiben!', events:parseSteps('hh:'+E+':R') },
            { tip:'Kick auf 1 & 3, Snare auf 2 & 4 – das Fundament.', events:parseSteps('kk:0,8,16,24|sn:'+SN24+':L') },
            { tip:'Strophen-Groove: Achtel-Hi-Hat + Kick (1, 3) + Snare (2, 4).', events:parseSteps('hh:'+E+':R|kk:0,8,16,24|sn:'+SN24+':L') },
            { tip:'96 BPM mit Crash auf Takt 1, Kick-Synkopen auf 2+ und 4+ (Takt 1) bzw. 3+ (Takt 2) + Tom-Fill!', events:parseSteps('cr:0:R|hh:'+E_NO0+':R|kk:0,6,8,16,22,24,26|sn:'+SN24+':L|t1:28:L|t2:30:R|t3:31:R') }
          ] })
      ];

      /* 3. STATE, DEVICE VIEW ENGINE (iPhone vs iPad Studio), AUDIO & SCHEDULER */
      // Level-Struktur: 4 Stufen mit gleichmaessiger Steigerung.
      // L1 = alt L2 (Kick & Snare = 2 Klaenge), L2 = alt L3 (Groove), L3 = alt L4 ohne Fills (Step >= 28), L4 = alt L4 voll (mit Fills).
      PRESETS.forEach(function (song) {
        var old = song.levels;
        song.levels = [
          old[1],
          old[2],
          { tip: old[3].tip, events: old[3].events
              .filter(function (ev) { return ev.step < 28; })
              .map(function (ev) { return { step: ev.step, pads: ev.pads.map(function (p) { return { id: p.id, limb: p.limb }; }) }; }) },
          old[3]
        ];
      });

      /* E-BASS: Grundton pro Song + Bass-Linien (abgeleitet aus den Kick-Spuren der Drum-Level) */
      var ROOTS = { 'Seven Nation Army':'E1', 'We Will Rock You':'B1', 'Billie Jean':'F#1', 'Back in Black':'E1', 'Boulevard of Broken Dreams':'G#1', 'Smoke on the Water':'G1', 'Heathens':'E1', 'Drum Show':'C#1', 'Junge':'Bb1', 'Monsterparty':'A1', 'Come Together':'D1', 'Stand By Me':'Bb1', 'These Boots are made for Walking':'E1' };
      var BASS_STRINGS = ['E1', 'A1', 'D2', 'G2']; // offene Saiten (Bass-Canvas-Tap)
      var GUITAR_STRINGS = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4']; // offene Saiten (Gitarren-Canvas-Tap)
      function noteFreq(n) {
        var m = /^([A-G])(#|b)?(\d)$/.exec(n); if (!m) return 110;
        var semi = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
        return 440 * Math.pow(2, (semi - 9) / 12 + (Number(m[3]) - 4));
      }
      // Note -> beste Griffposition (Saite, Bund) in Standard-Stimmung, tiefster Bund <= 15
      function notePos(note, semi, strings) {
        strings = strings || GUITAR_STRINGS;
        var target = noteFreq(note) * Math.pow(2, (semi || 0) / 12);
        var best = null;
        for (var s = 0; s < strings.length; s++) {
          var f = Math.round(12 * Math.log2(target / noteFreq(strings[s])));
          if (f >= 0 && f <= 15 && (!best || f < best.fret)) best = { string: s, fret: f };
        }
        return best || { string: 0, fret: 0 };
      }
      function midiName(m) { var ns = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']; return ns[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); }
      function evMidi(note, semi) { return Math.round(69 + 12 * Math.log2((noteFreq(note) * Math.pow(2, (semi || 0) / 12)) / 440)); }
      function buildBassFromDrums(song) {
        var root = ROOTS[song.title] || song.bassRoot || 'E1';
        song.bassRoot = root;
        song.bassLevels = song.levels.map(function (lv, li) {
          var steps = {};
          lv.events.forEach(function (ev) { ev.pads.forEach(function (p) { if (p.id === 'kick') steps[ev.step] = true; }); });
          if (li === 0) { for (var q = 0; q < 32; q += 4) steps[q] = true; }        // L1: Viertel (2 Toene: Grundton + Quinte)
          if (li === 1) { for (var k = 0; k < 32; k += 4) steps[k] = true; }        // L2: Viertel + Kick-Synkopen
          if (li >= 2) { for (var e2 = 0; e2 < 32; e2 += 2) steps[e2] = true; }     // L3/L4: Achtel
          if (li === 3) { for (var f = 28; f < 32; f++) steps[f] = true; }          // L4: Sechzehntel-Fill in Takt 2
          var evs = Object.keys(steps).map(Number).sort(function (a, b) { return a - b; }).map(function (s, idx) {
            var semi = 0;
            if (li === 0) semi = (Math.floor(s / 4) % 2 === 1) ? 7 : 0;            // L1: Grundton/Quinte im Wechsel
            else if (li === 1) semi = (idx % 2 === 1) ? 7 : 0;                     // L2: Grundton/Quinte
            else if (s % 16 === 0) semi = 12;                                      // L3/L4: Oktave auf Taktbeginn
            else if (li >= 2 && idx % 2 === 1) semi = 7;                           // L3/L4: Quinte dazwischen
            var beat = Math.floor(s / 4) % 8;
            var note = (song.chords && song.chords[beat]) || root;                 // Akkord-Root pro Beat
            return { step: s, note: note, semi: semi, dur: li <= 1 ? 3 : 2, pos: notePos(note, semi, BASS_STRINGS) };
          });
          return { tip: lv.tip, events: evs };
        });
      }
        // E-Gitarre: gleiche линии wie Bass, aber 2 Oktaven hoeher (Power-Chord-Lagen)
      function buildGuitarFromBass(song) {
        song.guitarLevels = song.bassLevels.map(function (bl) {
          return { tip: bl.tip, events: bl.events.map(function (ev) {
            var semi = ev.semi + 24, pos = notePos(ev.note, semi, GUITAR_STRINGS);
            return { step: ev.step, note: ev.note, semi: semi, pos: pos, dur: ev.dur };
          }) };
        });
      }
      PRESETS.forEach(function (song) { buildBassFromDrums(song); buildGuitarFromBass(song); });

      // Song-Struktur: Abschnitte à 2 Takte (32 Steps), werden beim Spielen sequenziell durchlaufen
      PRESETS.forEach(function (song) {
        if (!song.sections) song.sections = [{ name: 'Strophe', lvl: 1 }, { name: 'Refrain', lvl: 3 }];
      });

      var LOOKS = [4.0, 5.0, 2.8], actx = null, nBuf = null, schedId = null, micStream = null, analyser = null, tData = null, fData = null, wakeLock = null, pitchNode = null;
      var audioBase = 0; // Offset: performance-now minus AudioContext-Clock
      var S = {
        song: PRESETS[0], lvl: 0, bpm: 93, playing: false, clickOn: true, vol: 0.8,
        instrument: lsGet('dc_instrument', 'drums'), accomp: false,
        lookIdx: 0, lookSec: 4.0, lanes7: true, land: false, isIpad: false, viewPref: lsGet('dc_view', 'auto'),
        loopMode: 0, // 0 = Takt 1+2, 1 = Nur Takt 1, 2 = Nur Takt 2
        t0: 0, nextStep: 0, cur32: -1, previewStep: -1,
        notes: [], nMap: {}, padHit: {hihat:-9,crash:-9,snare:-9,tom1:-9,kick:-9,tom2:-9,ride:-9,tom3:-9},
        padLimb: {}, zones: [], floats: [], micOn: false, micMode: 'mesh', sens: 22, lat: 25,
        lastOnset: 0, prevPk: 0, wave: new Float32Array(64), wIdx: 0, lastPitch: null,
        score: 0, streak: 1, st: {p:0,g:0,o:0,m:0}, padSt: {}, apiKey: lsGet('dc_key', ''), hits: []
      };
      function nowS() {
        // Audio-Clock nur nutzen, solange der Context wirklich laeuft (iOS: sonst currentTime = 0 eingefroren)
        if (actx && actx.state === 'running') {
          audioBase = performance.now() * 0.001 - actx.currentTime;
          return actx.currentTime + audioBase;
        }
        return performance.now() * 0.001;
      }
      // Hardware-Ausgabelatenz (baseLatency + outputLatency): so viel später ist der Ton hörbar
      function hwLatency() { return (actx && actx.state === 'running') ? ((actx.baseLatency || 0) + (actx.outputLatency || 0)) : 0; }
      // Visuelle Zeit: jetzt minus Ausgabelatenz -> Highway zeigt den Moment, an dem der Ton TATSÄCHLICH erklingt
      function nowV() { return nowS() - hwLatency(); }
      function stepS() { return (60 / Math.max(40, S.bpm)) / 4; }
      function mapAbsToStep32(abs) {
        if (S.loopMode === 1) return abs % 16;
        if (S.loopMode === 2) return 16 + (abs % 16);
        return abs % 32;
      }

      /* Echte Samples (Open Source Drumkit, CC0) — werden asynchron geladen, bis dahin Synth-Fallback */
      var SAMPLES = { kick:'samples/kick.wav', snare:'samples/snare.wav', hihat:'samples/hihat.wav', crash:'samples/crash.wav', ride:'samples/ride.wav', tom1:'samples/tom1.wav', tom2:'samples/tom2.wav', tom3:'samples/tom3.wav', bass:'samples/bass.wav', guitar:'samples/guitar.wav' };
      var SAMPLE_BASE = { bass: 41.2, guitar: 82.41 }; // E1 / E2 als Sample-Referenz
      var sBufs = {};
      function loadSamples(c) {
        Object.keys(SAMPLES).forEach(function (id) {
          if (sBufs[id] || sBufs[id + '_err']) return;
          fetch(SAMPLES[id]).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
            .then(function (ab) { return c.decodeAudioData(ab); })
            .then(function (buf) { sBufs[id] = buf; })
            .catch(function () { sBufs[id + '_err'] = true; });
        });
      }
      /* Aktive Sample-Voices fuer Hi-Hat-Choke & monophones Saiten-Muting */
      var voices = { hihat: [], strings: {} };
      function startSampleVoice(id, when, boost, rate, dest) {
        var c = initAudio(); if (!c || !sBufs[id] || !sBufs[id].duration || S.vol <= 0.01) return null;
        var t = c.currentTime + Math.max(0, (when || nowS()) - nowS()), v = Math.min(1, S.vol * (boost || 1));
        try {
          var bs = c.createBufferSource(); bs.buffer = sBufs[id]; if (rate) bs.playbackRate.value = rate;
          var bg = c.createGain(); bg.gain.setValueAtTime(v, t); bg.gain.exponentialRampToValueAtTime(0.001, t + sBufs[id].duration);
          bs.connect(bg); bg.connect(dest || c.destination); bs.start(t); bs.stop(t + sBufs[id].duration + 0.05);
          return { src: bs, gain: bg, end: t + sBufs[id].duration + 0.05 };
        } catch (e) { return null; }
      }
      function playSample(id, when, boost, rate, dest) { return !!startSampleVoice(id, when, boost, rate, dest); }
      function chokeVoice(v, when, dur) {
        if (!v || !actx) return;
        try {
          var t = Math.max(actx.currentTime, when || actx.currentTime), d = dur || 0.015;
          v.gain.gain.cancelScheduledValues(t);
          v.gain.gain.setValueAtTime(Math.max(0.0001, v.gain.gain.value), t);
          v.gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
          v.src.stop(t + d + 0.03);
          v.end = t + d;
        } catch (e) {}
      }
      function liveVoices(list, now) {
        for (var i = list.length - 1; i >= 0; i--) if (list[i].end < now - 0.1) list.splice(i, 1);
        return list;
      }
      /* Gitarren-Amp-Bus: Pre-EQ -> Soft-Clipping (tanh) -> Highpass -> Lowpass (4x12-Cab) */
      var gtrBus = null, gtrCurve = null;
      function getGtrBus() {
        var c = initAudio(); if (!c) return null;
        if (gtrBus) return gtrBus;
        try {
          if (!gtrCurve) { gtrCurve = new Float32Array(1024); for (var i = 0; i < 1024; i++) { var x = (i * 2) / 1024 - 1; gtrCurve[i] = Math.tanh(2.4 * x); } }
          var input = c.createGain();
          var pre = c.createBiquadFilter(); pre.type = 'peaking'; pre.frequency.value = 820; pre.Q.value = 1.1; pre.gain.value = 3.2;
          var ws = c.createWaveShaper(); ws.curve = gtrCurve; ws.oversample = '2x';
          var hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 85;
          var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4800; lp.Q.value = 0.7;
          var post = c.createGain(); post.gain.value = 0.72;
          input.connect(pre); pre.connect(ws); ws.connect(hp); hp.connect(lp); lp.connect(post); post.connect(c.destination);
          gtrBus = input; return gtrBus;
        } catch (e) { return null; }
      }

      function initAudio() {
        try {
          if (!actx) { var C = window.AudioContext || window.webkitAudioContext; if (C) actx = new C(); }
          if (actx) audioBase = performance.now() * 0.001 - actx.currentTime;
          if (actx && actx.state === 'suspended') { var r = actx.resume(); if (r && r.catch) r.catch(function(){}); }
          if (actx && !nBuf) {
            nBuf = actx.createBuffer(1, Math.floor(actx.sampleRate * 0.35), actx.sampleRate);
            var d = nBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          }
          if (actx) loadSamples(actx);
          return actx;
        } catch (e) { return null; }
      }

      function playDrum(id, when, boost) {
        var c = initAudio(); if (!c || S.vol <= 0.01) return;
        if (id === 'hihat') {
          // Hi-Hat-Choke: neuer Schlag stoppt laufende Hi-Hat genau zum neuen Anschlag in 15 ms
          var tNew = c.currentTime + Math.max(0, (when || nowS()) - nowS());
          liveVoices(voices.hihat, c.currentTime).forEach(function (v) { chokeVoice(v, tNew, 0.015); });
          voices.hihat = [];
          var vh = startSampleVoice('hihat', when, boost);
          if (vh) { voices.hihat.push(vh); return; }
        } else if (playSample(id, when, boost)) return; // echtes Sample, sonst Synth-Fallback
        var t = c.currentTime + Math.max(0, (when || nowS()) - nowS()), v = Math.min(1, S.vol * (boost || 1));
        // Hilfsfunktionen fuer realistischere Synthese
        function noiseBurst(t0, dur, filtType, freq, q, peak) {
          if (!nBuf) return;
          var ns = c.createBufferSource(), fl = c.createBiquadFilter(), ng = c.createGain();
          ns.buffer = nBuf; ns.loop = true;
          fl.type = filtType; fl.frequency.value = freq; fl.Q.value = q || 1;
          ng.gain.setValueAtTime(peak * v, t0); ng.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
          ns.connect(fl); fl.connect(ng); ng.connect(c.destination); ns.start(t0); ns.stop(t0 + dur + 0.02);
        }
        function metallic(t0, dur, base, peak) { // Becken-Metall: inharmonsiche Teiltoene (wie 808-Cymbal)
          [1, 1.483, 2.09, 2.94, 4.16].forEach(function (r, i) {
            var o = c.createOscillator(), g = c.createGain();
            o.type = 'square'; o.frequency.value = base * r;
            g.gain.setValueAtTime(peak * v / (i + 1.5), t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur * (1 - i * 0.12));
            o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.02);
          });
        }
        try {
          if (id === 'kick') {
            // Kugel: Sinus mit Pitch-Drop + Click-Transient (Beater)
            var o = c.createOscillator(), g = c.createGain();
            o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(43, t + 0.12);
            g.gain.setValueAtTime(0.95 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
            o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.4);
            noiseBurst(t, 0.012, 'highpass', 1100, 1, 0.35); // Beater-Click
          } else if (id === 'snare') {
            // Kessel-Korpus + Snare-Teppich
            var o2 = c.createOscillator(), g2 = c.createGain();
            o2.type = 'triangle'; o2.frequency.setValueAtTime(196, t); o2.frequency.exponentialRampToValueAtTime(160, t + 0.1);
            g2.gain.setValueAtTime(0.55 * v, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
            o2.connect(g2); g2.connect(c.destination); o2.start(t); o2.stop(t + 0.15);
            noiseBurst(t, 0.19, 'bandpass', 1900, 0.8, 0.6);  // Teppich-Körper
            noiseBurst(t, 0.07, 'highpass', 5200, 1, 0.22);  // Teppich-Scheppern
          } else if (id === 'hihat' || id === 'crash' || id === 'ride') {
            var isHat = id === 'hihat';
            var dur = isHat ? 0.06 : (id === 'ride' ? 0.5 : 0.9);
            var base = isHat ? 8200 : (id === 'ride' ? 5600 : 4100);
            noiseBurst(t, dur, isHat ? 'highpass' : 'bandpass', isHat ? 7600 : base, isHat ? 1 : 0.6, isHat ? 0.34 : 0.5);
            metallic(t, dur, base * 1.02, isHat ? 0.10 : 0.16);
          } else {
            // Toms: Membran-Pitch-Drop + kurzer Anschlag
            var fr = id === 'tom1' ? 196 : (id === 'tom2' ? 147 : 98), to = c.createOscillator(), tg = c.createGain();
            to.frequency.setValueAtTime(fr * 1.45, t); to.frequency.exponentialRampToValueAtTime(fr, t + 0.13);
            tg.gain.setValueAtTime(0.85 * v, t); tg.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
            to.connect(tg); tg.connect(c.destination); to.start(t); to.stop(t + 0.32);
            noiseBurst(t, 0.015, 'highpass', 2500, 1, 0.18);
          }
        } catch (e) {}
      }

      function stringVoiceKey(kind, pos) { return kind + ':' + (pos ? pos.string : 'x'); }
      function muteStringVoices(kind, pos) {
        if (!actx) return;
        var key = stringVoiceKey(kind, pos), now = actx.currentTime;
        var list = liveVoices(voices.strings[key] || [], now);
        list.forEach(function (v) { chokeVoice(v, now, 0.012); }); // 12 ms Muting
        voices.strings[key] = [];
      }
      function playBass(note, semi, when, boost, pos) {
        var c = initAudio(); if (!c || S.vol <= 0.01) return;
        var fb = noteFreq(note) * Math.pow(2, (semi || 0) / 12);
        muteStringVoices('bass', pos); // monophones Saiten-Muting
        var vb = startSampleVoice('bass', when, boost, fb / SAMPLE_BASE.bass);
        if (vb) { voices.strings[stringVoiceKey('bass', pos)] = [vb]; return; }
        var t = c.currentTime + Math.max(0, (when || nowS()) - nowS()), v = Math.min(1, S.vol * (boost || 1));
        try {
          var f = noteFreq(note) * Math.pow(2, (semi || 0) / 12);
          // Saiten-Pluck: zwei leicht verstimmte Saegezahne + Filterhuellkurve ( Daempfung ) + Sub-Sinus
          var fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 4;
          fl.frequency.setValueAtTime(3200, t); fl.frequency.exponentialRampToValueAtTime(280, t + 0.22);
          var g = c.createGain(); g.gain.setValueAtTime(0.55 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
          fl.connect(g); g.connect(c.destination);
          [{ d: 0, a: 1 }, { d: 0.006, a: 0.7 }].forEach(function (p) {
            var o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * (1 + p.d), t);
            var og = c.createGain(); og.gain.value = p.a;
            o.connect(og); og.connect(fl); o.start(t); o.stop(t + 0.52);
          });
          var sub = c.createOscillator(), sg = c.createGain(); // Sub-Bass fuer kleine Lautsprecher
          sub.type = 'sine'; sub.frequency.setValueAtTime(f, t);
          sg.gain.setValueAtTime(0.35 * v, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
          sub.connect(sg); sg.connect(c.destination); sub.start(t); sub.stop(t + 0.47);
        } catch (e) {}
      }

      var distCurve = null;
      function playGuitar(note, semi, when, boost, pos) {
        var c = initAudio(); if (!c || S.vol <= 0.01) return;
        var fg = noteFreq(note) * Math.pow(2, (semi || 0) / 12);
        var bus = getGtrBus() || c.destination; // Amp-Sim: alle Gitarren-Sounds laufen durch den Gitarren-Bus
        muteStringVoices('guitar', pos); // monophones Saiten-Muting
        // Strum-Delay: Quinte 12 ms versetzt als zweiter Anschlag (Power-Chord statt Orgel)
        var v1 = startSampleVoice('guitar', when, boost, fg / SAMPLE_BASE.guitar, bus);
        var v2 = startSampleVoice('guitar', (when || nowS()) + 0.012, (boost || 1) * 0.7, fg * 1.5 / SAMPLE_BASE.guitar, bus);
        if (v1) { var key1 = stringVoiceKey('guitar', pos); voices.strings[key1] = [v1]; if (v2) voices.strings[key1].push(v2); return; }
        var t = c.currentTime + Math.max(0, (when || nowS()) - nowS()), v = Math.min(1, S.vol * (boost || 1));
        try {
          var f = fg;
          if (!distCurve) { distCurve = new Float32Array(256); for (var i = 0; i < 256; i++) { var x = i / 127.5 - 1; distCurve[i] = Math.tanh(3.2 * x); } }
          var ws = c.createWaveShaper(); ws.curve = distCurve; ws.oversample = '2x'; // Verzerrung wie ein Amp
          var fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 3800;
          var g = c.createGain(); g.gain.setValueAtTime(0.30 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
          ws.connect(fl); fl.connect(g); g.connect(bus);
          [0, 7].forEach(function (iv) { // Power Chord: Grundton + Quinte, leicht gegeneinander verstimmt
            [0, 0.004].forEach(function (det) {
              var o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * Math.pow(2, iv / 12) * (1 + det), t);
              o.connect(ws); o.start(t); o.stop(t + 0.36);
            });
          });
          // Plektrum-Anschlag
          if (nBuf) {
            var ns = c.createBufferSource(), ng = c.createGain();
            ns.buffer = nBuf; var hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3000;
            ng.gain.setValueAtTime(0.15 * v, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.015);
            ns.connect(hp); hp.connect(ng); ng.connect(c.destination); ns.start(t); ns.stop(t + 0.02);
          }
        } catch (e) {}
      }

      function playClick(when, hi) {
        if (!S.clickOn) return;
        var c = initAudio(); if (!c) return;
        try {
          var t = c.currentTime + Math.max(0, when - nowS()), o = c.createOscillator(), g = c.createGain();
          o.type = 'triangle'; o.frequency.value = hi ? 1320 : 880;
          g.gain.setValueAtTime(hi ? 0.26 : 0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.045);
        } catch (e) {}
      }

      function tickScheduler() {
        if (!S.playing) return;
        var now = nowS(), sd = stepS();
        var stringMode = S.instrument !== 'drums';
        var strId = S.instrument; // 'bass' | 'guitar'
        function secForAbs(abs) {
          if (S.loopMode > 0 || !S.song.sections || !S.song.sections.length) return { name: '', lvl: S.lvl, events: null };
          var idx = Math.floor(Math.max(0, abs) / 32) % S.song.sections.length;
          var sec = S.song.sections[idx];
          return { name: sec.name, lvl: Math.min(S.lvl, sec.lvl), events: sec.events || null }; // User-Level kappt die Abschnitts-Haerte
        }
        // Begleitung spielt immer ALLE anderen Instrumente auf Level 2
        var drumEvsAccomp = (S.song.levels[1] || { events: [] }).events;
        var bassEvsAccomp = (S.song.bassLevels && S.song.bassLevels[1] ? S.song.bassLevels[1] : { events: [] }).events;
        var guitarEvsAccomp = (S.song.guitarLevels && S.song.guitarLevels[1] ? S.song.guitarLevels[1] : { events: [] }).events;
        function regNote(abs, id, ht, midi) {
          var k = abs + '_' + id;
          if (!S.nMap[k]) {
            var n = { k:k, id:id, t:ht, done:false, midi:midi };
            S.nMap[k] = n; S.notes.push(n);
            if (S.notes.length > 150) delete S.nMap[S.notes.shift().k];
          }
        }
        while (S.t0 + S.nextStep * sd < now + 0.14) {
          var abs = S.nextStep, ht = S.t0 + abs * sd;
          if (abs < 0) { if (abs % 4 === 0) playClick(ht, abs === -16); }
          else {
            var s32 = mapAbsToStep32(abs);
            var sec = secForAbs(abs), effLvl = sec.lvl;
            var drumEvs = sec.events || S.song.levels[effLvl].events;
            var strEvs = stringMode ? ((S.instrument === 'bass' ? S.song.bassLevels : S.song.guitarLevels)[effLvl] || { events: [] }).events : [];
            if (s32 % 4 === 0) playClick(ht, (s32 % 16) === 0);
            if (s32 === 0) { var usec = document.getElementById('uiSec'); if (usec) usec.textContent = sec.name; }
            var i, ev;
            if (stringMode) {
              var playStr = S.instrument === 'bass' ? playBass : playGuitar;
              for (i = 0; i < strEvs.length; i++) {
                ev = strEvs[i];
                if (ev.step === s32) {
                  playStr(ev.note, ev.semi, ht, 1, ev.pos);
                  regNote(abs, strId, ht, evMidi(ev.note, ev.semi));
                  (function () { setTimeout(function () { if (S.playing) { S.padHit[strId] = nowS(); S.wave[S.wIdx] = 0.65; } }, Math.max(0, (ht + hwLatency() - now) * 1000)); })();
                }
              }
              if (S.accomp) { // alle anderen Instrumente als Begleitung, immer Level 2 (nicht bewerten)
                for (i = 0; i < drumEvsAccomp.length; i++) { if (drumEvsAccomp[i].step === s32) drumEvsAccomp[i].pads.forEach(function (p) { playDrum(p.id, ht, 0.8); }); }
                if (S.instrument === 'guitar') { for (i = 0; i < bassEvsAccomp.length; i++) { if (bassEvsAccomp[i].step === s32) playBass(bassEvsAccomp[i].note, bassEvsAccomp[i].semi, ht, 0.8, bassEvsAccomp[i].pos); } }
              }
            } else {
              for (i = 0; i < drumEvs.length; i++) {
                if (drumEvs[i].step === s32) {
                  drumEvs[i].pads.forEach(function (p) {
                    playDrum(p.id, ht, 1);
                    regNote(abs, p.id, ht);
                    setTimeout(function () { if (S.playing) { S.padHit[p.id] = nowS(); S.padLimb[p.id] = p.limb; if (!S.micOn) S.wave[S.wIdx] = 0.65; } }, Math.max(0, (ht + hwLatency() - now) * 1000));
                  });
                }
              }
              if (S.accomp) { // Bass + Gitarre als Begleitung, immer Level 2 (nicht bewerten)
                for (i = 0; i < bassEvsAccomp.length; i++) { if (bassEvsAccomp[i].step === s32) playBass(bassEvsAccomp[i].note, bassEvsAccomp[i].semi, ht, 0.8, bassEvsAccomp[i].pos); }
                for (i = 0; i < guitarEvsAccomp.length; i++) { if (guitarEvsAccomp[i].step === s32) playGuitar(guitarEvsAccomp[i].note, guitarEvsAccomp[i].semi, ht, 0.42, guitarEvsAccomp[i].pos); } // Gitarre in Begleitung leiser (Amp-Bus + Strum-Quinte sind sonst dominant)
              }
            }
          }
          S.nextStep++;
        }
      }

      // Audio-Clock-getriebener Scheduler: selbstrekorrigierender setTimeout,
      // dessen Weckzeitpunkt aus der Zeit des naechsten Steps abgeleitet wird.
      function scheduleTick() {
        if (!S.playing) return;
        tickScheduler();
        var sd = stepS();
        var untilNext = (S.t0 + S.nextStep * sd) - nowS();
        var delay = Math.min(120, Math.max(4, untilNext * 1000 - 140));
        schedId = setTimeout(scheduleTick, delay);
      }

      function renderPadMiniGrid() {
        var el = document.getElementById('uiPadMiniGrid'); if (!el) return;
        var ids = S.instrument === 'drums' ? PAD_LIST : [S.instrument];
        el.innerHTML = ids.map(function (id) {
          var ps = S.padSt[id], pct = (ps && ps.tot) ? Math.round((ps.ok / ps.tot) * 100) + '%' : '--';
          return '<div class="pad-mini"><div style="color:' + PADS[id].color + ';font-weight:900;">' + PADS[id].code + '</div><div style="color:#e2e8f0;font-weight:800;">' + pct + '</div></div>';
        }).join('');
      }
      function recPad(id, ok) { S.padSt[id] = S.padSt[id] || { ok:0, tot:0 }; S.padSt[id].tot++; if (ok) S.padSt[id].ok++; if (S.isIpad) renderPadMiniGrid(); }
      function setFB(txt, col, ms) {
        var j = document.getElementById('uiJudge'); j.textContent = txt; j.style.color = col;
        document.getElementById('fbCard').style.borderColor = col;
        document.getElementById('uiScore').textContent = S.score.toLocaleString('de-DE');
        document.getElementById('uiStreak').textContent = 'x' + S.streak;
        var tot = S.st.p + S.st.g + S.st.o + S.st.m;
        if (tot > 0) document.getElementById('uiAcc').textContent = Math.round(((S.st.p + S.st.g * 0.8 + S.st.o * 0.4) / tot) * 100) + '%';
        if (ms !== null) document.getElementById('uiDelta').textContent = (ms >= 0 ? '+' : '') + ms + ' ms';
        S.floats.push({ txt: txt.split(' ')[0], col: col, t: nowS() }); if (S.floats.length > 5) S.floats.shift();
      }
      function judgeHit(ht, padFilter, band, midi) {
        if (!S.playing) return;
        var best = null, bs = 99, sig = 0;
        for (var i = 0; i < S.notes.length; i++) {
          var n = S.notes[i]; if (n.done || (padFilter && n.id !== padFilter)) continue;
          var d = ht - n.t, ad = Math.abs(d), pen = (band && PADS[n.id].band !== band) ? 0.025 : 0;
          if (ad <= 0.21 && ad + pen < bs) { bs = ad + pen; sig = d; best = n; }
        }
        if (!best) return;
        // Tonhöhen-Prüfung bei Saiteninstrumenten (AudioWorklet-YIN bzw. Tap-Note)
        if ((best.id === 'bass' || best.id === 'guitar') && midi != null && best.midi != null
            && Math.abs(midi - best.midi) > 1) {
          setFB('FALSCHER TON (' + midiName(midi) + ' statt ' + midiName(best.midi) + ')', '#fb7185', Math.round(sig * 1000));
          return; // nicht als getroffen markieren – erneuter Versuch möglich
        }
        best.done = true; S.padHit[best.id] = nowS();
        var ms = Math.round(sig * 1000), ams = Math.abs(ms), cd = PADS[best.id].code;
        if (ams <= 55) { S.st.p++; recPad(best.id, 1); S.streak = Math.min(8, S.streak + 1); S.score += 100 * S.streak; setFB('PERFEKT! (' + cd + ')', '#10b981', ms); }
        else if (ams <= 110) { S.st.g++; recPad(best.id, 1); S.streak = Math.min(8, S.streak + 1); S.score += 65 * S.streak; setFB('GUT (' + cd + ')', '#22d3ee', ms); }
        else { S.st.o++; recPad(best.id, 0); S.streak = 1; S.score += 25; setFB((ms < 0 ? 'FRÜH (' : 'SPÄT (+') + ms + 'ms)', '#fbbf24', ms); }
      }

      /* 4. UI & DEVICE VIEW CONTROLS */
      function applyDeviceLayout() {
        var w = window.innerWidth, h = window.innerHeight;
        S.land = w > h;
        var autoIpad = (w >= 740 && h >= 540) || (h >= 740 && w >= 540);
        S.isIpad = S.viewPref === 'ipad' ? true : (S.viewPref === 'iphone' ? false : autoIpad);
        document.body.classList.toggle('view-ipad', S.isIpad);
        document.body.classList.toggle('is-landscape', S.land);
        document.body.classList.toggle('is-portrait', !S.land);
        var vb = document.getElementById('btnViewMode');
        if (vb) {
          var modeLbl = S.viewPref === 'auto' ? (S.isIpad ? '⬜ iPad ' + (S.land ? 'Quer' : 'Hoch') : '📱 iPhone') : (S.isIpad ? '⬜ Studio fix' : '📱 Kompakt fix');
          vb.textContent = modeLbl;
        }
      }

      function setBpmSmooth(nb) {
        var b = Math.max(40, Math.min(195, Math.round(nb)));
        if (S.playing) { var now = nowS(), cur = (now - S.t0) / stepS(); S.bpm = b; S.t0 = now - cur * stepS(); }
        else S.bpm = b;
        syncUI();
      }
      function syncUI() {
        var us = document.getElementById('uiSong'); if (us) us.textContent = S.song.title;
        var stt = document.getElementById('uiSongTitle'); if (stt) stt.textContent = S.song.title;
        document.getElementById('uiArtist').textContent = S.song.artist;
        document.getElementById('uiBpm').textContent = S.bpm + ' BPM';
        var kl = document.getElementById('uiKitLabel');
        if (kl) kl.textContent = S.instrument === 'drums' ? 'ALESIS MESH KIT' : (S.instrument === 'bass' ? 'E-BASS' : 'E-GITARRE') + ' · Grundton ' + (S.song.bassRoot || 'E1');
        var ibtns = document.querySelectorAll('[data-action="pick-instrument"]');
        for (var ib = 0; ib < ibtns.length; ib++) ibtns[ib].classList.toggle('active', ibtns[ib].dataset.inst === S.instrument);
        var ba = document.getElementById('btnAccomp');
        if (ba) { ba.classList.toggle('active', S.accomp); document.getElementById('uiAccomp').textContent = S.accomp ? 'Begleitung AN' : 'Begleitung AUS'; }
        document.getElementById('uiCoachTip').textContent = S.song.levels[S.lvl].tip;
        var lb = document.querySelectorAll('[data-action="set-level"]');
        for (var i = 0; i < lb.length; i++) lb[i].classList.toggle('active', Number(lb[i].dataset.level) === S.lvl);
        var sb = document.querySelectorAll('[data-action="set-speed"]'), rat = S.bpm / S.song.bpm;
        for (var j = 0; j < sb.length; j++) sb[j].classList.toggle('active', Math.abs(rat - Number(sb[j].dataset.speed)) < 0.04);
        var pb = document.getElementById('btnPlay');
        pb.textContent = S.playing ? '■ STOPP' : '▶ START'; pb.classList.toggle('playing', S.playing);

        var loopLabels = ['🔁 Takt 1+2', '🔁 Nur Takt 1', '🔁 Nur Takt 2'], shortLoops = ['1+2', 'T1', 'T2'];
        var bl1 = document.getElementById('btnLoop'), bl2 = document.getElementById('btnLoopCompact');
        if (bl1) { bl1.textContent = loopLabels[S.loopMode]; bl1.classList.toggle('loop-on', S.loopMode > 0); }
        if (bl2) { bl2.textContent = shortLoops[S.loopMode]; bl2.classList.toggle('loop-on', S.loopMode > 0); }
        document.getElementById('uiMatLoopHint').textContent = S.loopMode === 0 ? 'Loop: Takt 1 + Takt 2' : (S.loopMode === 1 ? 'Fokus-Loop: NUR TAKT 1' : 'Fokus-Loop: NUR TAKT 2');

        document.getElementById('presetGrid').innerHTML = PRESETS.map(function (p, idx) {
          return '<button type="button" class="btn p-item' + (p.title === S.song.title ? ' active' : '') + '" data-action="pick-song" data-idx="' + idx + '">' +
            '<div><div style="font-weight:800;font-size:12px;">' + p.title + '</div><div style="font-size:10px;color:#94a3b8;">' + p.artist + '</div></div>' +
            '<span class="mono" style="font-size:11px;color:#10b981;font-weight:800;">' + p.bpm + ' BPM ✓</span></button>';
        }).join('');
        renderPadMiniGrid();
      }
      function fillAudit() {
        document.getElementById('audTitle').textContent = S.song.title + ' – ' + S.song.artist;
        document.getElementById('audBadge').textContent = S.song.audit.status;
        document.getElementById('audBpm').textContent = 'Entwurf: ' + S.song.audit.origBpm + ' BPM  →  Geprüftes Studio-Tempo: ' + S.song.bpm + ' BPM';
        document.getElementById('audList').innerHTML = S.song.audit.notes.map(function (n) { return '<li>' + n + '</li>'; }).join('');
        document.getElementById('audTip').textContent = S.song.levels[S.lvl].tip;
      }

      actions['toggle-play'] = function () {
        initAudio();
        if (S.playing) { S.playing = false; if (schedId) clearTimeout(schedId); schedId = null; saveProgress(); document.getElementById('countinBox').classList.remove('show'); }
        else { S.notes = []; S.nMap = {}; S.playing = true; S.t0 = nowS() + 0.05 + 16 * stepS(); S.nextStep = -16; scheduleTick(); }
        syncUI();
      };
      actions['set-level'] = function (b) { saveProgress(); S.lvl = Number(b.dataset.level) || 0; setBpmSmooth(S.song.bpm * [0.6, 0.75, 0.88, 1][S.lvl]); S.notes = []; S.nMap = {}; toast(S.song.levels[S.lvl].tip); };
      actions['set-speed'] = function (b) { setBpmSmooth(S.song.bpm * Number(b.dataset.speed)); };
      actions['bpm-delta'] = function (b) { setBpmSmooth(S.bpm + Number(b.dataset.delta)); };
      actions['cycle-loop'] = function () { S.loopMode = (S.loopMode + 1) % 3; S.notes = []; S.nMap = {}; syncUI(); toast(['Loop: Takt 1 + 2', 'Fokus: Nur Takt 1', 'Fokus: Nur Takt 2'][S.loopMode]); };
      // Vor-/Zurückspulen in Steps (±4 = ein Schlag, ±16 = ein Takt); nur während der Wiedergabe
      function seekSteps(delta) {
        if (!S.playing) { toast('Spulen nur während der Wiedergabe ▶'); return; }
        var sd = stepS(), now = nowS();
        var cur = (now - S.t0) / sd;
        var target = Math.max(-16, cur + delta);
        S.t0 = now - target * sd;
        S.nextStep = Math.ceil(target);
        S.notes = []; S.nMap = {}; S.cur32 = -1;
        toast((delta > 0 ? '⏩ +' : '⏪ −') + Math.abs(delta) + (Math.abs(delta) === 16 ? ' Steps (1 Takt)' : ' Steps (1 Schlag)'));
      }
      actions['seek'] = function (b) { seekSteps(Number(b.dataset.delta) || 0); };
      actions['next-section'] = function () { seekSteps(32); }; // ein Abschnitt = 2 Takte = 32 Steps
      document.addEventListener('keydown', function (e) {
        if (e.target && e.target.tagName === 'INPUT') return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); seekSteps(e.shiftKey ? -16 : -4); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); seekSteps(e.shiftKey ? 16 : 4); }
      });
      actions['cycle-view'] = function () {
        var order = ['auto', 'ipad', 'iphone'];
        S.viewPref = order[(order.indexOf(S.viewPref) + 1) % 3];
        lsSet('dc_view', S.viewPref); onResize();
        toast('Ansicht: ' + (S.viewPref === 'auto' ? 'Automatisch (iPad/iPhone)' : (S.viewPref === 'ipad' ? 'iPad Studio erzwungen' : 'iPhone Kompakt erzwungen')));
      };
      actions['toggle-wake'] = async function (b) {
        try {
          if (wakeLock) { await wakeLock.release(); wakeLock = null; b.textContent = '☀ Display wach'; b.classList.remove('amber'); }
          else if (navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); b.textContent = '☀ Wach AKTIV'; b.classList.add('amber'); toast('Bildschirm bleibt beim Spielen eingeschaltet!'); }
          else toast('WakeLock wird von diesem Browser automatisch verwaltet.');
        } catch (e) { toast('Display-Sperrschutz aktivierbar im Safari-Vollbild.'); }
      };
      actions['toggle-click'] = function (b) { S.clickOn = !S.clickOn; b.textContent = S.clickOn ? 'Click AN' : 'Click AUS'; b.classList.toggle('active', S.clickOn); };
      actions['toggle-lookahead'] = function (b) { S.lookIdx = (S.lookIdx + 1) % LOOKS.length; S.lookSec = LOOKS[S.lookIdx]; b.textContent = 'Sicht: ' + S.lookSec.toFixed(1) + 's'; };
      actions['toggle-lanes'] = function (b) { S.lanes7 = !S.lanes7; b.textContent = S.lanes7 ? '7-Spur' : '4-Spur'; };
      actions['close-modal'] = function (b) { var m = b.closest('.modal-backdrop'); if (m) m.classList.remove('open'); };
      actions['pick-song'] = function (b) { saveProgress(); S.song = PRESETS[Number(b.dataset.idx) || 0]; S.lvl = 0; S.loopMode = 0; setBpmSmooth(S.song.bpm * 0.75); document.getElementById('modal-songs').classList.remove('open'); hideStart(); toast('Geladen: ' + S.song.title); };

      /* STARTBILDSCHIRM: Kachel-Optik mit allen Presets + Such-Kachel */
      function hideStart() { var s = document.getElementById('startScreen'); if (s) s.classList.add('hidden'); }
      // Schwierigkeit je Instrument: Drums = manuell gepflegt (diff), Saiten = aus BPM + Rhythmusdichte der Bass-Linie
      function diffFor(song) {
        if (S.instrument === 'drums') return song.diff || 0;
        if (typeof song.diffStr === 'number') return song.diffStr; // Override fuer Saiteninstrumente
        var dense = song.levels[3].events.reduce(function (a, e) { return a + e.pads.length; }, 0);
        var s = song.bpm >= 140 ? 2 : (song.bpm >= 110 ? 1 : 0);
        if (dense >= 22) s = Math.min(2, s + 1);
        return s;
      }
      function renderStartScreen() {
        var el = document.getElementById('startGrid'); if (!el) return;
        var cats = [[0, '🟢 Leicht'], [1, '🟡 Mittel'], [2, '🔴 Schwer']];
        var html = '';
        cats.forEach(function (c) {
          var items = [];
          PRESETS.forEach(function (p, idx) { if (diffFor(p) === c[0]) items.push({ p: p, idx: idx }); });
          if (!items.length) return;
          html += '<div class="start-cat c' + c[0] + '">' + c[1] + '</div><div class="tile-grid">';
          html += items.map(function (x) {
            return '<button type="button" class="tile diff-' + c[0] + '" data-action="start-pick" data-idx="' + x.idx + '">' +
              '<span class="t-title">' + x.p.title + '</span>' +
              '<span class="t-artist">' + x.p.artist + '</span>' +
              '<span class="t-bpm mono">' + x.p.bpm + ' BPM ✓</span></button>';
          }).join('');
          html += '</div>';
        });
        html += '<div class="start-cat cs">✨ Eigenes Lied</div><div class="tile-grid">' +
        '<button type="button" class="tile search" data-action="start-search">' +
          '<span class="t-title">🔍 Eigenes Lied suchen</span>' +
          '<span class="t-artist">KI-Analyse + kritische Zweitprüfung</span>' +
          '<span class="t-bpm mono">2-Stufen-KI</span></button></div>';
        el.innerHTML = html;
      }
      actions['start-pick'] = function (b) { saveProgress(); S.song = PRESETS[Number(b.dataset.idx) || 0]; S.lvl = 0; S.loopMode = 0; setBpmSmooth(S.song.bpm * 0.75); hideStart(); toast('Geladen: ' + S.song.title); };
      actions['start-search'] = function () { hideStart(); document.getElementById('modal-songs').classList.add('open'); };
      actions['go-home'] = function () {
        saveProgress();
        if (S.playing) { S.playing = false; if (schedId) clearTimeout(schedId); schedId = null; syncUI(); }
        var s = document.getElementById('startScreen');
        if (s) { renderStartScreen(); s.classList.remove('hidden'); }
      };
      actions['pick-instrument'] = function (b) {
        S.instrument = ['bass', 'guitar'].includes(b.dataset.inst) ? b.dataset.inst : 'drums';
        lsSet('dc_instrument', S.instrument);
        if (S.playing) { S.playing = false; if (schedId) clearTimeout(schedId); schedId = null; }
        S.notes = []; S.nMap = {}; syncUI(); onResize(); renderStartScreen();
        toast(S.instrument === 'bass' ? '🎸 E-Bass Coach aktiv' : S.instrument === 'guitar' ? '🎶 E-Gitarre Coach aktiv' : '🥁 Schlagzeug Coach aktiv');
      };
      actions['toggle-accomp'] = function (b) {
        S.accomp = !S.accomp;
        b.classList.toggle('active', S.accomp);
        document.getElementById('uiAccomp').textContent = S.accomp ? 'Begleitung AN' : 'Begleitung AUS';
        toast(S.accomp ? 'Begleitung aktiv: alle anderen Instrumente (Level 2)' : 'Begleitung aus');
      };
      actions['open-modal'] = function (b) {
        var m = b.dataset.modal;
        if (m === 'audit') fillAudit();
        if (m === 'stats') {
          document.getElementById('stP').textContent = S.st.p; document.getElementById('stG').textContent = S.st.g;
          document.getElementById('stO').textContent = S.st.o; document.getElementById('stM').textContent = S.st.m;
          document.getElementById('stPads').innerHTML = PAD_LIST.map(function (id) {
            var ps = S.padSt[id], tx = ps && ps.tot ? Math.round((ps.ok / ps.tot) * 100) + '%' : '--%';
            return '<div class="sec" style="padding:6px;"><span style="color:' + PADS[id].color + ';font-weight:900;">' + PADS[id].code + '</span><strong>' + tx + '</strong></div>';
          }).join('');
          renderProgress();
        }
        document.getElementById('modal-' + m).classList.add('open');
      };
      actions['mic-mode'] = function (b) {
        S.micMode = b.dataset.mode;
        document.getElementById('mMesh').classList.toggle('active', S.micMode === 'mesh');
        document.getElementById('mAmp').classList.toggle('active', S.micMode === 'amp');
      };
      /* Inline-AudioWorklet: Onset + YIN-Pitch-Erkennung (Bass/Gitarre-Scoring) */
      var PITCH_WORKLET_SRC = `
        class DCPitch extends AudioWorkletProcessor {
          constructor(){ super(); this.bufSize=2048; this.ring=new Float32Array(this.bufSize); this.wi=0; this.prevRms=0; this.cool=0; }
          process(inputs){
            var ch = inputs[0] && inputs[0][0]; if(!ch) return true;
            var sum=0;
            for(var i=0;i<ch.length;i++){ this.ring[this.wi]=ch[i]; this.wi=(this.wi+1)%this.bufSize; sum+=ch[i]*ch[i]; }
            var rms=Math.sqrt(sum/ch.length);
            if(this.cool>0) this.cool-=ch.length;
            if(rms>0.045 && rms>this.prevRms*1.65 && this.cool<=0){
              this.cool=Math.floor(sampleRate*0.065);
              var ord=new Float32Array(this.bufSize);
              for(var j=0;j<this.bufSize;j++) ord[j]=this.ring[(this.wi+j)%this.bufSize];
              var f=this.yin(ord,sampleRate);
              var midi=f>0?Math.round(69+12*Math.log2(f/440)):null;
              this.port.postMessage({rms:rms,midi:midi,audioTime:currentTime});
            }
            this.prevRms=rms*0.7+this.prevRms*0.3;
            return true;
          }
          yin(buf,sr){
            var half=buf.length>>1, minTau=Math.floor(sr/1100), maxTau=Math.min(half-1,Math.floor(sr/38));
            var cmndf=new Float32Array(maxTau+1); cmndf[0]=1; var run=0;
            for(var tau=1;tau<=maxTau;tau++){ var diff=0; for(var i=0;i<half;i++){ var d=buf[i]-buf[i+tau]; diff+=d*d; } run+=diff; cmndf[tau]=run>0?(diff*tau)/run:1; }
            for(var t=minTau;t<maxTau;t++){ if(cmndf[t]<0.16){ while(t+1<maxTau&&cmndf[t+1]<cmndf[t])t++; return sr/t; } }
            return -1;
          }
        }
        registerProcessor('dc-pitch', DCPitch);
      `;
      actions['toggle-mic'] = async function () {
        if (S.micOn) {
          S.micOn = false; if (micStream) micStream.getTracks().forEach(function (t) { t.stop(); });
          if (pitchNode) { try { pitchNode.port.onmessage = null; pitchNode.disconnect(); } catch (e) {} pitchNode = null; }
          micStream = null; analyser = null; S.lastPitch = null;
          document.getElementById('btnMic').className = 'btn tbtn mic-off'; document.getElementById('uiMic').textContent = 'Mikro AUS';
          return;
        }
        initAudio();
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Mikrofon benötigt HTTPS in Safari.'); return; }
        try {
          var st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation:false, noiseSuppression:false, autoGainControl:false } });
          micStream = st; var c = initAudio(), src = c.createMediaStreamSource(st);
          analyser = c.createAnalyser(); analyser.fftSize = 256; src.connect(analyser);
          tData = new Float32Array(256); fData = new Uint8Array(analyser.frequencyBinCount);
          // Pitch-Worklet (Blob-Inline, kein externes Asset); bei Fehler bleibt der Analyser-Fallback aktiv
          if (c.audioWorklet && window.AudioWorkletNode) {
            try {
              var burl = URL.createObjectURL(new Blob([PITCH_WORKLET_SRC], { type: 'application/javascript' }));
              await c.audioWorklet.addModule(burl);
              URL.revokeObjectURL(burl);
              pitchNode = new AudioWorkletNode(c, 'dc-pitch');
              pitchNode.port.onmessage = function (e) {
                var d = e.data;
                if (d && d.midi != null && actx) S.lastPitch = { midi: d.midi, t: nowS() + (d.audioTime - actx.currentTime) };
              };
              src.connect(pitchNode);
              // Worklet muss am Destination hängen (über Zero-Gain), sonst wird process() nie gezogen
              var pg = c.createGain(); pg.gain.value = 0;
              pitchNode.connect(pg); pg.connect(c.destination);
            } catch (e2) { pitchNode = null; }
          }
          S.micOn = true; document.getElementById('btnMic').className = 'btn tbtn mic-on'; document.getElementById('uiMic').textContent = 'Mikro AN';
          toast('🎤 Mikrofon aktiv' + (pitchNode ? ' + Tonhöhen-Erkennung!' : '!'));
        } catch (e) { toast('Mikrofon nicht freigegeben.'); }
      };
      actions['reset-stats'] = function () { S.score = 0; S.streak = 1; S.st = {p:0,g:0,o:0,m:0}; S.padSt = {}; renderPadMiniGrid(); setFB('ZURÜCKGESETZT', '#22d3ee', 0); document.getElementById('modal-stats').classList.remove('open'); };
      actions['save-key'] = function () { S.apiKey = document.getElementById('inpKey').value.trim(); lsSet('dc_key', S.apiKey); toast('✓ API-Key gespeichert!'); };
      actions['download-html'] = async function () {
        try {
          // Sanitizer: API-Key und sensible Input-Werte niemals in den Export schreiben
          var keyEl = document.getElementById('inpKey'), savedKey = keyEl ? keyEl.value : '';
          if (keyEl) keyEl.value = '';
          var css = await (await fetch('style.css')).text();
          var js = await (await fetch('app.js')).text();
          var html = document.documentElement.outerHTML
            .replace(/<link rel="stylesheet" href="style\.css[^"]*"\s*\/>/, '<style>\n' + css + '\n  </style>')
            .replace(/<script src="app\.js[^"]*"><\/script>/, '<script>\n' + js + '\n  </script>')
            .replace(/(<input[^>]*id="inpKey"[^>]*?)\s+value="[^"]*"/gi, '$1')
            .replace(/value="AIza[0-9A-Za-z_\-]*"/g, 'value=""');
          if (keyEl) keyEl.value = savedKey;
          var a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob(['<!DOCTYPE html>\n' + html], { type:'text/html;charset=utf-8' }));
          a.download = 'index.html'; document.body.appendChild(a); a.click(); a.remove(); toast('⬇️ index.html (Single-File, sanitized) gespeichert!');
        } catch (e) { toast('Export nur über HTTP(S) möglich – bitte Seite über Server öffnen.'); }
      };

      /* 5. TWO-STEP GEMINI AI TRANSCRIPTION + CRITICAL SECOND-PASS AUDIT */
      async function askGemini(sys, usr) {
        var url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=' + encodeURIComponent(S.apiKey || '');
        var body = JSON.stringify({ systemInstruction:{parts:[{text:sys}]}, contents:[{parts:[{text:usr}]}], generationConfig:{responseMimeType:'application/json'} });
        var waits = [1000, 2000];
        for (var i = 0; i <= waits.length; i++) {
          try {
            var r = await fetch(url, { method:'POST', headers:{'Content-Type':'application/json'}, body:body });
            if (r.ok) { var d = await r.json(), tx = d.candidates[0].content.parts[0].text; return JSON.parse(tx.slice(tx.indexOf('{'), tx.lastIndexOf('}') + 1)); }
          } catch (e) {}
          if (i < waits.length) await new Promise(function (res) { setTimeout(res, waits[i]); });
        }
        return null;
      }
      /* Symbolische Zählzeiten-Tokens der KI-Antwort -> 32-Step-Raster (deterministisch, kein "Verschoben" mehr) */
      var BEAT_TOKEN = { '1':0,'1e':1,'1&':2,'1a':3,'2':4,'2e':5,'2&':6,'2a':7,'3':8,'3e':9,'3&':10,'3a':11,'4':12,'4e':13,'4&':14,'4a':15 };
      function compileAiLevels(rawLevels, errs) {
        return (rawLevels || []).map(function (lv, li) {
          var by = {};
          (lv.events || []).forEach(function (ev) {
            var step = null;
            if (ev.step != null && isFinite(Number(ev.step))) step = Math.round(Number(ev.step));
            else {
              var tok = String(ev.beat || '').toLowerCase();
              if (BEAT_TOKEN[tok] != null) step = BEAT_TOKEN[tok] + 16 * Math.max(0, Math.min(1, Number(ev.bar) || 0));
            }
            if (step == null || step < 0 || step > 31) { errs.push('Stufe ' + (li + 1) + ': ungültige Zählzeit "' + (ev.beat != null ? ev.beat : ev.step) + '" → Event verworfen.'); return; }
            (ev.pads || []).forEach(function (p) {
              var id = ALIAS[String(p.id || '').toLowerCase()];
              if (!id) { errs.push('Stufe ' + (li + 1) + ': unbekanntes Pad "' + p.id + '" → verworfen.'); return; }
              (by[step] = by[step] || []).push({ id: id, limb: id === 'kick' ? 'F' : (p.limb || PADS[id].def) });
            });
          });
          return { tip: lv.tip || '', events: Object.keys(by).map(Number).sort(function (a, b) { return a - b; }).map(function (s) { return { step: s, pads: by[s] }; }) };
        });
      }
      actions['run-ai'] = async function () {
        var ti = document.getElementById('inpTitle').value.trim() || 'In the Air Tonight';
        var ar = document.getElementById('inpArtist').value.trim() || 'Phil Collins';
        var hit = PRESETS.find(function (p) { return p.title.toLowerCase() === ti.toLowerCase(); });
        if (hit) { S.song = hit; S.lvl = 0; setBpmSmooth(hit.bpm * 0.75); document.getElementById('modal-songs').classList.remove('open'); toast('✓ Studio-Preset geladen!'); return; }
        var st = document.getElementById('aiStatus'); st.style.display = 'block';
        st.textContent = '1/2 KI-Transkription (32-Step Groove) läuft...';
        var schema = 'Schema: {"title":string,"artist":string,"bpm":number,"corrections":[string],"levels":[{"tip":string,"events":[{"bar":0|1,"beat":"1|1e|1&|1a|2|2e|2&|2a|3|3e|3&|3a|4|4e|4&|4a","pads":[{"id":"hihat|crash|snare|tom1|kick|tom2|tom3|ride","limb":"R|L|F"}]}]}]} (4 levels; bar 0 = Takt 1, bar 1 = Takt 2; KEINE Step-Zahlen, nur symbolische Zählzeiten!)';
        var draft = await askGemini('Du bist Drum-Transkribierer für ein Alesis 8-Pad E-Drum-Set. Antworte ausschließlich mit symbolischen Zählzeiten (beat/bar), niemals mit Step-Arrays. ' + schema, 'Transkribiere 2 Takte: "' + ti + '" von "' + ar + '".');
        st.textContent = '2/2 Kritische Musikologen-Zweitprüfung (BPM, Synkopen, 2-Hände-Regel)...';
        var ver = draft ? await askGemini('Du bist strenger Schlagzeug-Prüfer. Korrigiere Half-/Double-Time-BPM, falsche Standard-Hi-Hats und garantiere max. 2 Hände gleichzeitig! Behalte das symbolische beat/bar-Schema bei. ' + schema, 'Prüfe kritisch: ' + JSON.stringify(draft)) : null;
        var aiErrs = [];
        var aiLevels = ver && Array.isArray(ver.levels) && ver.levels.length === 4 ? compileAiLevels(ver.levels, aiErrs) : null;
        var out = (aiLevels && aiLevels[3].events.length) ? validateAndAuditSong({
          title: ver.title || ti, artist: ver.artist || ar, bpm: ver.bpm, levels: aiLevels,
          audit: { status:'2-Stufen KI-Geprüft ✓', origBpm: (draft && draft.bpm) || ver.bpm, notes: (ver.corrections || ['Zweitprüfung erfolgreich.']).concat(aiErrs.length ? aiErrs : ['Symbolische Zählzeiten deterministisch in 32 Steps kompiliert; 2-Hände-Regel geprüft.']) }
        }) : validateAndAuditSong({
          title: ti, artist: ar, bpm: ti.toLowerCase().indexOf('air') >= 0 ? 95 : 106,
          audit: { status:'Regel-Geprüft ✓', origBpm: 106, notes:['2-Takt-Groove mit Kick-Synkope & Tom-Fill erstellt (für Live-KI optional API-Key unter GitHub speichern).'] },
          levels:[
            { tip:'Stufe 1: Kick auf 1, 2+, 3 und Snare auf 2 & 4.', events:parseSteps('kk:0,6,8,16,22,24|sn:'+SN24+':L') },
            { tip:'Stufe 2: Kompletter Groove mit Hi-Hat, Kick & Snare.', events:parseSteps('hh:'+E+':R|kk:0,6,8,16,22,24|sn:'+SN24+':L') },
            { tip:'Stufe 3: Mit Crash auf 1 und Groove ohne Fill.', events:parseSteps('cr:0:R|hh:'+E_NO0+':R|kk:0,6,8,16,22,24|sn:'+SN24+':L') },
            { tip:'Stufe 4: Mit Crash auf 1 und Tom-Fill (T1→T2→T3) am Ende von Takt 2!', events:parseSteps('cr:0:R|hh:'+E_NO0+':R|kk:0,6,8,16,22,24|sn:'+SN24+':L|t1:28:L|t2:30:R|t3:31:R') }
          ]
        });
        st.style.display = 'none'; saveProgress(); S.song = out; S.lvl = 0; S.loopMode = 0; setBpmSmooth(out.bpm * 0.75);
        document.getElementById('modal-songs').classList.remove('open'); fillAudit(); document.getElementById('modal-audit').classList.add('open');
      };

      /* 5b. MIDI-DATEI-IMPORT (SMF Format 0/1): GM-Drums -> Alesis-Pads, tiefste Spur -> Bass, zweitte -> Gitarre */
      var GM_DRUM = { 35:'kick',36:'kick',37:'snare',38:'snare',40:'snare',41:'tom3',42:'hihat',43:'tom3',44:'hihat',46:'hihat',47:'tom2',48:'tom1',49:'crash',50:'tom1',51:'ride',52:'crash',53:'ride',55:'crash',57:'crash',59:'ride' };
      function parseMidi(bytes) {
        var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        if (dv.getUint32(0) !== 0x4D546864) throw new Error('kein MIDI-Header (MThd)');
        var ntrks = dv.getUint16(10), division = dv.getUint16(12);
        var ppq = (division & 0x8000) ? 480 : (division || 480);
        var pos = 14, tempo = 500000, tracks = [];
        for (var t = 0; t < ntrks; t++) {
          if (pos + 8 > bytes.length || dv.getUint32(pos) !== 0x4D54726B) break;
          var len = dv.getUint32(pos + 4), end = Math.min(pos + 8 + len, bytes.length), p = pos + 8;
          var evs = [], run = 0, tick = 0;
          while (p < end) {
            var delta = 0, b;
            do { b = dv.getUint8(p++); delta = (delta << 7) | (b & 0x7F); } while (b & 0x80 && p < end);
            tick += delta;
            if (p >= end) break;
            var st = dv.getUint8(p);
            if (st < 0x80) { st = run; } else { p++; if (st < 0xF0) run = st; }
            if (st === 0xFF) {
              var mt = dv.getUint8(p++), ml = 0;
              do { b = dv.getUint8(p++); ml = (ml << 7) | (b & 0x7F); } while (b & 0x80 && p < end);
              if (mt === 0x51 && ml === 3) tempo = (dv.getUint8(p) << 16) | (dv.getUint8(p + 1) << 8) | dv.getUint8(p + 2);
              p += ml;
              if (mt === 0x2F) break;
            } else if (st === 0xF0 || st === 0xF7) {
              var sl = 0; do { b = dv.getUint8(p++); sl = (sl << 7) | (b & 0x7F); } while (b & 0x80 && p < end);
              p += sl;
            } else {
              var hi = st & 0xF0, ch = st & 0x0F, d1 = dv.getUint8(p++), d2 = (hi === 0xC0 || hi === 0xD0) ? 0 : dv.getUint8(p++);
              if (hi === 0x90 && d2 > 0) evs.push({ tick: tick, on: true, note: d1, vel: d2, ch: ch });
              else if (hi === 0x80 || (hi === 0x90 && d2 === 0)) evs.push({ tick: tick, on: false, note: d1, ch: ch });
            }
          }
          tracks.push(evs);
          pos = end;
        }
        if (!tracks.length) throw new Error('keine Spuren gefunden');
        return { ppq: ppq, tempo: tempo, tracks: tracks };
      }
      function importMidiFile(bytes, name) {
        var m = parseMidi(bytes);
        var bpm = Math.max(48, Math.min(185, Math.round(60000000 / m.tempo)));
        var q = m.ppq / 4; // Ticks pro Sechzehntel
        function stepOf(tick) { var s = Math.round(tick / q); return ((s % 32) + 32) % 32; }
        function notesOf(evs) {
          var open = {}, out = [];
          evs.forEach(function (e) {
            var k = e.ch + ':' + e.note;
            if (e.on) { (open[k] = open[k] || []).push(e.tick); }
            else { var s0 = open[k] && open[k].shift(); if (s0 != null) out.push({ tick: s0, dur: Math.max(1, e.tick - s0), note: e.note, ch: e.ch }); }
          });
          return out;
        }
        var chNotes = {}; // pro MIDI-Kanal sammeln (Format 0 mischt Kanäle in einer Spur)
        m.tracks.forEach(function (evs) {
          notesOf(evs).forEach(function (n) { (chNotes[n.ch] = chNotes[n.ch] || []).push(n); });
        });
        var drumNotes = chNotes[9] || [];
        var mel = [];
        Object.keys(chNotes).forEach(function (ch) {
          if (Number(ch) === 9) return;
          var ns = chNotes[ch];
          mel.push({ avg: ns.reduce(function (a, n) { return a + n.note; }, 0) / ns.length, notes: ns });
        });
        mel.sort(function (a, b) { return a.avg - b.avg; });
        var bassTr = mel.length ? mel[0].notes : [];
        // Drum-Levels aus GM-Pads (L1 Kick/Snare auf Vierteln, L2 gerade Achtel, L3 ohne Fill, L4 alles)
        var byStep = {};
        drumNotes.forEach(function (n) {
          var id = GM_DRUM[n.note]; if (!id) return;
          var s = stepOf(n.tick);
          (byStep[s] = byStep[s] || []).push({ id: id, limb: id === 'kick' ? 'F' : PADS[id].def });
        });
        function mkDrums(filt, padFilt) {
          return Object.keys(byStep).map(Number).sort(function (a, b) { return a - b; })
            .filter(function (s) { return filt(s); })
            .map(function (s) { return { step: s, pads: (padFilt ? byStep[s].filter(padFilt) : byStep[s]).filter(function (p) { return p.id; }) }; })
            .filter(function (ev) { return ev.pads.length; });
        }
        var levels = [
          { tip: 'Stufe 1 (MIDI): Kick & Snare auf den Viertelnoten.', events: mkDrums(function (s) { return s % 4 === 0; }, function (p) { return p.id === 'kick' || p.id === 'snare'; }) },
          { tip: 'Stufe 2 (MIDI): Alle Schläge auf geraden Achteln.', events: mkDrums(function (s) { return s % 2 === 0; }) },
          { tip: 'Stufe 3 (MIDI): Original ohne Fill (letzte 4 Steps).', events: mkDrums(function (s) { return s < 28; }) },
          { tip: 'Stufe 4 (MIDI): kompletter 2-Takt-Loop aus der MIDI-Datei.', events: mkDrums(function () { return true; }) }
        ];
        var song = validateAndAuditSong({
          title: name, artist: 'MIDI-Import', bpm: bpm, diff: 1,
          audit: { status: 'MIDI-Import ✓', origBpm: bpm, notes: ['Import aus MIDI: ' + m.tracks.length + ' Spuren, Tempo ' + bpm + ' BPM (aus Tempo-Event).', 'GM-Kanal 10 → Alesis-Pads gemappt; tiefste melodische Spur → E-Bass, Gitarre wird daraus abgeleitet.'] },
          levels: levels
        });
        song.bassRoot = bassTr.length ? midiName(bassTr[0].note) : 'E1';
        if (bassTr.length) {
          var bStep = {};
          bassTr.forEach(function (n) {
            var s = stepOf(n.tick);
            if (!bStep[s] || n.note < bStep[s].midiN) bStep[s] = { step: s, midiN: n.note, note: midiName(n.note), semi: 0, dur: Math.max(1, Math.min(4, Math.round(n.dur / q))) };
          });
          function mkBass(filt) {
            return Object.keys(bStep).map(Number).sort(function (a, b) { return a - b; }).filter(filt).map(function (s) {
              var e = bStep[s]; e.pos = notePos(e.note, e.semi, BASS_STRINGS); return { step: e.step, note: e.note, semi: e.semi, dur: e.dur, pos: e.pos };
            });
          }
          song.bassLevels = [
            { tip: 'Stufe 1 (MIDI-Bass): Grundton auf den Viertelnoten.', events: mkBass(function (s) { return s % 4 === 0; }) },
            { tip: 'Stufe 2 (MIDI-Bass): Auf geraden Achteln.', events: mkBass(function (s) { return s % 2 === 0; }) },
            { tip: 'Stufe 3 (MIDI-Bass): ohne Fill.', events: mkBass(function (s) { return s < 28; }) },
            { tip: 'Stufe 4 (MIDI-Bass): komplette Bass-Spur.', events: mkBass(function () { return true; }) }
          ];
        } else buildBassFromDrums(song);
        buildGuitarFromBass(song);
        if (!song.sections) song.sections = [{ name: 'Strophe', lvl: 1 }, { name: 'Refrain', lvl: 3 }];
        PRESETS.push(song);
        saveProgress(); S.song = song; S.lvl = 0; S.loopMode = 0; setBpmSmooth(song.bpm * 0.75);
        renderStartScreen(); syncUI();
        document.getElementById('modal-songs').classList.remove('open');
        fillAudit(); document.getElementById('modal-audit').classList.add('open');
        toast('🎹 MIDI importiert: ' + name + ' (' + bpm + ' BPM, ' + drumNotes.length + ' Drum-Noten, ' + bassTr.length + ' Bass-Noten)');
      }
      actions['import-midi'] = function () { var fi = document.getElementById('inpMidi'); if (fi) fi.click(); };
      var inpMidiEl = document.getElementById('inpMidi');
      if (inpMidiEl) inpMidiEl.addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0]; if (!f) return;
        var rd = new FileReader();
        rd.onload = function () {
          try { importMidiFile(new Uint8Array(rd.result), f.name.replace(/\.[^.]+$/, '')); }
          catch (err) { toast('MIDI-Import fehlgeschlagen: ' + err.message); }
          e.target.value = '';
        };
        rd.readAsArrayBuffer(f);
      });

      document.getElementById('rngSens').addEventListener('input', function (e) { S.sens = Number(e.target.value); document.getElementById('lblSens').textContent = S.sens + '%'; });
      document.getElementById('rngLat').addEventListener('input', function (e) { S.lat = Number(e.target.value); document.getElementById('lblLat').textContent = S.lat + ' ms'; });
      document.getElementById('rngVol').addEventListener('input', function (e) { S.vol = Number(e.target.value) / 100; document.getElementById('lblVol').textContent = e.target.value + '%'; });
      document.getElementById('inpKey').value = S.apiKey;

      /* 6. CANVASES: 1:1 ALESIS KIT + iPAD 32-STEP MATRIX + 3D HIGHWAY */
      var kCv = document.getElementById('kitCanvas'), kCtx = kCv.getContext('2d'), kSz = {w:300,h:180};
      var hCv = document.getElementById('hwCanvas'), hCtx = hCv.getContext('2d'), hSz = {w:300,h:240};
      var wCv = document.getElementById('waveCanvas'), wCtx = wCv.getContext('2d'), wSz = {w:140,h:34};
      var mCv = document.getElementById('matCanvas'), mCtx = mCv.getContext('2d'), mSz = {w:600,h:86};

      function fit(cv, ctx, id, sz) {
        var el = document.getElementById(id); if (!el) return;
        var r = el.getBoundingClientRect(); if (r.width < 10 || r.height < 10) return;
        var dpr = Math.min(window.devicePixelRatio || 1, 2), pw = Math.floor(r.width * dpr), ph = Math.floor(r.height * dpr);
        if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); sz.w = r.width; sz.h = r.height;
      }
      function onResize() {
        applyDeviceLayout();
        fit(kCv, kCtx, 'kitWrap', kSz); fit(hCv, hCtx, 'hwWrap', hSz); fit(wCv, wCtx, 'waveWrap', wSz);
        if (S.isIpad) fit(mCv, mCtx, 'matWrap', mSz);
        forceRedraw = true;
      }
      window.addEventListener('resize', onResize);
      if (window.ResizeObserver) {
        var ro = new ResizeObserver(onResize);
        ro.observe(document.getElementById('kitWrap')); ro.observe(document.getElementById('hwWrap')); ro.observe(document.getElementById('matWrap'));
      }

      // Direct Tap on Alesis Kit (bzw. E-Bass: 4 Saiten tippen = offene Saite)
      function tapPad(cx, cy) {
        var r = kCv.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
        if (S.instrument !== 'drums') {
          var strings = S.instrument === 'bass' ? BASS_STRINGS : GUITAR_STRINGS;
          var si = Math.max(0, Math.min(strings.length - 1, Math.floor((y / Math.max(1, r.height)) * strings.length)));
          var fret = Math.max(0, Math.min(12, Math.floor(((r.width - x) / Math.max(1, r.width)) * 13)));
          initAudio();
          var tpos = { string: si, fret: fret };
          if (S.instrument === 'bass') playBass(strings[si], fret, nowS(), 1.1, tpos); else playGuitar(strings[si], fret, nowS(), 1.1, tpos);
          S.padHit[S.instrument] = nowS(); S.wave[S.wIdx] = 0.85;
          S.hits.push({ id: S.instrument, note: strings[si], semi: fret, pos: tpos, t: nowS() }); if (S.hits.length > 20) S.hits.shift();
          if (S.playing) judgeHit(nowV(), S.instrument, PADS[S.instrument].band, evMidi(strings[si], fret));
          return;
        }
        for (var i = S.zones.length - 1; i >= 0; i--) {
          var z = S.zones[i], dx = (x - z.cx) / z.rx, dy = (y - z.cy) / z.ry;
          if (dx * dx + dy * dy <= 1.25) {
            initAudio(); playDrum(z.id, nowS(), 1.1); S.padHit[z.id] = nowS(); S.wave[S.wIdx] = 0.85;
            S.hits.push({ id: z.id, t: nowS() }); if (S.hits.length > 20) S.hits.shift();
            if (S.playing) judgeHit(nowV(), z.id, PADS[z.id].band);
            break;
          }
        }
      }
      var lastPadTouch = 0;
      kCv.addEventListener('touchstart', function (e) {
        if (e.changedTouches && e.changedTouches.length) { lastPadTouch = Date.now(); if (e.cancelable) e.preventDefault(); tapPad(e.changedTouches[0].clientX, e.changedTouches[0].clientY); }
      }, { passive: false });
      kCv.addEventListener('mousedown', function (e) { if (Date.now() - lastPadTouch > 400) tapPad(e.clientX, e.clientY); });

      // Direct Tap on iPad 32-Step Matrix to audition any beat
      function tapMatrix(cx) {
        var r = mCv.getBoundingClientRect(), x = cx - r.left, lw = 46;
        if (x < lw) return;
        var stp = Math.max(0, Math.min(31, Math.floor(((x - lw) / Math.max(1, mSz.w - lw)) * 32)));
        S.previewStep = stp; initAudio();
        if (S.instrument !== 'drums') {
          var sl = S.instrument === 'bass' ? S.song.bassLevels : S.song.guitarLevels;
          var bevs = (sl[S.lvl] || { events: [] }).events, bhit = false;
          bevs.forEach(function (ev) { if (ev.step === stp) { (S.instrument === 'bass' ? playBass : playGuitar)(ev.note, ev.semi, nowS(), 1.05, ev.pos); S.padHit[S.instrument] = nowS(); bhit = true; } });
          if (!bhit) playClick(nowS(), stp % 4 === 0);
          return;
        }
        var evs = S.song.levels[S.lvl].events, hitAny = false;
        evs.forEach(function (ev) {
          if (ev.step === stp) ev.pads.forEach(function (p) { playDrum(p.id, nowS(), 1.05); S.padHit[p.id] = nowS(); S.padLimb[p.id] = p.limb; hitAny = true; });
        });
        if (!hitAny) playClick(nowS(), stp % 4 === 0);
      }
      var lastMatTouch = 0;
      mCv.addEventListener('touchstart', function (e) {
        if (e.changedTouches && e.changedTouches.length) { lastMatTouch = Date.now(); if (e.cancelable) e.preventDefault(); tapMatrix(e.changedTouches[0].clientX); }
      }, { passive: false });
      mCv.addEventListener('mousedown', function (e) { if (Date.now() - lastMatTouch > 400) tapMatrix(e.clientX); });

      // Touch/ Maus-Scrubbing auf dem Highway: horizontal wischen = Vor-/Zurückspulen (14 px pro Step)
      var scrub = null;
      function scrubTo(clientX) {
        if (!scrub || !S.playing) return;
        var target = Math.max(-16, scrub.cur + (scrub.x - clientX) / 14);
        var now = nowS();
        S.t0 = now - target * stepS();
        S.nextStep = Math.ceil(target);
        S.notes = []; S.nMap = {}; S.cur32 = -1;
      }
      hCv.addEventListener('touchstart', function (e) {
        if (e.changedTouches && e.changedTouches.length) {
          scrub = { x: e.changedTouches[0].clientX, cur: S.playing ? (nowS() - S.t0) / stepS() : 0 };
          if (e.cancelable) e.preventDefault();
        }
      }, { passive: false });
      hCv.addEventListener('touchmove', function (e) {
        if (scrub && e.changedTouches && e.changedTouches.length) { scrubTo(e.changedTouches[0].clientX); if (e.cancelable) e.preventDefault(); }
      }, { passive: false });
      hCv.addEventListener('touchend', function () { scrub = null; });
      hCv.addEventListener('touchcancel', function () { scrub = null; });
      var lastHwMouse = 0;
      hCv.addEventListener('mousedown', function (e) { lastHwMouse = Date.now(); scrub = { x: e.clientX, cur: S.playing ? (nowS() - S.t0) / stepS() : 0 }; });
      window.addEventListener('mousemove', function (e) { if (scrub && Date.now() - lastHwMouse < 600) scrubTo(e.clientX); });
      window.addEventListener('mouseup', function () { scrub = null; });

      function rRect(c, x, y, w, h, rad) {
        var r = Math.max(0, Math.min(rad, w * 0.5, h * 0.5));
        c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
        c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
      }

      function drawMatrix() {
        if (!S.isIpad || mSz.w < 40) return;
        var W = mSz.w, H = mSz.h; mCtx.clearRect(0, 0, W, H);
        var bassMode = S.instrument !== 'drums';
        var rows = bassMode ? [{ l: S.instrument === 'bass' ? 'BASS' : 'GTR', c: PADS[S.instrument].color }] : M_ROWS;
        var lw = 46, gw = W - lw, cw = gw / 32, topH = 16, rh = (H - topH) / rows.length;
        var activeCol = S.playing ? S.cur32 : S.previewStep;

        // Dim inactive bar when Takt-Focus loop is on
        if (S.loopMode === 1) { mCtx.fillStyle = 'rgba(4,7,15,0.65)'; mCtx.fillRect(lw + 16 * cw, 0, 16 * cw, H); }
        if (S.loopMode === 2) { mCtx.fillStyle = 'rgba(4,7,15,0.65)'; mCtx.fillRect(lw, 0, 16 * cw, H); }

        // Column grid + Counting Syllables
        mCtx.textAlign = 'center'; mCtx.textBaseline = 'middle';
        for (var s = 0; s < 32; s++) {
          var x = lw + s * cw, isBeat = (s % 4 === 0), isBar = (s % 16 === 0);
          if (s === activeCol) { mCtx.fillStyle = 'rgba(34,211,238,0.22)'; mCtx.fillRect(x, 0, cw, H); }
          mCtx.beginPath(); mCtx.moveTo(x, 0); mCtx.lineTo(x, H);
          mCtx.strokeStyle = isBar ? '#fbbf24' : (isBeat ? 'rgba(148,163,184,0.38)' : 'rgba(51,65,85,0.35)');
          mCtx.lineWidth = isBar ? 2 : 1; mCtx.stroke();
          mCtx.fillStyle = s === activeCol ? '#22d3ee' : (isBeat ? '#f8fafc' : '#64748b');
          mCtx.font = (isBeat ? '900 ' : '700 ') + (cw > 18 ? '9.5px' : '8px') + ' monospace';
          mCtx.fillText(SYL[s % 16], x + cw * 0.5, topH * 0.5);
        }

        // Row labels & lines
        for (var r = 0; r < rows.length; r++) {
          var y = topH + r * rh;
          mCtx.beginPath(); mCtx.moveTo(0, y); mCtx.lineTo(W, y); mCtx.strokeStyle = 'rgba(35,52,92,0.6)'; mCtx.lineWidth = 1; mCtx.stroke();
          mCtx.fillStyle = rows[r].c; mCtx.font = '900 9px sans-serif'; mCtx.textAlign = 'left';
          mCtx.fillText(rows[r].l, 3, y + rh * 0.5 + 0.5);
        }

        // Active Step Gems + Sticking R/L/F (bzw. Bass-Noten)
        mCtx.textAlign = 'center';
        if (bassMode) {
          var sl2 = S.instrument === 'bass' ? S.song.bassLevels : S.song.guitarLevels;
          var bevs = (sl2[S.lvl] || { events: [] }).events;
          for (var e2 = 0; e2 < bevs.length; e2++) {
            var st2 = bevs[e2].step, cx2 = lw + st2 * cw + cw * 0.5, ry2 = topH + rh * 0.5;
            var bw2 = Math.max(10, cw - 3), bh2 = Math.max(10, rh - 4);
            rRect(mCtx, cx2 - bw2 * 0.5, ry2 - bh2 * 0.5, bw2, bh2, 3.5);
            mCtx.fillStyle = PADS[S.instrument].color; mCtx.fill();
            if (st2 === activeCol) { mCtx.strokeStyle = '#fff'; mCtx.lineWidth = 1.5; mCtx.stroke(); }
            if (cw >= 14) { mCtx.fillStyle = '#050811'; mCtx.font = '900 8.5px sans-serif';
              var lbl = bevs[e2].note + (bevs[e2].semi === 12 ? '+8' : bevs[e2].semi === 7 ? '+5' : '');
              if (bevs[e2].pos) lbl += ' S' + (bevs[e2].pos.string + 1) + '/' + bevs[e2].pos.fret;
              mCtx.fillText(lbl, cx2, ry2 + 0.5); }
          }
          return;
        }
        var evs = S.song.levels[S.lvl].events;
        for (var e = 0; e < evs.length; e++) {
          var st = evs[e].step, cx = lw + st * cw + cw * 0.5;
          evs[e].pads.forEach(function (p) {
            var d = PADS[p.id], ry = topH + d.mRow * rh + rh * 0.5, bw = Math.max(8, cw - 3), bh = Math.max(9, rh - 2.5);
            rRect(mCtx, cx - bw * 0.5, ry - bh * 0.5, bw, bh, 3.5);
            mCtx.fillStyle = d.color; mCtx.fill();
            if (st === activeCol) { mCtx.strokeStyle = '#fff'; mCtx.lineWidth = 1.5; mCtx.stroke(); }
            if (cw >= 14) { mCtx.fillStyle = '#050811'; mCtx.font = '900 8.5px sans-serif'; mCtx.fillText(p.limb, cx, ry + 0.5); }
          });
        }
      }

      function drawKit(now) {
        var W = kSz.w, H = kSz.h; kCtx.clearRect(0, 0, W, H);
        if (S.instrument !== 'drums') {
          // Saiteninstrument: Bass (4) oder Gitarre (6) als spielbare Tap-Flaechen
          var strings = S.instrument === 'bass' ? BASS_STRINGS : GUITAR_STRINGS;
          var age = now - (S.padHit[S.instrument] || -9), pls = (age >= 0 && age < 0.28) ? (1 - age / 0.28) : 0;
          var x0 = W * 0.08, x1 = W * 0.92;
          kCtx.fillStyle = '#101624'; kCtx.fillRect(x0 - 14, H * 0.12, (x1 - x0) + 28, H * 0.76);
          kCtx.strokeStyle = '#3b4d70'; kCtx.lineWidth = 1.5; kCtx.strokeRect(x0 - 14, H * 0.12, (x1 - x0) + 28, H * 0.76);
          kCtx.fillStyle = '#1f2937'; kCtx.fillRect(x1 + 10, H * 0.10, 12, H * 0.80); // Sattel rechts
          // Gitarre: 12 Buende zeichnen + Zielposition (Saite/Bund) des naechsten Events highlighten
          var isGtr = S.instrument !== 'drums', nFrets = 12;
          var prePos = null;
          if (isGtr && S.playing) {
            var sd2 = stepS(), gl = ((S.instrument === 'bass' ? S.song.bassLevels : S.song.guitarLevels)[S.lvl] || { events: [] }).events;
            var cf2 = (nowV() - S.t0) / sd2;
            for (var a2 = Math.max(0, Math.floor(cf2)); a2 <= Math.ceil(cf2 + 0.75 / sd2); a2++) {
              var dt2 = (S.t0 + a2 * sd2) - nowV();
              if (dt2 >= 0 && dt2 <= 0.75) gl.forEach(function (ev) { if (ev.step === mapAbsToStep32(a2) && ev.pos) prePos = ev.pos; });
            }
          }
          if (isGtr) {
            for (var f2 = 1; f2 <= nFrets; f2++) {
              var fx = x1 - (x1 - x0) * f2 / (nFrets + 1); // Bund 0 rechts
              kCtx.beginPath(); kCtx.moveTo(fx, H * 0.12); kCtx.lineTo(fx, H * 0.88);
              kCtx.strokeStyle = '#2b3a5c'; kCtx.lineWidth = 1; kCtx.stroke();
              kCtx.fillStyle = '#64748b'; kCtx.font = '700 8px sans-serif'; kCtx.textAlign = 'center'; kCtx.fillText(String(f2), fx, H * 0.93);
            }
          }
          for (var s = 0; s < strings.length; s++) {
            var y = H * (0.14 + s * (0.72 / (strings.length - 1)));
            kCtx.beginPath(); kCtx.moveTo(x0, y); kCtx.lineTo(x1, y);
            kCtx.strokeStyle = pls > 0 ? PADS[S.instrument].color : '#94a3b8'; kCtx.lineWidth = s === 0 ? 3 : 2; kCtx.stroke();
            kCtx.fillStyle = PADS[S.instrument].color; kCtx.font = '900 12px sans-serif'; kCtx.textAlign = 'center'; kCtx.textBaseline = 'middle';
            kCtx.fillText(strings[s], x1 + 34, y); // Saiten-Name rechts
            if (pls > 0) { kCtx.beginPath(); kCtx.arc((x0 + x1) / 2, y, 16 + (1 - pls) * 10, 0, Math.PI * 2); kCtx.strokeStyle = PADS[S.instrument].color; kCtx.lineWidth = 3; kCtx.stroke(); }
            if (prePos && prePos.string === s) { // Ziel-Bund highlighten
              var px = x1 - (x1 - x0) * (prePos.fret + 0.5) / (nFrets + 1);
              kCtx.beginPath(); kCtx.arc(px, y, 11, 0, Math.PI * 2);
              kCtx.fillStyle = 'rgba(251,146,60,0.9)'; kCtx.fill();
              kCtx.fillStyle = '#050811'; kCtx.font = '900 10px sans-serif'; kCtx.fillText(String(prePos.fret), px, y);
            }
          }
          kCtx.fillStyle = '#e2e8f0'; kCtx.font = '800 11px sans-serif'; kCtx.textAlign = 'center';
          kCtx.fillText('Grundton: ' + (S.song.bassRoot || 'E1') + ' · Saiten antippen!', (x0 + x1) / 2, H * 0.06);
          S.zones = [];
          return;
        }
        var bw = W, bh = W / 1.65; if (bh > H) { bh = H; bw = H * 1.65; }
        var ox = (W - bw) * 0.5, oy = (H - bh) * 0.5;
        // Rack + left headphones + Alesis module + dynamic iPad/iPhone mount + pedals
        kCtx.strokeStyle = '#1f2937'; kCtx.lineWidth = Math.max(4, bw * 0.017); kCtx.lineCap = 'round';
        kCtx.beginPath();
        kCtx.moveTo(ox + bw * 0.08, oy + bh * 0.50); kCtx.lineTo(ox + bw * 0.09, oy + bh * 0.90);
        kCtx.moveTo(ox + bw * 0.39, oy + bh * 0.42); kCtx.lineTo(ox + bw * 0.39, oy + bh * 0.87);
        kCtx.moveTo(ox + bw * 0.80, oy + bh * 0.44); kCtx.lineTo(ox + bw * 0.79, oy + bh * 0.89);
        kCtx.moveTo(ox + bw * 0.08, oy + bh * 0.53); kCtx.quadraticCurveTo(ox + bw * 0.44, oy + bh * 0.41, ox + bw * 0.80, oy + bh * 0.47);
        kCtx.stroke();
        kCtx.strokeStyle = '#64748b'; kCtx.lineWidth = 2.5; kCtx.beginPath(); kCtx.arc(ox + bw * 0.075, oy + bh * 0.67, bw * 0.022, Math.PI, 0); kCtx.stroke();
        rRect(kCtx, ox + bw * 0.275, oy + bh * 0.39, bw * 0.11, bh * 0.15, 6); kCtx.fillStyle = '#151d2e'; kCtx.fill(); kCtx.strokeStyle = '#3b4d70'; kCtx.lineWidth = 1.2; kCtx.stroke();
        kCtx.fillStyle = '#22d3ee'; kCtx.font = '800 ' + Math.max(8, Math.floor(bw * 0.021)) + 'px monospace'; kCtx.textAlign = 'center'; kCtx.fillText(String(S.bpm), ox + bw * 0.33, oy + bh * 0.46);

        // Central rack holder draws a wider iPad tablet in iPad mode or sleek iPhone in compact mode!
        var iw = S.isIpad ? (S.land ? bw * 0.13 : bw * 0.092) : (S.land ? bw * 0.09 : bw * 0.052);
        var ih = S.isIpad ? (S.land ? bh * 0.14 : bh * 0.185) : (S.land ? bh * 0.092 : bh * 0.14);
        rRect(kCtx, ox + bw * 0.573 - iw * 0.5, oy + bh * 0.23 - ih * 0.5, iw, ih, S.isIpad ? 5 : 4);
        kCtx.fillStyle = '#091326'; kCtx.fill(); kCtx.strokeStyle = S.isIpad ? '#c084fc' : '#22d3ee'; kCtx.lineWidth = 1.5; kCtx.stroke();
        if (S.isIpad) { kCtx.fillStyle = '#e9d5ff'; kCtx.font = '800 ' + Math.max(7, Math.floor(bw * 0.014)) + 'px sans-serif'; kCtx.fillText('iPad', ox + bw * 0.573, oy + bh * 0.23); }

        rRect(kCtx, ox + bw * 0.175, oy + bh * 0.82, bw * 0.048, bh * 0.13, 4); kCtx.fillStyle = '#1e293b'; kCtx.fill();
        rRect(kCtx, ox + bw * 0.566, oy + bh * 0.83, bw * 0.048, bh * 0.13, 4); kCtx.fill();

        var pre = {}, sd = stepS(), evs = S.song.levels[S.lvl].events;
        if (S.playing) {
          var cf = (nowV() - S.t0) / sd;
          for (var a = Math.max(0, Math.floor(cf)); a <= Math.ceil(cf + 0.75 / sd); a++) {
            var dt = (S.t0 + a * sd) - nowV();
            if (dt >= 0 && dt <= 0.75) {
              var s32 = mapAbsToStep32(a);
              evs.forEach(function (ev) { if (ev.step === s32) ev.pads.forEach(function (p) { pre[p.id] = p.limb; }); });
            }
          }
        } else if (evs[0]) evs[0].pads.forEach(function (p) { pre[p.id] = p.limb; });

        var zs = [];
        ORDER.forEach(function (id) {
          var p = PADS[id], cx = ox + bw * p.nx, cy = oy + bh * p.ny, rx = Math.max(10, bw * p.rx), ry = Math.max(9, bh * p.ry * 1.5);
          zs.push({ id:id, cx:cx, cy:cy, rx:rx * 1.15, ry:ry * 1.15 });
          var age = now - S.padHit[id], pls = (age >= 0 && age < 0.28) ? (1 - age / 0.28) : 0;
          if (pre[id]) { kCtx.save(); kCtx.setLineDash([4, 4]); kCtx.beginPath(); kCtx.ellipse(cx, cy, rx + 5, ry + 5, 0, 0, Math.PI * 2); kCtx.strokeStyle = p.color; kCtx.lineWidth = 2.3; kCtx.stroke(); kCtx.restore(); }
          if (pls > 0) { kCtx.beginPath(); kCtx.ellipse(cx, cy, rx + (1 - pls) * 14, ry + (1 - pls) * 14, 0, 0, Math.PI * 2); kCtx.strokeStyle = p.color; kCtx.lineWidth = 3; kCtx.stroke(); }
          kCtx.beginPath(); kCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); kCtx.fillStyle = p.type === 'cym' ? '#181f2e' : '#101624'; kCtx.fill();
          kCtx.strokeStyle = pls > 0 ? '#fff' : p.color; kCtx.lineWidth = pls > 0 ? 3 : 1.8; kCtx.stroke();
          if (p.type === 'cym') {
            kCtx.beginPath(); kCtx.moveTo(cx, cy); kCtx.ellipse(cx, cy, rx * 0.94, ry * 0.94, 0, 0.45, 2.5); kCtx.closePath();
            kCtx.fillStyle = pls > 0 ? p.color : 'rgba(255,255,255,0.09)'; kCtx.fill();
          } else {
            kCtx.beginPath(); kCtx.ellipse(cx, cy, rx * 0.8, ry * 0.8, 0, 0, Math.PI * 2); kCtx.fillStyle = pls > 0 ? p.color : '#1b2438'; kCtx.fill();
            if (p.type === 'mesh') { kCtx.fillStyle = '#cbd5e1'; for (var l = 0; l < 6; l++) { var ag = (l / 6) * Math.PI * 2; kCtx.beginPath(); kCtx.arc(cx + Math.cos(ag) * rx * 0.9, cy + Math.sin(ag) * ry * 0.9, 1.8, 0, Math.PI * 2); kCtx.fill(); } }
          }
          var lmb = pre[id] || (pls > 0 ? S.padLimb[id] : '');
          kCtx.textAlign = 'center'; kCtx.textBaseline = 'middle'; kCtx.fillStyle = pls > 0 ? '#060a14' : '#f8fafc';
          kCtx.font = '900 ' + Math.max(9, Math.floor(bw * 0.023)) + 'px sans-serif'; kCtx.fillText(lmb ? (p.code + '·' + lmb) : p.code, cx, cy);
        });
        S.zones = zs;
      }

      function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }

      function proj(u, pr, W, tY, bY) {
        var cv = Math.pow(Math.max(0, Math.min(1.12, pr)), 1.28), sp = W * ((S.land || S.isIpad ? 0.58 : 0.52) + cv * 0.40);
        return { x: (W - sp) * 0.5 + u * sp, y: tY + cv * (bY - tY), sp: sp, sc: 0.58 + cv * 0.42 };
      }

      function drawHighway(now) {
        var W = hSz.w, H = hSz.h; hCtx.clearRect(0, 0, W, H);
        var bassMode = S.instrument !== 'drums';
        var lanes = bassMode ? [{ l: S.instrument === 'bass' ? 'BASS' : 'GTR', c: PADS[S.instrument].color }] : (S.lanes7 ? L7 : L4), lc = lanes.length, tY = 28, bY = Math.max(95, H - 30), sd = stepS(), lk = S.lookSec;
        var tl = proj(0, 0, W, tY, bY), tr = proj(1, 0, W, tY, bY), bl = proj(0, 1.1, W, tY, bY), br = proj(1, 1.1, W, tY, bY);
        hCtx.beginPath(); hCtx.moveTo(tl.x, tl.y); hCtx.lineTo(tr.x, tr.y); hCtx.lineTo(br.x, br.y); hCtx.lineTo(bl.x, bl.y); hCtx.closePath(); hCtx.fillStyle = '#091022'; hCtx.fill();
        for (var i = 0; i <= lc; i++) {
          var p0 = proj(i / lc, 0, W, tY, bY), p1 = proj(i / lc, 1.1, W, tY, bY);
          hCtx.beginPath(); hCtx.moveTo(p0.x, p0.y); hCtx.lineTo(p1.x, p1.y);
          hCtx.strokeStyle = (i === 0 || i === lc) ? 'rgba(34,211,238,0.55)' : 'rgba(56,82,140,0.45)'; hCtx.lineWidth = (i === 0 || i === lc) ? 1.8 : 1; hCtx.stroke();
          if (i < lc) { var lb = proj((i + 0.5) / lc, 1, W, tY, bY); hCtx.fillStyle = lanes[i].c; hCtx.font = '900 ' + (S.isIpad ? '11px' : '9.5px') + ' sans-serif'; hCtx.textAlign = 'center'; hCtx.fillText(lanes[i].l, lb.x, bY + 15); }
        }
        var ci = document.getElementById('countinBox');
        if (S.playing) {
          var el = nowV() - S.t0;
          if (el < 0) { ci.classList.add('show'); document.getElementById('countinNum').textContent = String(Math.min(4, Math.max(1, Math.ceil(Math.abs(el) / (sd * 4))))); }
          else {
            ci.classList.remove('show'); var s32 = mapAbsToStep32(Math.floor(el / sd));
            if (s32 !== S.cur32) {
              S.cur32 = s32; document.getElementById('uiBar').textContent = 'Takt ' + (Math.floor(s32 / 16) + 1) + '/2';
              document.getElementById('uiSyl').textContent = SYL[s32 % 16]; var bt = Math.floor((s32 % 16) / 4);
              for (var b = 0; b < 4; b++) document.getElementById('led' + b).className = 'led' + (b === bt ? (b === 0 ? ' on1' : ' on') : '');
            }
          }
        }
        var cur = S.playing ? ((nowV() - S.t0) / sd) : -1.2;
        for (var q = Math.max(0, Math.floor(cur / 4)); q <= Math.ceil((cur + lk / sd) / 4); q++) {
          var gs = q * 4, pr = 1 - (((gs - cur) * sd) / lk);
          if (pr >= 0 && pr <= 1.06) {
            var gl = proj(0, pr, W, tY, bY), gr = proj(1, pr, W, tY, bY), bar = (gs % 16 === 0);
            hCtx.beginPath(); hCtx.moveTo(gl.x, gl.y); hCtx.lineTo(gr.x, gr.y);
            hCtx.strokeStyle = bar ? 'rgba(251,191,36,0.65)' : 'rgba(148,163,184,0.26)'; hCtx.lineWidth = bar ? 2 : 1; hCtx.stroke();
          }
        }
        var sL = proj(0, 1, W, tY, bY), sR = proj(1, 1, W, tY, bY);
        hCtx.beginPath(); hCtx.moveTo(sL.x, bY); hCtx.lineTo(sR.x, bY); hCtx.strokeStyle = '#fb923c'; hCtx.lineWidth = 3.2; hCtx.stroke();

        var evs = S.song.levels[S.lvl].events, a0 = Math.max(0, Math.floor(cur - 2)), a1 = Math.ceil(cur + lk / sd + 2), rows = [];
        var stepLookup = {};
        if (!bassMode) evs.forEach(function (ev) { stepLookup[ev.step] = ev.pads; });
        if (bassMode) {
          var sl3 = S.instrument === 'bass' ? S.song.bassLevels : S.song.guitarLevels;
          var bevs = (sl3[S.lvl] || { events: [] }).events;
          bevs.forEach(function (ev) { stepLookup[ev.step] = [{ id: S.instrument, limb: '', note: ev.note, semi: ev.semi, pos: ev.pos, dur: ev.dur || 0 }]; });
        }
        for (var abs = a0; abs <= a1; abs++) {
          var pds = stepLookup[mapAbsToStep32(abs)];
          if (pds) {
            var prg = 1 - (((abs - cur) * sd) / lk);
            if (prg >= 0 && prg <= 1.06) rows.push({ prg: prg, pads: pds, abs: abs });
          }
        }
        rows.sort(function (a, b) { return a.prg - b.prg; });
        rows.forEach(function (rw) {
          // Sustain-Balken (Notenlänge) bei Saiteninstrumenten
          if (bassMode && rw.pads[0] && rw.pads[0].dur) {
            var prgE = 1 - (((rw.abs + rw.pads[0].dur) - cur) * sd / lk);
            if (prgE > 0) {
              var eC = Math.min(prgE, 1.06);
              var pA = proj(0.10, rw.prg, W, tY, bY), pB = proj(0.90, rw.prg, W, tY, bY), pC = proj(0.90, eC, W, tY, bY), pD = proj(0.10, eC, W, tY, bY);
              hCtx.beginPath(); hCtx.moveTo(pA.x, pA.y); hCtx.lineTo(pB.x, pB.y); hCtx.lineTo(pC.x, pC.y); hCtx.lineTo(pD.x, pD.y); hCtx.closePath();
              hCtx.fillStyle = hexA(PADS[S.instrument].color, 0.38); hCtx.fill();
            }
          }
          if (rw.pads.length > 1) {
            var ix = rw.pads.map(function (p) { return S.lanes7 ? PADS[p.id].l7 : PADS[p.id].l4; }), mn = Math.min.apply(null, ix), mx = Math.max.apply(null, ix);
            if (mx > mn) { var aL = proj((mn + 0.5) / lc, rw.prg, W, tY, bY), aR = proj((mx + 0.5) / lc, rw.prg, W, tY, bY); hCtx.beginPath(); hCtx.moveTo(aL.x, aL.y); hCtx.lineTo(aR.x, aR.y); hCtx.strokeStyle = 'rgba(226,232,240,0.65)'; hCtx.lineWidth = 3 * aL.sc; hCtx.stroke(); }
          }
          rw.pads.forEach(function (p) {
            var d = PADS[p.id], li = S.lanes7 ? d.l7 : d.l4, pt = proj((li + 0.5) / lc, rw.prg, W, tY, bY);
            var gw = Math.max(S.isIpad ? 30 : 24, (pt.sp / lc) * 0.84), gh = Math.max(S.isIpad ? 18 : 15, (S.isIpad ? 28 : 24) * pt.sc);
            rRect(hCtx, pt.x - gw * 0.5, pt.y - gh * 0.5, gw, gh, 6); hCtx.fillStyle = d.color; hCtx.fill(); hCtx.strokeStyle = '#fff'; hCtx.lineWidth = 1.3; hCtx.stroke();
            hCtx.fillStyle = '#050811'; hCtx.font = '900 ' + Math.max(10, Math.floor((S.isIpad ? 13 : 11.5) * pt.sc)) + 'px sans-serif'; hCtx.textAlign = 'center'; hCtx.textBaseline = 'middle';
            var nl = bassMode && p.note ? (S.instrument === 'guitar' ? p.note + '5↓' : p.note + (p.semi === 12 ? '+8' : p.semi === 7 ? '+5' : '')) : (d.code + '·' + p.limb);
            if (bassMode && p.note && p.pos) nl += ' S' + (p.pos.string + 1) + '/' + p.pos.fret;
            hCtx.fillText(gw >= 32 ? nl : (bassMode && p.note ? p.note : d.code), pt.x, pt.y + 0.5);
          });
        });
        // Getroffene Noten laufen als Block den Highway herunter
        for (var h = S.hits.length - 1; h >= 0; h--) {
          var ht2 = S.hits[h], age = now - ht2.t;
          if (age > 1.4) { S.hits.splice(h, 1); continue; }
          var prgH = Math.min(1.06, (age / 1.0) * 1.06);
          var liH = bassMode ? 0 : (S.lanes7 ? PADS[ht2.id].l7 : PADS[ht2.id].l4);
          var ptH = proj((liH + 0.5) / lc, prgH, W, tY, bY);
          var gwH = Math.max(S.isIpad ? 30 : 24, (ptH.sp / lc) * 0.84), ghH = Math.max(S.isIpad ? 18 : 15, (S.isIpad ? 28 : 24) * ptH.sc);
          hCtx.globalAlpha = prgH >= 1 ? Math.max(0, 1 - (age - 1.0) / 0.4) : 1;
          rRect(hCtx, ptH.x - gwH * 0.5, ptH.y - ghH * 0.5, gwH, ghH, 6);
          hCtx.fillStyle = PADS[ht2.id] ? PADS[ht2.id].color : '#a78bfa'; hCtx.fill();
          hCtx.strokeStyle = '#fff'; hCtx.lineWidth = 1.3; hCtx.stroke();
          hCtx.fillStyle = '#050811'; hCtx.font = '900 ' + Math.max(10, Math.floor((S.isIpad ? 13 : 11.5) * ptH.sc)) + 'px sans-serif'; hCtx.textAlign = 'center'; hCtx.textBaseline = 'middle';
          var hl = bassMode && ht2.note ? ht2.note + (ht2.semi ? ' S' + (ht2.pos.string + 1) + '/' + ht2.pos.fret : '') : (PADS[ht2.id] ? PADS[ht2.id].code : '');
          hCtx.fillText(gwH >= 32 ? hl : '', ptH.x, ptH.y + 0.5);
          hCtx.globalAlpha = 1;
        }
        for (var f = S.floats.length - 1; f >= 0; f--) {
          var fl = S.floats[f], ag = now - fl.t; if (ag > 0.7) { S.floats.splice(f, 1); continue; }
          hCtx.globalAlpha = 1 - ag / 0.7; hCtx.fillStyle = fl.col; hCtx.font = '900 16px sans-serif'; hCtx.textAlign = 'center'; hCtx.fillText(fl.txt, W * 0.5, bY - 24 - ag * 30); hCtx.globalAlpha = 1;
        }
      }

      function pollMic(now) {
        S.wIdx = (S.wIdx + 1) % S.wave.length;
        if (S.micOn && analyser && tData) {
          analyser.getFloatTimeDomainData(tData); var pk = 0;
          for (var i = 0; i < tData.length; i++) { var a = Math.abs(tData[i]); if (a > pk) pk = a; }
          S.wave[S.wIdx] = Math.min(1, pk * 2.4);
          var th = (S.sens / 100) * (S.micMode === 'mesh' ? 0.30 : 0.48);
          if (pk > th && (pk - S.prevPk) > th * 0.28 && (now - S.lastOnset) > 0.085) {
            S.lastOnset = now; var bh = null;
            if (fData) { analyser.getByteFrequencyData(fData); var lo = fData[1] + fData[2] + fData[3], md = fData[6] + fData[8] + fData[11], hi = fData[20] + fData[28] + fData[38]; bh = (lo > md * 1.25 && lo > hi) ? 'lo' : (hi > md * 1.15 ? 'hi' : 'mid'); }
            var pm = (S.lastPitch && (now - S.lastPitch.t) < 0.18) ? S.lastPitch.midi : null;
            judgeHit(now - S.lat * 0.001 - hwLatency(), null, bh, pm);
          }
          S.prevPk = pk * 0.82;
          // erkannter Ton live anzeigen (Saiten-Modus)
          if (S.lastPitch && (now - S.lastPitch.t) < 0.5 && S.instrument !== 'drums') {
            var ud = document.getElementById('uiDelta'); if (ud) ud.textContent = '🎤 ' + midiName(S.lastPitch.midi);
          }
        } else S.wave[S.wIdx] = S.wave[(S.wIdx + S.wave.length - 1) % S.wave.length] * 0.82;

        if (S.playing && S.micOn) {
          for (var j = 0; j < S.notes.length; j++) { var n = S.notes[j]; if (!n.done && (now - n.t) > 0.22) { n.done = true; S.st.m++; recPad(n.id, 0); S.streak = 1; setFB('VERPASST (' + PADS[n.id].code + ')', '#fb7185', null); } }
        }
        var W = wSz.w, H = wSz.h; wCtx.clearRect(0, 0, W, H); wCtx.beginPath();
        for (var k = 0; k < S.wave.length; k++) {
          var v = S.wave[(S.wIdx + 1 + k) % S.wave.length], x = (k / (S.wave.length - 1)) * W, y = H * 0.5 + (k % 2 ? 1 : -1) * v * H * 0.42;
          if (k === 0) wCtx.moveTo(x, y); else wCtx.lineTo(x, y);
        }
        wCtx.strokeStyle = S.micOn ? '#10b981' : '#22d3ee'; wCtx.lineWidth = 1.6; wCtx.stroke();
      }

      /* Selektives Redraw: im Standby nur bei Zustandsänderung zeichnen,
         während der Wiedergabe (fließende Bewegung) wie bisher jeden Frame. */
      var forceRedraw = true, lastSig = '';
      function loop() {
        var n = nowS();
        var pulse = '';
        for (var i = 0; i < PAD_LIST.length; i++) { var pid = PAD_LIST[i], age = n - S.padHit[pid]; if (age >= 0 && age < 0.3) pulse += pid; }
        var waveActive = S.micOn;
        if (!waveActive) { for (var k = 0; k < S.wave.length; k++) { if (S.wave[k] > 0.03) { waveActive = true; break; } } }
        var sig = [S.playing, S.cur32, S.previewStep, pulse, S.floats.length > 0, waveActive, S.isIpad, S.loopMode, S.lanes7, S.lookSec, S.bpm, S.lvl, S.song.title].join('|');
        if (forceRedraw || S.playing || sig !== lastSig) {
          if (S.isIpad) drawMatrix();
          drawKit(n);
          drawHighway(n);
          pollMic(n);
          lastSig = sig; forceRedraw = false;
        }
        requestAnimationFrame(loop);
      }
      syncUI(); renderStartScreen(); onResize(); requestAnimationFrame(loop);
      window.__dc.ready = true;

      var rb = document.getElementById('readyBadge');
      if (rb) { rb.textContent = '● Bereit ✓'; rb.style.color = '#10b981'; rb.style.borderColor = '#10b981'; rb.style.background = 'rgba(16,185,129,0.16)'; }
    })();
