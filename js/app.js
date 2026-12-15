(function (global) {
  'use strict';

  var STORAGE_KEY = 'mathBakery_p1_v1';
  var CURRICULUM = global.MathBakery.CURRICULUM || [];
  var Manipulatives = global.MathBakery.Manipulatives;

  var appState = {
    view: 'home', // 'home' | 'unit' | 'stickers' | 'parents'
    unitId: 'u1',
    unitTab: 'story', // 'story' | 'manip' | 'quiz' | 'lang'
    storyIdx: 0,
    quizIdx: 0,
    quizAnswered: {}, // { qId: { selected, correct } }
    quizShowHint: false,
    resetConfirm: false,
    progress: loadProgress()
  };

  function defaultProgress() {
    return {
      stars: {},
      stickers: {},
      quizBest: {},
      voiceOn: true,
      voiceLang: 'zh-HK',
      soundOn: true
    };
  }

  function loadProgress() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultProgress();
      var parsed = JSON.parse(raw);
      return Object.assign(defaultProgress(), parsed);
    } catch (e) {
      return defaultProgress();
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState.progress));
    } catch (e) {
      // ignore storage errors in restricted modes
    }
  }

  /* =========================================================
   * Audio & Speech Helpers
   * ========================================================= */
  var audioCtx = null;

  function playSound(kind) {
    if (!appState.progress.soundOn) return;
    try {
      var AudioCtor = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      var notes = {
        tap: [523.25],
        pop: [659.25],
        gentle: [392.0, 349.23],
        success: [523.25, 659.25, 783.99],
        celebrate: [523.25, 659.25, 783.99, 1046.5]
      }[kind] || [523.25];

      notes.forEach(function (freq, i) {
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        var start = audioCtx.currentTime + i * 0.08;
        gain.gain.setValueAtTime(0.11, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + 0.24);
      });
    } catch (e) {
      // safe no-op
    }
  }

  function adaptSpeechText(text, lang) {
    if (lang !== 'zh-CN' || !text) return text;
    var pairs = [
      ['答啱喇', '答对了'],
      ['好叻呀', '好棒呀'],
      ['點解', '为什么'],
      ['點樣', '怎么'],
      ['睇下', '看看'],
      ['試下', '试一下'],
      ['快啲', '快点'],
      ['細啲', '小一点'],
      ['多啲', '多一点'],
      ['咁樣', '这样'],
      ['邊個', '哪个'],
      ['呢度', '这里'],
      ['嗰個', '那个'],
      ['佢哋', '它们'],
      ['我哋', '我们'],
      ['唔好漏咗', '不要漏掉'],
      ['唔係', '不是'],
      ['唔會', '不会'],
      ['唔使', '不用'],
      ['唔', '不'],
      ['係咪', '是不是'],
      ['係', '是'],
      ['嘅', '的'],
      ['喺度', '在这里'],
      ['喺', '在'],
      ['咗', '了'],
      ['嚟到', '来到'],
      ['嚟', '来'],
      ['㗎', '呀'],
      ['喇', '啦'],
      ['佢', '它'],
      ['睇', '看'],
      ['搵', '找'],
      ['揀', '选'],
      ['數下', '数一下'],
      ['返番去', '回到'],
      ['仲要', '还要'],
      ['仲有', '还有'],
      ['仲', '还'],
      ['同埋', '还有'],
      ['埋一齊', '在一起'],
      ['晒', '光'],
      ['啲', '点'],
      ['嘢', '东西']
    ];
    var out = text;
    pairs.forEach(function (pair) {
      out = out.split(pair[0]).join(pair[1]);
    });
    return out;
  }

  function pickVoice(voices, targetLang) {
    if (!voices || !voices.length) return null;
    var lower = function (v) { return (v.lang || '').toLowerCase(); };
    var nameLower = function (v) { return (v.name || '').toLowerCase(); };
    if (targetLang === 'zh-CN') {
      return voices.find(function (v) { return lower(v) === 'zh-cn' || lower(v).indexOf('zh-cn') === 0 || lower(v).indexOf('cmn-hans') === 0; }) ||
        voices.find(function (v) { return lower(v).indexOf('zh-tw') === 0 || nameLower(v).indexOf('mandarin') >= 0 || nameLower(v).indexOf('tingting') >= 0; }) ||
        voices.find(function (v) { return lower(v).indexOf('zh') === 0; });
    }
    return voices.find(function (v) { return lower(v) === 'zh-hk' || lower(v).indexOf('zh-hk') === 0 || lower(v).indexOf('yue') === 0 || nameLower(v).indexOf('cantonese') >= 0 || nameLower(v).indexOf('sinji') >= 0; }) ||
      voices.find(function (v) { return lower(v).indexOf('zh-tw') === 0; }) ||
      voices.find(function (v) { return lower(v).indexOf('zh') === 0; });
  }

  function speak(text) {
    if (!appState.progress.voiceOn || !text) return;
    try {
      if (!global.speechSynthesis) return;
      global.speechSynthesis.cancel();
      var lang = appState.progress.voiceLang === 'zh-CN' ? 'zh-CN' : 'zh-HK';
      var spokenText = adaptSpeechText(text, lang);
      var utter = new SpeechSynthesisUtterance(spokenText);
      var voices = global.speechSynthesis.getVoices ? global.speechSynthesis.getVoices() : [];
      var chosen = pickVoice(voices, lang);
      if (chosen) utter.voice = chosen;
      utter.lang = (chosen && chosen.lang) ? chosen.lang : lang;
      utter.rate = 0.92;
      utter.pitch = 1.08;
      global.speechSynthesis.speak(utter);
    } catch (e) {
      // safe no-op
    }
  }

  var helpers = { playSound: playSound, speak: speak };

  function launchConfetti() {
    var layer = document.getElementById('confetti-layer');
    if (!layer) return;
    layer.innerHTML = '';
    var colors = ['#FF7A90', '#38BFA7', '#FFB703', '#8B7CF6', '#60A5FA'];
    for (var i = 0; i < 42; i++) {
      var piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.left = (Math.random() * 100) + '%';
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = (Math.random() * 0.6) + 's';
      layer.appendChild(piece);
    }
    setTimeout(function () { layer.innerHTML = ''; }, 3000);
  }

  /* =========================================================
   * DOM Helpers
   * ========================================================= */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var val = attrs[k];
        if (k === 'className') node.className = val;
        else if (k === 'text') node.textContent = val;
        else if (k === 'html') node.innerHTML = val;
        else if (k.indexOf('on') === 0 && typeof val === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), val);
        } else if (typeof val === 'boolean') {
          if (val) {
            node.setAttribute(k, '');
            if (k in node) node[k] = true;
          } else {
            node.removeAttribute(k);
            if (k in node) node[k] = false;
          }
        } else if (val !== null && val !== undefined) {
          node.setAttribute(k, val);
        }
      });
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(function (c) {
        if (c === null || c === undefined) return;
        if (typeof c === 'string') node.appendChild(document.createTextNode(c));
        else node.appendChild(c);
      });
    }
    return node;
  }

  function renderStars(count) {
    var s = '';
    for (var i = 0; i < 3; i++) s += i < count ? '⭐' : '☆';
    return s;
  }

  function getTotalStats() {
    var totalStars = 0;
    var unlockedCount = 0;
    CURRICULUM.forEach(function (u) {
      totalStars += appState.progress.stars[u.id] || 0;
      if (appState.progress.stickers[u.id]) unlockedCount++;
    });
    return { totalStars: totalStars, maxStars: CURRICULUM.length * 3, unlockedCount: unlockedCount };
  }

  /* =========================================================
   * Story Scene & Quiz Visual SVG Renderers
   * ========================================================= */
  function renderStoryScene(sceneKey) {
    var map = {
      u1_s1: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FFF0F3"/><ellipse cx="90" cy="115" rx="65" ry="22" fill="#fff" stroke="#F472B6" stroke-width="3"/><text x="90" y="106" text-anchor="middle" font-size="30">🧁🧁</text><text x="150" y="105" text-anchor="middle" font-size="28" font-weight="bold" fill="#FF7A90">+</text><ellipse cx="215" cy="115" rx="65" ry="22" fill="#fff" stroke="#38BFA7" stroke-width="3"/><text x="215" y="106" text-anchor="middle" font-size="26">🧁🧁🧁</text><text x="150" y="156" text-anchor="middle" font-size="16" font-weight="bold" fill="#3D314A">2 + 3 = 5 個杯子蛋糕！</text></svg>',
      u1_s2: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FEF9C3"/><text x="150" y="75" text-anchor="middle" font-size="42" font-weight="900" fill="#DB2777">1 + 2 = 3</text><rect x="78" y="95" width="52" height="28" rx="12" fill="#DCFCE7"/><text x="104" y="114" text-anchor="middle" font-size="14" font-weight="bold" fill="#166534">加號</text><rect x="166" y="95" width="52" height="28" rx="12" fill="#FFE4E6"/><text x="192" y="114" text-anchor="middle" font-size="14" font-weight="bold" fill="#9D174D">等號</text><text x="150" y="152" text-anchor="middle" font-size="15" font-weight="bold" fill="#3D314A">讀作：1 加 2 等於 3</text></svg>',
      u1_s3: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#EEFDF9"/><text x="150" y="65" text-anchor="middle" font-size="26" font-weight="bold" fill="#1D4ED8">6 + 5 = 11</text><text x="150" y="96" text-anchor="middle" font-size="22">🔄 交換位置</text><text x="150" y="132" text-anchor="middle" font-size="26" font-weight="bold" fill="#DB2777">5 + 6 = 11</text></svg>',
      u2_s1: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FFF7ED"/><text x="150" y="78" text-anchor="middle" font-size="30">🫖 🫖 🫖  [🫖 🫖]</text><text x="150" y="124" text-anchor="middle" font-size="18" font-weight="bold" fill="#9A3412">5 取去 2 是 3 → 5 − 2 = 3</text></svg>',
      u2_s2: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#F0F9FF"/><text x="150" y="58" text-anchor="middle" font-size="22">🍴🍴🍴🍴🍴🍴🍴🍴🍴🍴🍴</text><text x="150" y="84" text-anchor="middle" font-size="16" fill="#3D314A">|  |  |  |  |  |  |  |</text><text x="115" y="110" text-anchor="middle" font-size="22">🥄🥄🥄🥄🥄🥄🥄🥄</text><text x="150" y="150" text-anchor="middle" font-size="16" font-weight="bold" fill="#1E40AF">11 和 8 相差 3！</text></svg>',
      u2_s3: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FAF5FF"/><circle cx="70" cy="90" r="30" fill="#DDD6FE"/><text x="70" y="98" text-anchor="middle" font-size="26" font-weight="900">7</text><circle cx="230" cy="90" r="30" fill="#FDE68A"/><text x="230" y="98" text-anchor="middle" font-size="26" font-weight="900">16</text><path d="M104,74 Q150,42 196,74" fill="none" stroke="#2563EB" stroke-width="3"/><text x="150" y="50" text-anchor="middle" font-size="15" font-weight="bold" fill="#2563EB">+ 9</text><path d="M196,108 Q150,140 104,108" fill="none" stroke="#DC2626" stroke-width="3"/><text x="150" y="146" text-anchor="middle" font-size="15" font-weight="bold" fill="#DC2626">− 9</text></svg>',
      u3_s1: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#EFF6FF"/><polygon points="45,65 85,50 110,65 70,80" fill="#93C5FD" stroke="#1E3A8A" stroke-width="2"/><rect x="45" y="65" width="38" height="45" fill="#60A5FA" stroke="#1E3A8A" stroke-width="2"/><text x="78" y="140" text-anchor="middle" font-size="15" font-weight="bold">角柱</text><polygon points="210,45 170,110 218,120" fill="#7DD3FC" stroke="#0C4A6E" stroke-width="2"/><polygon points="210,45 218,120 250,104" fill="#38BDF8" stroke="#0C4A6E" stroke-width="2"/><text x="212" y="145" text-anchor="middle" font-size="15" font-weight="bold">角錐</text></svg>',
      u3_s2: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FFF7ED"/><rect x="38" y="55" width="44" height="58" rx="6" fill="#A5B4FC" stroke="#312E81" stroke-width="2"/><ellipse cx="60" cy="55" rx="22" ry="8" fill="#C7D2FE" stroke="#312E81" stroke-width="2"/><text x="60" y="142" text-anchor="middle" font-size="14" font-weight="bold">圓柱</text><polygon points="150,45 122,112 178,112" fill="#FDBA74" stroke="#7C2D12" stroke-width="2"/><text x="150" y="142" text-anchor="middle" font-size="14" font-weight="bold">圓錐</text><circle cx="240" cy="82" r="28" fill="#FB923C" stroke="#9A3412" stroke-width="2"/><text x="240" y="142" text-anchor="middle" font-size="14" font-weight="bold">球</text></svg>',
      u3_s3: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#ECFDF5"/><text x="150" y="88" text-anchor="middle" font-size="54">🚂</text><text x="150" y="138" text-anchor="middle" font-size="15" font-weight="bold" fill="#065F46">3 個角柱 · 2 個圓柱 · 1 個圓錐 · 2 個球</text></svg>',
      u4_s1: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FAF5FF"/><text x="150" y="72" text-anchor="middle" font-size="19" font-weight="bold" fill="#6D28D9">順數：45 → 46 → 47 → 48</text><text x="150" y="118" text-anchor="middle" font-size="19" font-weight="bold" fill="#DB2777">倒數：100 → 99 → 98 → 97</text></svg>',
      u4_s2: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FFFBEB"/><rect x="85" y="25" width="130" height="105" rx="12" fill="#FDE68A" stroke="#D97706" stroke-width="2"/><line x1="125" y1="35" x2="125" y2="112" stroke="#78350F" stroke-width="4"/><line x1="175" y1="35" x2="175" y2="112" stroke="#78350F" stroke-width="4"/><text x="125" y="126" text-anchor="middle" font-size="12" font-weight="bold">十位(6)</text><text x="175" y="126" text-anchor="middle" font-size="12" font-weight="bold">個位(5)</text><text x="150" y="158" text-anchor="middle" font-size="16" font-weight="bold">65 = 60 + 5</text></svg>',
      u4_s3: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#EFF6FF"/><text x="150" y="64" text-anchor="middle" font-size="22" font-weight="bold" fill="#1D4ED8">先比十位，再比個位！</text><text x="150" y="102" text-anchor="middle" font-size="17" font-weight="bold" fill="#7C3AED">單數個位：1, 3, 5, 7, 9</text><text x="150" y="134" text-anchor="middle" font-size="17" font-weight="bold" fill="#059669">雙數個位：2, 4, 6, 8, 0</text></svg>',
      u5_s1: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FFF0F5"/><text x="150" y="74" text-anchor="middle" font-size="26">🎀 🎀 🎀 🎀 🎀</text><text x="150" y="120" text-anchor="middle" font-size="18" font-weight="bold" fill="#BE185D">2 → 4 → 6 → 8 → 10 ...</text></svg>',
      u5_s2: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#ECFDF5"/><text x="150" y="68" text-anchor="middle" font-size="20" font-weight="bold" fill="#047857">⭕ 每 5 個：5, 10, 15, 20...</text><text x="150" y="114" text-anchor="middle" font-size="20" font-weight="bold" fill="#B45309">🔔 每 10 個：10, 20, 30... 100</text></svg>',
      u5_s3: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FFFBEB"/><text x="150" y="75" text-anchor="middle" font-size="26">🍗🍗🍗🍗🍗 × 4 堆</text><text x="150" y="122" text-anchor="middle" font-size="17" font-weight="bold" fill="#92400E">先分組估計，再點算實際數量！</text></svg>',
      u6_s1: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#EFF6FF"/><circle cx="150" cy="82" r="52" fill="#fff" stroke="#2563EB" stroke-width="4"/><line x1="150" y1="82" x2="150" y2="42" stroke="#EF4444" stroke-width="4"/><line x1="150" y1="82" x2="180" y2="95" stroke="#1D4ED8" stroke-width="6"/><text x="150" y="158" text-anchor="middle" font-size="15" font-weight="bold">短藍針係時針 · 長紅針係分針</text></svg>',
      u6_s2: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#F0F9FF"/><text x="150" y="74" text-anchor="middle" font-size="24" font-weight="bold" fill="#1E40AF">8 時正（分針指 12）</text><text x="150" y="118" text-anchor="middle" font-size="24" font-weight="bold" fill="#DB2777">10 時半（分針指 6）</text></svg>',
      u6_s3: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#EEF2FF"/><text x="150" y="74" text-anchor="middle" font-size="24" font-weight="bold" fill="#4338CA">1 時正 ➕ 3 小時 ➜ 4 時正</text><text x="150" y="118" text-anchor="middle" font-size="16" font-weight="bold" fill="#3D314A">分針走 1 圈 ＝ 時針走 1 格 ＝ 1 小時</text></svg>',
      u7_s1: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FFFBEB"/><text x="150" y="65" text-anchor="middle" font-size="26" font-weight="bold">  1 3</text><text x="150" y="96" text-anchor="middle" font-size="26" font-weight="bold">+   6</text><line x1="105" y1="104" x2="195" y2="104" stroke="#3D314A" stroke-width="3"/><text x="150" y="134" text-anchor="middle" font-size="26" font-weight="bold" fill="#059669">  1 9</text></svg>',
      u7_s2: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FEF3C7"/><text x="150" y="62" text-anchor="middle" font-size="26" font-weight="bold">  3 6</text><text x="150" y="94" text-anchor="middle" font-size="26" font-weight="bold">+ 1₁7</text><line x1="105" y1="104" x2="195" y2="104" stroke="#3D314A" stroke-width="3"/><text x="150" y="134" text-anchor="middle" font-size="26" font-weight="bold" fill="#D97706">  5 3</text><text x="150" y="162" text-anchor="middle" font-size="14" font-weight="bold">個位滿 10 進 1 到十位！</text></svg>',
      u7_s3: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#ECFDF5"/><text x="150" y="72" text-anchor="middle" font-size="22" font-weight="bold" fill="#047857">4 + 3 + 7 = 4 + (3+7) = 14</text><text x="150" y="116" text-anchor="middle" font-size="16" font-weight="bold" fill="#7C3AED">先湊成 10 再相加，更快更準！</text></svg>',
      u8_s1: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FCE7F3"/><text x="150" y="74" text-anchor="middle" font-size="30">☕ ☕ ☕  |  🥛 🥛 🥛</text><text x="150" y="122" text-anchor="middle" font-size="17" font-weight="bold" fill="#9D174D">依杯子的形狀來分：分成兩類！</text></svg>',
      u8_s2: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FFFBEB"/><text x="150" y="74" text-anchor="middle" font-size="28">🍬🍬  |  🍯🍯  |  🍭🍭</text><text x="150" y="122" text-anchor="middle" font-size="17" font-weight="bold" fill="#92400E">同一批糖果，自訂不同標準有不同分法！</text></svg>',
      u8_s3: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#F3E8FF"/><text x="150" y="78" text-anchor="middle" font-size="22" font-weight="bold" fill="#6B21A8">每次只用一個「分類標準」</text><text x="150" y="118" text-anchor="middle" font-size="16" font-weight="bold" fill="#3D314A">形狀 · 顏色 · 圖案</text></svg>',
      u9_s1: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#ECFDF5"/><line x1="50" y1="90" x2="250" y2="90" stroke="#1D4ED8" stroke-width="4"/><path d="M50,90 Q150,25 250,90" fill="none" stroke="#EC4899" stroke-width="3" stroke-dasharray="5 4"/><path d="M50,90 Q150,155 250,90" fill="none" stroke="#F59E0B" stroke-width="3" stroke-dasharray="5 4"/><circle cx="50" cy="90" r="6" fill="#EF4444"/><circle cx="250" cy="90" r="6" fill="#EF4444"/><text x="150" y="158" text-anchor="middle" font-size="14" font-weight="bold">直線只有 1 條 · 曲線有很多條</text></svg>',
      u9_s2: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#EFF6FF"/><polygon points="45,110 22,110 34,85" transform="translate(10,-15) scale(1.2)" fill="#FDE047" stroke="#A16207" stroke-width="2"/><rect x="85" y="65" width="44" height="36" fill="#86EFAC" stroke="#166534" stroke-width="2"/><polygon points="170,58 192,74 184,102 156,102 148,74" fill="#C4B5FD" stroke="#5B21B6" stroke-width="2"/><circle cx="242" cy="84" r="22" fill="#FB923C" stroke="#9A3412" stroke-width="2"/><text x="150" y="146" text-anchor="middle" font-size="14" font-weight="bold">三角形 · 四邊形 · 五邊形 · 圓形</text></svg>',
      u9_s3: '<svg viewBox="0 0 300 180"><rect width="300" height="180" rx="18" fill="#FFFBEB"/><g transform="translate(105,30) scale(0.9)"><polygon points="0,0 100,0 50,50" fill="#86EFAC" stroke="#3D314A"/><polygon points="0,0 50,50 0,100" fill="#4ADE80" stroke="#3D314A"/><polygon points="50,100 100,50 100,100" fill="#38BDF8" stroke="#3D314A"/><polygon points="100,0 100,50 75,25" fill="#FBBF24" stroke="#3D314A"/><polygon points="50,50 75,25 100,50 75,75" fill="#F472B6" stroke="#3D314A"/><polygon points="50,50 75,75 25,75" fill="#A78BFA" stroke="#3D314A"/><polygon points="0,100 25,75 75,75 50,100" fill="#FB923C" stroke="#3D314A"/></g><text x="150" y="152" text-anchor="middle" font-size="15" font-weight="bold">七巧板共有 7 塊圖形板！</text></svg>'
    };
    return map[sceneKey] || '';
  }

  function renderQuizVisual(vis) {
    if (!vis || vis.type === 'none') return null;
    var box = el('div', { className: 'quiz-visual' });

    if (vis.type === 'addGroups') {
      var l = '', r = '';
      for (var i = 0; i < vis.leftCount; i++) l += vis.leftIcon + ' ';
      for (var j = 0; j < vis.rightCount; j++) r += vis.rightIcon + ' ';
      box.innerHTML = '<div style="font-size:26px">' + l + ' <strong>➕</strong> ' + r + '</div>';
    } else if (vis.type === 'equationPair') {
      box.innerHTML = '<div style="font-size:26px;font-weight:900">' + vis.left + ' ＝ ' + vis.right + '</div>';
    } else if (vis.type === 'missingAddend') {
      var c = '';
      for (var k = 0; k < vis.start; k++) c += vis.icon;
      box.innerHTML = '<div style="font-size:24px">' + c + ' + ❓ ＝ 共有 ' + vis.total + ' 塊</div>';
    } else if (vis.type === 'takeAway') {
      var s = '';
      for (var t = 0; t < vis.total; t++) {
        s += t >= vis.total - vis.cross ? '<span style="opacity:0.35;text-decoration:line-through">' + vis.icon + '</span> ' : vis.icon + ' ';
      }
      box.innerHTML = '<div style="font-size:24px">' + s + '</div>';
    } else if (vis.type === 'compareRows') {
      var top = '', bot = '';
      for (var a = 0; a < vis.topCount; a++) top += vis.topIcon;
      for (var b = 0; b < vis.bottomCount; b++) bot += vis.bottomIcon;
      box.innerHTML = '<div style="font-size:22px;line-height:1.5">' + top + '<br>' + (bot || '（空碟 0 件）') + '</div>';
    } else if (vis.type === 'partWholeSub') {
      var p = '', w = '';
      for (var m = 0; m < vis.partCount; m++) p += vis.partIcon;
      for (var n = 0; n < vis.whole - vis.partCount; n++) w += vis.restIcon;
      box.innerHTML = '<div style="font-size:24px">共有 ' + vis.whole + ' 杯：' + p + ' ' + w + '</div>';
    } else if (vis.type === 'factFamily') {
      box.innerHTML = '<div style="font-size:24px;font-weight:900">' + vis.a + ' ──(+ ' + vis.b + ')──▶ ' + vis.c + ' ──(− ' + vis.b + ')──▶ ？</div>';
    } else if (vis.type === 'singleSolid') {
      box.appendChild(Manipulatives.makeSolidSVG(vis.shape, 96));
    } else if (vis.type === 'solidChoice') {
      box.innerHTML = '<div style="font-size:32px">🥛  🏀  🥫  🍦</div>';
    } else if (vis.type === 'trainCount') {
      box.innerHTML = '<div style="font-size:20px;font-weight:800">🚂 積木火車：角柱(綠車廂+紫五角+藍車身) · 圓柱(粉紅煙囪+綠管) · 圓錐 · 2球</div>';
    } else if (vis.type === 'abacus') {
      var b1 = '', b2 = '';
      for (var bt = 0; bt < vis.tens; bt++) b1 += '🔵';
      for (var bo = 0; bo < vis.ones; bo++) b2 += '🟠';
      box.innerHTML = '<div style="font-size:18px;font-weight:800">十位：' + b1 + ' (' + vis.tens + ') ｜ 個位：' + b2 + ' (' + vis.ones + ')</div>';
    } else if (vis.type === 'sequence') {
      box.innerHTML = '<div style="font-size:24px;font-weight:900">' + vis.items.join(' → ') + '</div>';
    } else if (vis.type === 'compareTwo') {
      box.innerHTML = '<div style="font-size:26px;font-weight:900">' + vis.a + '  🆚  ' + vis.b + '</div>';
    } else if (vis.type === 'cards') {
      box.innerHTML = '<div style="font-size:28px;font-weight:900">[' + vis.cards.join(']  [') + ']</div>';
    } else if (vis.type === 'skipCount') {
      var lbls = vis.labels || [];
      var out = [];
      for (var sc = 1; sc <= vis.count; sc++) out.push((lbls[sc - 1] || (sc * vis.step)) + ' ' + vis.icon);
      box.innerHTML = '<div style="font-size:18px;font-weight:800">' + out.join('  →  ') + '</div>';
    } else if (vis.type === 'wingEstimate') {
      box.innerHTML = '<div style="font-size:20px;font-weight:800">(🍗🍗🍗🍗🍗) (🍗🍗🍗🍗🍗) (🍗🍗🍗🍗🍗) (🍗🍗🍗🍗🍗) + 🍗</div>';
    } else if (vis.type === 'clock') {
      box.appendChild(Manipulatives.makeClockSVG(vis.hour, vis.minute, vis.delta || 0));
    } else if (vis.type === 'clockRange') {
      var row = el('div', { style: 'display:flex;justify-content:center;align-items:center;gap:12px;flex-wrap:wrap' });
      row.appendChild(Manipulatives.makeClockSVG(vis.startHour, 0, 0));
      row.appendChild(el('span', { style: 'font-size:22px;font-weight:900', text: '➜ 過了幾小時？ ➜' }));
      row.appendChild(Manipulatives.makeClockSVG(vis.startHour, 0, vis.endHour - vis.startHour));
      box.appendChild(row);
    } else if (vis.type === 'verticalAdd') {
      var lines = vis.nums.map(function (n, idx) {
        return (idx === vis.nums.length - 1 ? '+ ' : '  ') + String(n).padStart(2, ' ');
      }).join('\n');
      box.innerHTML = '<pre style="font-size:26px;font-weight:900;margin:0;line-height:1.25">' + lines + '\n────\n  ?</pre>';
    } else if (vis.type === 'threeAdd') {
      box.innerHTML = '<div style="font-size:24px;font-weight:900">🧁 ' + vis.nums[0] + '  +  🧁 ' + vis.nums[1] + '  +  🧁 ' + vis.nums[2] + '</div>';
    } else if (vis.type === 'cupShowcase') {
      box.innerHTML = '<div style="font-size:24px">☕(綠⭐) 🥛(綠🌙) ☕(藍⭐) 🥛(綠☀️) ☕(藍☀️) 🥛(藍🌙) ☕(綠🌙) 🥛(藍⭐)</div>';
    } else if (vis.type === 'candyShowcase') {
      box.innerHTML = '<div style="font-size:28px">🍬 🍬 🍬  |  🍯 🍯  |  🍭 🍭</div>';
    } else if (vis.type === 'kidsClassify') {
      box.innerHTML = '<div style="font-size:24px">👧🏻👓  👦🏻👓  👦🏽  👧🏽  👧🏻👓  👦🏼👓</div>';
    } else if (vis.type === 'twoPoints') {
      box.innerHTML = '<div style="font-size:20px;font-weight:800">● A ─────────────── ● B</div>';
    } else if (vis.type === 'polygon') {
      var pts = [];
      for (var pIdx = 0; pIdx < vis.sides; pIdx++) {
        var ang = (pIdx * 2 * Math.PI / vis.sides) - Math.PI / 2;
        pts.push((60 + 42 * Math.cos(ang)).toFixed(1) + ',' + (60 + 42 * Math.sin(ang)).toFixed(1));
      }
      box.innerHTML = '<svg width="120" height="120" viewBox="0 0 120 120"><polygon points="' + pts.join(' ') + '" fill="' + vis.color + '" fill-opacity="0.45" stroke="' + vis.color + '" stroke-width="3"/></svg>';
    } else if (vis.type === 'stampQuiz') {
      box.innerHTML = '<svg width="150" height="90" viewBox="0 0 150 90"><polygon points="40,15 130,15 105,75 15,75" fill="#FEF08A" stroke="#CA8A04" stroke-width="3"/><text x="72" y="50" text-anchor="middle" font-size="14" font-weight="bold">🍄 郵票</text></svg>';
    } else if (vis.type === 'foldSquare') {
      box.innerHTML = '<div style="font-size:20px;font-weight:800">🟦 正方形 ➔ 對摺 ➔ 打開（中間有摺痕）</div>';
    } else if (vis.type === 'tangramMini') {
      box.innerHTML = '<div style="font-size:20px;font-weight:800">🧩 七巧板：1, 2, 3, 4, 5, 6, 7</div>';
    }

    return box;
  }

  /* =========================================================
   * Views
   * ========================================================= */
  function renderHome(root) {
    var stats = getTotalStats();

    var hero = el('section', { className: 'hero-card' }, [
      el('img', { className: 'hero-art', src: 'assets/hero-bakery.jpg', alt: '甜甜小廚師同鸚鵡多多在魔法甜品屋' }),
      el('div', { className: 'hero-copy' }, [
        el('h1', { text: '歡迎嚟到甜甜嘅數學魔法甜品屋！' }),
        el('div', { className: 'mascot-bubble' }, [
          el('img', { src: 'assets/parrot-mascot.jpg', alt: '小綠鸚鵡多多' }),
          el('div', {}, [
            el('strong', { text: '小幫手多多話你知：' }),
            el('span', { text: '「甜甜小廚師，今日想玩邊個數學關卡呀？邊聽故事邊玩，儲齊 9 張甜品貼紙就係超級大廚！」' })
          ])
        ]),
        el('div', { className: 'stats-strip' }, [
          el('div', { className: 'stat-chip', text: '⭐ 已收集星星：' + stats.totalStars + ' / ' + stats.maxStars }),
          el('div', { className: 'stat-chip', text: '🏆 甜品貼紙：' + stats.unlockedCount + ' / ' + CURRICULUM.length })
        ]),
        el('div', { className: 'manip-actions', style: 'justify-content:flex-start;margin-bottom:0' }, [
          el('button', {
            type: 'button',
            className: 'btn-fun btn-pink',
            text: '🔊 聽多多歡迎你',
            onclick: function () {
              playSound('pop');
              speak('哈囉甜甜小廚師！歡迎嚟到數學魔法甜品屋，我係小鸚鵡多多，一齊開開心心學數學啦！');
            }
          }),
          el('button', {
            type: 'button',
            className: 'btn-fun btn-mint',
            text: '🚀 立即開始第 1 關',
            onclick: function () { openUnit('u1', 'story'); }
          })
        ])
      ])
    ]);
    root.appendChild(hero);

    function renderBookGroup(bookCode, headingText, badgeClass) {
      var section = el('section', { className: 'book-section' });
      section.appendChild(el('div', { className: 'book-heading' }, [
        el('h2', {}, [
          el('span', { className: 'book-badge ' + badgeClass, text: bookCode }),
          el('span', { text: headingText })
        ])
      ]));
      var grid = el('div', { className: 'units-grid' });
      CURRICULUM.filter(function (u) { return u.book === bookCode; }).forEach(function (u) {
        var stars = appState.progress.stars[u.id] || 0;
        var hasSticker = !!appState.progress.stickers[u.id];
        var card = el('button', {
          type: 'button',
          className: 'unit-card',
          style: 'border-color:' + u.accentSoft,
          onclick: function () { openUnit(u.id, 'story'); }
        });

        card.appendChild(el('div', {}, [
          el('div', { className: 'unit-top' }, [
            el('span', {
              className: 'unit-tag',
              style: 'background:' + u.accentSoft + ';color:' + u.accent,
              text: '單元 ' + u.unitNum
            }),
            el('span', {
              className: 'unit-sticker-badge' + (hasSticker ? ' unlocked' : ''),
              title: u.sticker.name,
              text: u.sticker.icon
            })
          ]),
          el('h3', { text: u.title }),
          el('p', { className: 'unit-story-sub', text: u.storyTitle }),
          el('div', { className: 'unit-chapters', text: u.chapters })
        ]));

        card.appendChild(el('div', { className: 'unit-bottom' }, [
          el('span', { className: 'stars-display', text: renderStars(stars) }),
          el('span', { className: 'btn-fun btn-soft', style: 'min-height:38px;padding:6px 12px;font-size:13px', text: '進入關卡 ➜' })
        ]));
        grid.appendChild(card);
      });
      section.appendChild(grid);
      root.appendChild(section);
    }

    renderBookGroup('1A', '上學期：甜品屋開張大冒險（單元 1–4）', 'b1a');
    renderBookGroup('1B', '下學期：魔法王國升級挑戰（單元 5–9）', 'b1b');
  }

  function renderUnitRoom(root) {
    var unit = CURRICULUM.find(function (u) { return u.id === appState.unitId; }) || CURRICULUM[0];

    var headerBar = el('div', { className: 'unit-header-bar' }, [
      el('div', { className: 'unit-header-title' }, [
        el('span', {
          className: 'unit-tag',
          style: 'background:' + unit.accentSoft + ';color:' + unit.accent,
          text: unit.book + ' · 單元 ' + unit.unitNum
        }),
        el('h2', { text: unit.sticker.icon + ' ' + unit.title + ' — ' + unit.storyTitle }),
        el('p', { text: unit.chapters })
      ]),
      el('button', {
        type: 'button',
        className: 'btn-fun btn-soft',
        text: '⬅ 返回冒險地圖',
        onclick: function () {
          appState.view = 'home';
          playSound('tap');
          render();
        }
      })
    ]);
    root.appendChild(headerBar);

    var tabs = el('div', { className: 'unit-tabs' }, [
      { id: 'story', label: '📖 繪本故事' },
      { id: 'manip', label: '🎮 互動教具' },
      { id: 'quiz', label: '⭐ 趣味闖關 (6 題)' },
      { id: 'lang', label: '💬 數學語言 & 親子玩' }
    ].map(function (t) {
      return el('button', {
        type: 'button',
        className: 'unit-tab' + (appState.unitTab === t.id ? ' active' : ''),
        text: t.label,
        onclick: function () {
          appState.unitTab = t.id;
          playSound('tap');
          render();
        }
      });
    }));
    root.appendChild(tabs);

    var card = el('section', { className: 'study-card' });

    if (appState.unitTab === 'story') {
      var slides = unit.storySlides;
      var sIdx = Math.max(0, Math.min(appState.storyIdx, slides.length - 1));
      var slide = slides[sIdx];

      var stage = el('div', { className: 'story-stage' }, [
        el('div', { className: 'story-art-box', html: renderStoryScene(slide.sceneKey) }),
        el('div', {}, [
          el('span', { className: 'story-badge', text: slide.badge + '（' + (sIdx + 1) + ' / ' + slides.length + '）' }),
          el('p', { className: 'story-text', text: slide.text }),
          el('div', { className: 'manip-actions', style: 'justify-content:flex-start' }, [
            el('button', {
              type: 'button',
              className: 'btn-fun btn-pink',
              text: '🔊 聽多多講這一頁',
              onclick: function () {
                playSound('pop');
                speak(slide.speech);
              }
            })
          ])
        ])
      ]);
      card.appendChild(stage);

      var nav = el('div', { className: 'story-nav' }, [
        el('button', {
          type: 'button',
          className: 'btn-fun btn-soft',
          text: '⬅ 上一頁',
          disabled: sIdx === 0,
          onclick: function () {
            if (sIdx > 0) {
              appState.storyIdx--;
              playSound('tap');
              render();
            }
          }
        }),
        sIdx < slides.length - 1
          ? el('button', {
            type: 'button',
            className: 'btn-fun btn-purple',
            text: '下一頁 ➜',
            onclick: function () {
              appState.storyIdx++;
              playSound('pop');
              render();
            }
          })
          : el('button', {
            type: 'button',
            className: 'btn-fun btn-mint',
            text: '🎮 睇完故事！去玩互動教具 ➜',
            onclick: function () {
              appState.unitTab = 'manip';
              playSound('success');
              render();
            }
          })
      ]);
      card.appendChild(nav);
    } else if (appState.unitTab === 'manip') {
      var manipContainer = el('div', { className: 'manip-container' });
      card.appendChild(manipContainer);
      Manipulatives.render(unit.id, manipContainer, helpers);
      card.appendChild(el('div', { className: 'manip-actions', style: 'margin-top:20px' }, [
        el('button', {
          type: 'button',
          className: 'btn-fun btn-gold',
          text: '⭐ 玩完教具！去趣味闖關攞貼紙 ➜',
          onclick: function () {
            appState.unitTab = 'quiz';
            appState.quizIdx = 0;
            appState.quizShowHint = false;
            playSound('success');
            render();
          }
        })
      ]));
    } else if (appState.unitTab === 'quiz') {
      var quizzes = unit.quizzes;
      var qIdx = Math.max(0, Math.min(appState.quizIdx, quizzes.length - 1));
      var q = quizzes[qIdx];
      var lvlMap = {
        basic: { cls: 'level-basic', txt: '🟢 基礎題' },
        intermediate: { cls: 'level-intermediate', txt: '🔵 進階題' },
        challenge: { cls: 'level-challenge', txt: '🔴 挑戰題' }
      };
      var lvl = lvlMap[q.level] || lvlMap.basic;

      var allAnsweredCount = quizzes.filter(function (item) {
        return appState.quizAnswered[item.id] && appState.quizAnswered[item.id].correct;
      }).length;

      card.appendChild(el('div', { className: 'quiz-topbar' }, [
        el('span', { className: 'level-pill ' + lvl.cls, text: lvl.txt }),
        el('strong', { text: '第 ' + (qIdx + 1) + ' 題 / 共 ' + quizzes.length + ' 題（已答對 ' + allAnsweredCount + ' 題）' })
      ]));

      card.appendChild(el('p', { className: 'quiz-prompt', text: q.prompt }));

      var qVis = renderQuizVisual(q.visual);
      if (qVis) card.appendChild(qVis);

      var ansState = appState.quizAnswered[q.id];
      var optGrid = el('div', { className: 'quiz-options' });
      q.options.forEach(function (optText, oi) {
        var cls = 'quiz-opt';
        if (ansState && ansState.selected === oi) {
          cls += ansState.correct ? ' correct' : ' gentle';
        }
        optGrid.appendChild(el('button', {
          type: 'button',
          className: cls,
          text: optText,
          onclick: function () {
            var isOk = oi === q.answer;
            appState.quizAnswered[q.id] = { selected: oi, correct: isOk };
            if (isOk) {
              playSound('success');
              speak('答啱喇！好叻呀甜甜！');
              // Update progress
              var correctNow = quizzes.filter(function (it) {
                return appState.quizAnswered[it.id] && appState.quizAnswered[it.id].correct;
              }).length;
              var earnedStars = correctNow >= 5 ? 3 : correctNow >= 3 ? 2 : correctNow >= 1 ? 1 : 0;
              var prevStars = appState.progress.stars[unit.id] || 0;
              if (earnedStars > prevStars) appState.progress.stars[unit.id] = earnedStars;
              var prevBest = appState.progress.quizBest[unit.id] ? appState.progress.quizBest[unit.id].correct : 0;
              if (correctNow > prevBest) {
                appState.progress.quizBest[unit.id] = { correct: correctNow, total: quizzes.length };
              }
              if (correctNow === quizzes.length) {
                appState.progress.stickers[unit.id] = true;
                playSound('celebrate');
                launchConfetti();
              }
              saveProgress();
            } else {
              playSound('gentle');
              appState.quizShowHint = true;
            }
            render();
          }
        }));
      });
      card.appendChild(optGrid);

      card.appendChild(el('div', { className: 'manip-actions', style: 'justify-content:flex-start' }, [
        el('button', {
          type: 'button',
          className: 'btn-fun btn-soft',
          text: '🔊 讀出題目',
          onclick: function () { speak(q.prompt); }
        }),
        el('button', {
          type: 'button',
          className: 'btn-fun btn-soft',
          text: '💡 搵多多畀貼士',
          onclick: function () {
            appState.quizShowHint = !appState.quizShowHint;
            playSound('tap');
            render();
          }
        })
      ]));

      if (ansState && ansState.correct) {
        card.appendChild(el('div', {
          className: 'feedback-box ok',
          text: '🌟 太棒了！' + q.explain
        }));
        if (allAnsweredCount === quizzes.length) {
          card.appendChild(el('div', {
            className: 'celebrate-banner',
            style: 'margin-top:12px;text-align:center',
            text: '🎉 恭喜甜甜全關滿分！成功解鎖【' + unit.sticker.icon + ' ' + unit.sticker.name + '】！'
          }));
        }
      } else if ((ansState && !ansState.correct) || appState.quizShowHint) {
        card.appendChild(el('div', {
          className: 'feedback-box hint',
          text: '🦜 多多溫柔提示：' + q.hint
        }));
      }

      card.appendChild(el('div', { className: 'story-nav' }, [
        el('button', {
          type: 'button',
          className: 'btn-fun btn-soft',
          text: '⬅ 上一題',
          disabled: qIdx === 0,
          onclick: function () {
            if (qIdx > 0) {
              appState.quizIdx--;
              appState.quizShowHint = false;
              playSound('tap');
              render();
            }
          }
        }),
        qIdx < quizzes.length - 1
          ? el('button', {
            type: 'button',
            className: 'btn-fun btn-purple',
            text: '下一題 ➜',
            onclick: function () {
              appState.quizIdx++;
              appState.quizShowHint = false;
              playSound('tap');
              render();
            }
          })
          : el('button', {
            type: 'button',
            className: 'btn-fun btn-pink',
            text: '🏆 去甜品貼紙簿睇獎勵！',
            onclick: function () {
              appState.view = 'stickers';
              playSound('celebrate');
              render();
            }
          })
      ]));
    } else {
      var grid = el('div', { className: 'lang-grid' });

      var langPanel = el('div', { className: 'info-panel' }, [
        el('h3', { text: '💬 課本「數學語言」（' + unit.mathLanguage.pageRef + '）' }),
        el('p', { text: '點一點詞彙卡聽多多讀一次，陪甜甜講出完整數學句子：' }),
        el('div', { className: 'vocab-chips' }, unit.mathLanguage.vocab.map(function (v) {
          return el('button', {
            type: 'button',
            className: 'vocab-chip',
            text: '🔊 ' + v,
            onclick: function () { playSound('pop'); speak(v); }
          });
        })),
        el('h4', { style: 'margin:14px 0 6px', text: '必學句式：' }),
        el('ul', { className: 'pattern-list' }, unit.mathLanguage.patterns.map(function (p) {
          return el('li', { text: p });
        }))
      ]);

      var parentPanel = el('div', { className: 'info-panel' }, [
        el('h3', { text: '🔎 探索與研究：' + unit.exploration.title }),
        el('p', { text: unit.exploration.body }),
        el('h4', { style: 'margin:14px 0 6px;color:#BE185D', text: '⚠️ 6 歲常見易錯點：' }),
        el('p', { text: unit.parentGuide.commonMistake }),
        el('h4', { style: 'margin:14px 0 6px;color:#0F766E', text: '🎲 5 分鐘屋企實物親子遊戲：' }),
        el('ul', { className: 'pattern-list' }, unit.parentGuide.games.map(function (g) {
          return el('li', { text: g });
        }))
      ]);

      grid.appendChild(langPanel);
      grid.appendChild(parentPanel);
      card.appendChild(grid);
    }

    root.appendChild(card);
  }

  function renderStickers(root) {
    var stats = getTotalStats();
    var hero = el('section', { className: 'album-hero' }, [
      el('img', { src: 'assets/badge-trophy.jpg', alt: '甜品小廚師榮譽獎章' }),
      el('div', {}, [
        el('h1', { style: 'margin:0 0 6px;font-size:26px', text: '🏆 甜甜小廚師的魔法甜品貼紙簿' }),
        el('p', { style: 'margin:0 0 8px;font-size:16px', text: '每完成一個單元的 6 條趣味闖關題（全對），就能解鎖該關卡專屬甜品徽章！' }),
        el('strong', { text: '已解鎖貼紙：' + stats.unlockedCount + ' / ' + CURRICULUM.length + ' ｜ 總星星數：' + stats.totalStars + ' ⭐' })
      ])
    ]);
    root.appendChild(hero);

    var grid = el('div', { className: 'sticker-grid' });
    CURRICULUM.forEach(function (u) {
      var unlocked = !!appState.progress.stickers[u.id];
      var stars = appState.progress.stars[u.id] || 0;
      var slot = el('div', { className: 'sticker-slot' + (unlocked ? ' unlocked' : '') }, [
        el('div', { className: 'sticker-emoji', text: u.sticker.icon }),
        el('h3', { style: 'margin:6px 0 4px', text: u.sticker.name }),
        el('p', { style: 'margin:0 0 8px;font-size:13px;color:#70627D', text: u.book + ' · 單元 ' + u.unitNum + ' ' + u.title }),
        el('div', { style: 'margin-bottom:10px', text: renderStars(stars) }),
        el('button', {
          type: 'button',
          className: 'btn-fun ' + (unlocked ? 'btn-soft' : 'btn-pink'),
          text: unlocked ? '再玩一次' : '去闖關解鎖！',
          onclick: function () { openUnit(u.id, 'quiz'); }
        })
      ]);
      grid.appendChild(slot);
    });
    root.appendChild(grid);
  }

  function renderParents(root) {
    var wrap = el('section', { className: 'study-card' }, [
      el('h2', { style: 'margin-top:0', text: '👨‍👩‍👧 家長專區｜小一 P1 數學學習進度與伴讀貼士' }),
      el('p', { text: '本課程對應香港小一《現代小學數學》1A & 1B 核心單元，建議每次陪甜甜玩 15–20 分鐘（1 個故事 + 1 次教具操作 + 幾條闖關題），答錯時多用實物引導，保持輕鬆愉快！' }),
      el('div', { className: 'manip-actions', style: 'justify-content:flex-start' }, [
        el('a', {
          className: 'btn-fun btn-mint',
          href: 'printables.html',
          target: '_blank',
          rel: 'noopener',
          style: 'text-decoration:none',
          text: '🖨️ 開啟 A4 繪本學習單與 DIY 紙鐘／七巧板'
        })
      ])
    ]);

    var table = el('table', { className: 'progress-table' });
    table.innerHTML = '<thead><tr><th>書本</th><th>單元與課題</th><th>星星數</th><th>最佳闖關</th><th>貼紙</th><th>操作</th></tr></thead>';
    var tbody = el('tbody');
    CURRICULUM.forEach(function (u) {
      var stars = appState.progress.stars[u.id] || 0;
      var best = appState.progress.quizBest[u.id];
      var bestTxt = best ? best.correct + ' / ' + best.total : '尚未挑戰';
      var stickerTxt = appState.progress.stickers[u.id] ? '✅ 已解鎖' : '⬜ 未解鎖';
      var tr = el('tr', {}, [
        el('td', { text: u.book }),
        el('td', { text: '單元 ' + u.unitNum + '：' + u.title }),
        el('td', { text: renderStars(stars) }),
        el('td', { text: bestTxt }),
        el('td', { text: stickerTxt })
      ]);
      var tdBtn = el('td');
      tdBtn.appendChild(el('button', {
        type: 'button',
        className: 'btn-fun btn-soft',
        style: 'min-height:36px;padding:4px 10px;font-size:13px',
        text: '親子指南',
        onclick: function () { openUnit(u.id, 'lang'); }
      }));
      tr.appendChild(tdBtn);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);

    var resetArea = el('div', { style: 'margin-top:20px;display:flex;align-items:center;gap:12px;flex-wrap:wrap' });
    if (!appState.resetConfirm) {
      resetArea.appendChild(el('button', {
        type: 'button',
        className: 'btn-fun btn-soft',
        text: '🗑️ 重置全部學習進度',
        onclick: function () { appState.resetConfirm = true; render(); }
      }));
    } else {
      resetArea.appendChild(el('span', { style: 'color:#DC2626;font-weight:800', text: '確定要清除所有星星和貼紙記錄嗎？' }));
      resetArea.appendChild(el('button', {
        type: 'button',
        className: 'btn-fun btn-pink',
        text: '確定清除',
        onclick: function () {
          appState.progress = Object.assign(defaultProgress(), {
            voiceOn: appState.progress.voiceOn,
            soundOn: appState.progress.soundOn
          });
          appState.quizAnswered = {};
          appState.resetConfirm = false;
          saveProgress();
          render();
        }
      }));
      resetArea.appendChild(el('button', {
        type: 'button',
        className: 'btn-fun btn-soft',
        text: '取消',
        onclick: function () { appState.resetConfirm = false; render(); }
      }));
    }
    wrap.appendChild(resetArea);
    root.appendChild(wrap);
  }

  function openUnit(unitId, tab) {
    appState.view = 'unit';
    appState.unitId = unitId;
    appState.unitTab = tab || 'story';
    appState.storyIdx = 0;
    appState.quizIdx = 0;
    appState.quizShowHint = false;
    playSound('pop');
    render();
    global.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function syncTopbar() {
    document.querySelectorAll('.nav-pill[data-nav]').forEach(function (btn) {
      var target = btn.getAttribute('data-nav');
      btn.classList.toggle('active', appState.view === target);
    });
    var lang = appState.progress.voiceLang === 'zh-CN' ? 'zh-CN' : 'zh-HK';
    document.querySelectorAll('.lang-opt[data-voice-lang]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-voice-lang') === lang);
    });
    var vBtn = document.getElementById('btn-voice-toggle');
    var sBtn = document.getElementById('btn-sound-toggle');
    if (vBtn) {
      vBtn.textContent = appState.progress.voiceOn ? '🗣️ 語音：開' : '🗣️ 語音：關';
      vBtn.classList.toggle('off', !appState.progress.voiceOn);
    }
    if (sBtn) {
      sBtn.textContent = appState.progress.soundOn ? '🔔 音效：開' : '🔔 音效：關';
      sBtn.classList.toggle('off', !appState.progress.soundOn);
    }
  }

  function render() {
    syncTopbar();
    var root = document.getElementById('app-root');
    if (!root) return;
    root.innerHTML = '';

    if (appState.view === 'home') renderHome(root);
    else if (appState.view === 'unit') renderUnitRoom(root);
    else if (appState.view === 'stickers') renderStickers(root);
    else if (appState.view === 'parents') renderParents(root);
  }

  function init() {
    document.getElementById('nav-home-brand').addEventListener('click', function () {
      appState.view = 'home';
      playSound('tap');
      render();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    });

    document.querySelectorAll('.nav-pill[data-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        appState.view = btn.getAttribute('data-nav');
        appState.resetConfirm = false;
        playSound('tap');
        render();
        global.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    document.querySelectorAll('.lang-opt[data-voice-lang]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextLang = btn.getAttribute('data-voice-lang') === 'zh-CN' ? 'zh-CN' : 'zh-HK';
        appState.progress.voiceLang = nextLang;
        saveProgress();
        syncTopbar();
        playSound('pop');
        if (appState.progress.voiceOn) {
          speak(nextLang === 'zh-CN' ? '你好甜甜，現在切換為普通話語音！' : '哈囉甜甜，而家切換為廣東話語音！');
        }
      });
    });

    if (global.speechSynthesis && typeof global.speechSynthesis.getVoices === 'function') {
      global.speechSynthesis.getVoices();
    }

    document.getElementById('btn-voice-toggle').addEventListener('click', function () {
      appState.progress.voiceOn = !appState.progress.voiceOn;
      saveProgress();
      syncTopbar();
    });

    document.getElementById('btn-sound-toggle').addEventListener('click', function () {
      appState.progress.soundOn = !appState.progress.soundOn;
      saveProgress();
      syncTopbar();
    });

    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
