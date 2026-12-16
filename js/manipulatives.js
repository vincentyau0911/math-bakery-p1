(function (global) {
  'use strict';

  global.MathBakery = global.MathBakery || {};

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

  function svgEl(tag, attrs) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        node.setAttribute(k, attrs[k]);
      });
    }
    return node;
  }

  /* =========================================================
   * Unit 1: 杯子蛋糕合拼機 + 交換位置魔法
   * ========================================================= */
  function renderU1(container, helpers) {
    var state = { left: 2, right: 3, swapped: false };

    function render() {
      container.innerHTML = '';
      var sum = state.left + state.right;

      var header = el('div', { className: 'manip-intro' }, [
        el('h3', { text: '🧁 杯子蛋糕合拼機（18 以內加法）' }),
        el('p', { text: '加減左、右兩碟蛋糕，再按「交換位置魔法」睇下結果係咪一樣！' })
      ]);

      var plates = el('div', { className: 'u1-plates' });

      function makePlate(side, title, count, icon, bgClass) {
        var box = el('div', { className: 'u1-plate ' + bgClass });
        box.appendChild(el('div', { className: 'plate-title', text: title }));
        var items = el('div', { className: 'plate-items' });
        if (count === 0) {
          items.appendChild(el('span', { className: 'empty-hint', text: '空碟 (0)' }));
        } else {
          for (var i = 0; i < count; i++) {
            items.appendChild(el('span', { className: 'item-pop', text: icon }));
          }
        }
        box.appendChild(items);
        var ctrl = el('div', { className: 'stepper-row' }, [
          el('button', {
            className: 'btn-circle',
            type: 'button',
            text: '−',
            onclick: function () {
              if (state[side] > 0) {
                state[side]--;
                helpers.playSound('tap');
                render();
              }
            }
          }),
          el('span', { className: 'stepper-val', text: String(count) }),
          el('button', {
            className: 'btn-circle',
            type: 'button',
            text: '+',
            onclick: function () {
              if (state[side] < 9) {
                state[side]++;
                helpers.playSound('pop');
                render();
              }
            }
          })
        ]);
        box.appendChild(ctrl);
        return box;
      }

      plates.appendChild(makePlate('left', '左碟士多啤梨蛋糕', state.left, '🧁', 'plate-pink'));
      plates.appendChild(el('div', { className: 'plus-big', text: '+' }));
      plates.appendChild(makePlate('right', '右碟朱古力曲奇', state.right, '🍪', 'plate-mint'));

      var eqBox = el('div', { className: 'formula-card' }, [
        el('div', {
          className: 'formula-main',
          html: '<span class="num-pill pink">' + state.left + '</span> + <span class="num-pill mint">' + state.right + '</span> = <span class="num-pill gold">' + sum + '</span>'
        }),
        el('div', {
          className: 'formula-lang',
          text: state.left + ' 和 ' + state.right + ' 是 ' + sum + '，共有 ' + sum + ' 件甜品！'
        }),
        el('div', { className: 'manip-actions' }, [
          el('button', {
            className: 'btn-fun btn-purple',
            type: 'button',
            text: '🔄 交換位置魔法 (' + state.right + ' + ' + state.left + ')',
            onclick: function () {
              var tmp = state.left;
              state.left = state.right;
              state.right = tmp;
              state.swapped = !state.swapped;
              helpers.playSound('success');
              helpers.speak(state.left + ' 加 ' + state.right + ' 等於 ' + (state.left + state.right) + '，交換位置結果都係一樣！');
              render();
            }
          }),
          el('button', {
            className: 'btn-fun btn-soft',
            type: 'button',
            text: '🔊 讀出算式',
            onclick: function () {
              helpers.speak(state.left + ' 加 ' + state.right + ' 等於 ' + sum + '。共有 ' + sum + ' 件甜品。');
            }
          })
        ])
      ]);

      container.appendChild(header);
      container.appendChild(plates);
      container.appendChild(eqBox);
    }

    render();
  }

  /* =========================================================
   * Unit 2: 點心減法魔法盤（取去 / 一對一相差比較 / 0 與加減關係）
   * ========================================================= */
  function renderU2(container, helpers) {
    var state = {
      mode: 'takeaway',
      total: 8,
      eaten: {},
      topCount: 10,
      bottomCount: 7,
      bridgeA: 7,
      bridgeB: 9,
      bridgeReversed: false,
      zeroCount: 3
    };

    function render() {
      container.innerHTML = '';
      var tabs = el('div', { className: 'submode-tabs' }, [
        el('button', {
          className: 'submode-btn' + (state.mode === 'takeaway' ? ' active' : ''),
          type: 'button',
          text: '🍪 1. 點擊取去',
          onclick: function () { state.mode = 'takeaway'; helpers.playSound('tap'); render(); }
        }),
        el('button', {
          className: 'submode-btn' + (state.mode === 'compare' ? ' active' : ''),
          type: 'button',
          text: '🍴 2. 一對一比相差',
          onclick: function () { state.mode = 'compare'; helpers.playSound('tap'); render(); }
        }),
        el('button', {
          className: 'submode-btn' + (state.mode === 'bridge' ? ' active' : ''),
          type: 'button',
          text: '🌈 3. 0 與加減雙向橋',
          onclick: function () { state.mode = 'bridge'; helpers.playSound('tap'); render(); }
        })
      ]);
      container.appendChild(tabs);

      if (state.mode === 'takeaway') {
        var eatenCount = Object.keys(state.eaten).filter(function (k) { return state.eaten[k]; }).length;
        var remain = state.total - eatenCount;

        var box = el('div', { className: 'manip-panel' });
        box.appendChild(el('p', { className: 'manip-tip', text: '點一點餅乾把它「取去」（吃掉），數一數還有多少塊！' }));

        var row = el('div', { className: 'cookie-grid' });
        for (var i = 0; i < state.total; i++) {
          (function (idx) {
            var isOut = !!state.eaten[idx];
            row.appendChild(el('button', {
              type: 'button',
              className: 'cookie-btn' + (isOut ? ' crossed' : ''),
              html: isOut ? '🍪<span class="cross-mark">✕</span>' : '🍪',
              onclick: function () {
                state.eaten[idx] = !state.eaten[idx];
                helpers.playSound('pop');
                render();
              }
            }));
          })(i);
        }
        box.appendChild(row);

        var controls = el('div', { className: 'manip-actions' }, [
          el('button', {
            className: 'btn-fun btn-soft',
            type: 'button',
            text: '🔄 重設全部餅乾',
            onclick: function () { state.eaten = {}; helpers.playSound('tap'); render(); }
          }),
          el('button', {
            className: 'btn-fun btn-mint',
            type: 'button',
            text: '🎲 換一盤數量',
            onclick: function () {
              state.total = state.total === 8 ? 10 : state.total === 10 ? 12 : 8;
              state.eaten = {};
              helpers.playSound('tap');
              render();
            }
          }),
          el('button', {
            className: 'btn-fun btn-purple',
            type: 'button',
            text: '🔊 讀出減法句子',
            onclick: function () {
              helpers.speak(state.total + ' 取去 ' + eatenCount + ' 是 ' + remain + '。' + state.total + ' 減 ' + eatenCount + ' 等於 ' + remain + '。');
            }
          })
        ]);

        var f = el('div', { className: 'formula-card' }, [
          el('div', {
            className: 'formula-main',
            html: '<span class="num-pill gold">' + state.total + '</span> − <span class="num-pill pink">' + eatenCount + '</span> = <span class="num-pill mint">' + remain + '</span>'
          }),
          el('div', {
            className: 'formula-lang',
            text: state.total + ' 取去 ' + eatenCount + ' 是 ' + remain + '；還有 ' + remain + ' 塊餅乾。'
          })
        ]);
        box.appendChild(f);
        box.appendChild(controls);
        container.appendChild(box);
      } else if (state.mode === 'compare') {
        var topN = state.topCount;
        var botN = state.bottomCount;
        var diff = Math.abs(topN - botN);
        var maxN = Math.max(topN, botN);

        var box2 = el('div', { className: 'manip-panel' });
        box2.appendChild(el('p', { className: 'manip-tip', text: '用「一對一」豎線連起來比較，無拖手的就是兩排「相差」的數量！' }));

        var grid = el('div', { className: 'compare-board' });
        for (var c = 0; c < maxN; c++) {
          var col = el('div', { className: 'compare-col' });
          col.appendChild(el('div', { className: 'cmp-cell', text: c < topN ? '🍴' : '' }));
          col.appendChild(el('div', {
            className: 'cmp-line' + (c < Math.min(topN, botN) ? ' linked' : ' extra'),
            text: c < Math.min(topN, botN) ? '｜' : '•'
          }));
          col.appendChild(el('div', { className: 'cmp-cell', text: c < botN ? '🥄' : '' }));
          grid.appendChild(col);
        }
        box2.appendChild(grid);

        var sliders = el('div', { className: 'compare-steppers' }, [
          el('div', { className: 'mini-stepper' }, [
            el('span', { text: '🍴 藍色叉：' }),
            el('button', { className: 'btn-circle', type: 'button', text: '−', onclick: function () { if (state.topCount > 1) { state.topCount--; helpers.playSound('tap'); render(); } } }),
            el('strong', { text: String(topN) }),
            el('button', { className: 'btn-circle', type: 'button', text: '+', onclick: function () { if (state.topCount < 12) { state.topCount++; helpers.playSound('pop'); render(); } } })
          ]),
          el('div', { className: 'mini-stepper' }, [
            el('span', { text: '🥄 粉紅匙羹：' }),
            el('button', { className: 'btn-circle', type: 'button', text: '−', onclick: function () { if (state.bottomCount > 0) { state.bottomCount--; helpers.playSound('tap'); render(); } } }),
            el('strong', { text: String(botN) }),
            el('button', { className: 'btn-circle', type: 'button', text: '+', onclick: function () { if (state.bottomCount < 12) { state.bottomCount++; helpers.playSound('pop'); render(); } } })
          ])
        ]);
        box2.appendChild(sliders);

        var big = Math.max(topN, botN);
        var small = Math.min(topN, botN);
        var msg = topN === botN
          ? '藍色叉和粉紅匙羹一樣多，相差 0 件！'
          : (topN > botN
            ? '藍色叉和粉紅匙羹相差 ' + diff + ' 件｜藍色叉比粉紅匙羹多 ' + diff + ' 件｜粉紅匙羹比藍色叉少 ' + diff + ' 件'
            : '粉紅匙羹和藍色叉相差 ' + diff + ' 件｜粉紅匙羹比藍色叉多 ' + diff + ' 件｜藍色叉比粉紅匙羹少 ' + diff + ' 件');

        box2.appendChild(el('div', { className: 'formula-card' }, [
          el('div', { className: 'formula-main', text: big + ' − ' + small + ' = ' + diff }),
          el('div', { className: 'formula-lang', text: msg })
        ]));
        container.appendChild(box2);
      } else {
        var a = state.bridgeA;
        var b = state.bridgeB;
        var sum = a + b;
        var box3 = el('div', { className: 'manip-panel' });
        box3.appendChild(el('h4', { text: '🔁 加和減的雙向魔法橋（課本 1A p.35）' }));

        var bridge = el('div', { className: 'bridge-box' }, [
          el('div', { className: 'bridge-node', text: String(a) }),
          el('div', { className: 'bridge-arrows' }, [
            el('button', {
              className: 'arrow-pill add' + (!state.bridgeReversed ? ' glow' : ''),
              type: 'button',
              text: '+ ' + b + '  ➜  (' + a + ' + ' + b + ' = ' + sum + ')',
              onclick: function () {
                state.bridgeReversed = false;
                helpers.playSound('pop');
                helpers.speak(a + ' 加 ' + b + ' 等於 ' + sum);
                render();
              }
            }),
            el('button', {
              className: 'arrow-pill sub' + (state.bridgeReversed ? ' glow' : ''),
              type: 'button',
              text: '⬅  − ' + b + '  (' + sum + ' − ' + b + ' = ' + a + ')',
              onclick: function () {
                state.bridgeReversed = true;
                helpers.playSound('success');
                helpers.speak(sum + ' 減 ' + b + ' 等於 ' + a);
                render();
              }
            })
          ]),
          el('div', { className: 'bridge-node gold', text: String(sum) })
        ]);
        box3.appendChild(bridge);

        box3.appendChild(el('div', { className: 'manip-actions' }, [
          el('button', {
            className: 'btn-fun btn-soft',
            type: 'button',
            text: '🎲 換一組好朋友數',
            onclick: function () {
              var pairs = [[7, 9], [5, 8], [6, 7], [4, 9], [8, 6]];
              var next = pairs[(pairs.findIndex(function (p) { return p[0] === a && p[1] === b; }) + 1) % pairs.length];
              state.bridgeA = next[0];
              state.bridgeB = next[1];
              helpers.playSound('tap');
              render();
            }
          })
        ]));

        var zeroRow = el('div', { className: 'zero-cards' }, [
          el('div', { className: 'zero-card', html: '<div class="z-emoji">🥐 + 🍽️</div><strong>1 + 0 = 1</strong><span>空碟係 0，加 0 不變</span>' }),
          el('div', { className: 'zero-card', html: '<div class="z-emoji">🍰🍰 ✕✕</div><strong>2 − 2 = 0</strong><span>全部取去，剩下 0</span>' }),
          el('div', { className: 'zero-card', html: '<div class="z-emoji">🥧🥧🥧 − 🍽️</div><strong>3 − 0 = 3</strong><span>減去 0，相差還是 3</span>' })
        ]);
        box3.appendChild(el('h4', { text: '⭕ 0 的小秘密（0 表示沒有，0 比 1 小）' }));
        box3.appendChild(zeroRow);
        container.appendChild(box3);
      }
    }

    render();
  }

  /* =========================================================
   * Unit 3: 立體圖形探險箱 + 積木火車
   * ========================================================= */
  function makeSolidSVG(kind, size) {
    var s = size || 72;
    var svg = svgEl('svg', { width: s, height: s, viewBox: '0 0 80 80' });
    if (kind === 'cube') {
      svg.innerHTML =
        '<polygon points="18,28 45,18 65,28 38,38" fill="#93C5FD" stroke="#1E3A8A" stroke-width="2"/>' +
        '<polygon points="18,28 38,38 38,65 18,55" fill="#60A5FA" stroke="#1E3A8A" stroke-width="2"/>' +
        '<polygon points="38,38 65,28 65,55 38,65" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2"/>';
    } else if (kind === 'triPrism') {
      svg.innerHTML =
        '<polygon points="15,55 35,20 55,55" fill="#6EE7B7" stroke="#065F46" stroke-width="2"/>' +
        '<polygon points="35,20 58,15 72,48 55,55" fill="#34D399" stroke="#065F46" stroke-width="2"/>';
    } else if (kind === 'pentPrism') {
      svg.innerHTML =
        '<polygon points="40,14 62,26 55,40 25,40 18,26" fill="#F9A8D4" stroke="#831843" stroke-width="2"/>' +
        '<polygon points="18,26 25,40 25,64 18,50" fill="#F472B6" stroke="#831843" stroke-width="2"/>' +
        '<polygon points="25,40 55,40 55,64 25,64" fill="#EC4899" stroke="#831843" stroke-width="2"/>' +
        '<polygon points="55,40 62,26 62,50 55,64" fill="#DB2777" stroke="#831843" stroke-width="2"/>';
    } else if (kind === 'pyramid') {
      svg.innerHTML =
        '<polygon points="40,12 16,56 44,64" fill="#7DD3FC" stroke="#0C4A6E" stroke-width="2"/>' +
        '<polygon points="40,12 44,64 66,52" fill="#38BDF8" stroke="#0C4A6E" stroke-width="2"/>';
    } else if (kind === 'pyramidDown') {
      svg.innerHTML =
        '<polygon points="18,22 62,22 44,34" fill="#6EE7B7" stroke="#064E3B" stroke-width="2"/>' +
        '<polygon points="18,22 44,34 40,68" fill="#34D399" stroke="#064E3B" stroke-width="2"/>' +
        '<polygon points="62,22 44,34 40,68" fill="#10B981" stroke="#064E3B" stroke-width="2"/>';
    } else if (kind === 'cylinder') {
      svg.innerHTML =
        '<path d="M22,22 L22,56 A18,7 0 0,0 58,56 L58,22 Z" fill="#A5B4FC" stroke="#312E81" stroke-width="2"/>' +
        '<ellipse cx="40" cy="22" rx="18" ry="7" fill="#C7D2FE" stroke="#312E81" stroke-width="2"/>';
    } else if (kind === 'cylinderTilt') {
      svg.innerHTML =
        '<g transform="rotate(-22 40 40)">' +
        '<path d="M14,32 L60,32 A6,10 0 0,1 60,52 L14,52 Z" fill="#60A5FA" stroke="#1E3A8A" stroke-width="2"/>' +
        '<ellipse cx="14" cy="42" rx="5" ry="10" fill="#BFDBFE" stroke="#1E3A8A" stroke-width="2"/>' +
        '</g>';
    } else if (kind === 'cone') {
      svg.innerHTML =
        '<path d="M40,12 L18,58 A22,8 0 0,0 62,58 Z" fill="#FDBA74" stroke="#7C2D12" stroke-width="2"/>' +
        '<ellipse cx="40" cy="58" rx="22" ry="8" fill="#FB923C" stroke="#7C2D12" stroke-width="2" fill-opacity="0.5"/>';
    } else if (kind === 'coneDown') {
      svg.innerHTML =
        '<path d="M18,24 L40,68 L62,24 Z" fill="#F472B6" stroke="#831843" stroke-width="2"/>' +
        '<ellipse cx="40" cy="24" rx="22" ry="7" fill="#FBCFE8" stroke="#831843" stroke-width="2"/>';
    } else {
      svg.innerHTML =
        '<defs><radialGradient id="ballG" cx="35%" cy="30%"><stop offset="0%" stop-color="#FDE68A"/><stop offset="100%" stop-color="#F97316"/></radialGradient></defs>' +
        '<circle cx="40" cy="40" r="24" fill="url(#ballG)" stroke="#9A3412" stroke-width="2"/>';
    }
    return svg;
  }

  function renderU3(container, helpers) {
    var items = [
      { id: 's1', label: '藍色方塊', svg: 'cube', cat: '角柱' },
      { id: 's2', label: '三角角錐', svg: 'pyramid', cat: '角錐' },
      { id: 's3', label: '橫放圓管', svg: 'cylinderTilt', cat: '圓柱' },
      { id: 's4', label: '倒放圓錐', svg: 'coneDown', cat: '圓錐' },
      { id: 's5', label: '橙色波波', svg: 'sphere', cat: '球' },
      { id: 's6', label: '五角柱體', svg: 'pentPrism', cat: '角柱' },
      { id: 's7', label: '倒放角錐', svg: 'pyramidDown', cat: '角錐' },
      { id: 's8', label: '直立罐頭', svg: 'cylinder', cat: '圓柱' },
      { id: 's9', label: '雪糕甜筒', svg: 'cone', cat: '圓錐' },
      { id: 's10', label: '綠色三角柱', svg: 'triPrism', cat: '角柱' }
    ];
    var cats = ['角柱', '角錐', '圓柱', '圓錐', '球'];
    var state = { mode: 'sort', selected: 's1', placed: {}, msg: '先揀一塊積木，再放入正確嘅魔法箱！', highlightTrain: 'all' };

    function render() {
      container.innerHTML = '';
      var tabs = el('div', { className: 'submode-tabs' }, [
        el('button', {
          className: 'submode-btn' + (state.mode === 'sort' ? ' active' : ''),
          type: 'button',
          text: '📦 1. 立體圖形魔法分類箱',
          onclick: function () { state.mode = 'sort'; helpers.playSound('tap'); render(); }
        }),
        el('button', {
          className: 'submode-btn' + (state.mode === 'train' ? ' active' : ''),
          type: 'button',
          text: '🚂 2. 數數積木火車 (1A p.47)',
          onclick: function () { state.mode = 'train'; helpers.playSound('tap'); render(); }
        }),
        el('a', {
          className: 'submode-btn',
          href: 'shapes-3d.html',
          text: '🧊 3. 3D 滑鼠旋轉觀察室 (p.42 A–N) ↗',
          style: 'display:inline-flex;align-items:center;text-decoration:none;background:#E6F4FC;border-color:#93C5FD;color:#1E40AF;'
        })
      ]);
      container.appendChild(tabs);

      if (state.mode === 'sort') {
        var remaining = items.filter(function (it) { return !state.placed[it.id]; });
        if (!state.selected || state.placed[state.selected]) {
          state.selected = remaining.length ? remaining[0].id : null;
        }

        var tray = el('div', { className: 'solid-tray' });
        if (remaining.length === 0) {
          tray.appendChild(el('div', { className: 'celebrate-banner', text: '🎉 太厲害！10 個立體圖形全部搵到屋企喇！' }));
        } else {
          remaining.forEach(function (it) {
            var btn = el('button', {
              type: 'button',
              className: 'solid-card' + (state.selected === it.id ? ' selected' : ''),
              onclick: function () {
                state.selected = it.id;
                helpers.playSound('tap');
                render();
              }
            });
            btn.appendChild(makeSolidSVG(it.svg, 64));
            btn.appendChild(el('span', { text: it.label }));
            tray.appendChild(btn);
          });
        }

        var bins = el('div', { className: 'solid-bins' });
        cats.forEach(function (c) {
          var inBin = items.filter(function (it) { return state.placed[it.id] === c; });
          var bin = el('button', {
            type: 'button',
            className: 'solid-bin',
            onclick: function () {
              if (!state.selected) return;
              var target = items.find(function (x) { return x.id === state.selected; });
              if (target.cat === c) {
                state.placed[target.id] = c;
                state.msg = '答啱喇！「' + target.label + '」正正係【' + c + '】！';
                helpers.playSound('success');
                helpers.speak(target.label + '係' + c);
              } else {
                state.msg = '再望真啲「' + target.label + '」嘅底面同尖頂呀，唔係' + c + '喔，試多一次！';
                helpers.playSound('gentle');
              }
              render();
            }
          });
          bin.appendChild(el('div', { className: 'bin-title', text: c + ' (' + inBin.length + ')' }));
          var mini = el('div', { className: 'bin-mini' });
          inBin.forEach(function (it) { mini.appendChild(makeSolidSVG(it.svg, 36)); });
          bin.appendChild(mini);
          bins.appendChild(bin);
        });

        container.appendChild(el('div', { className: 'manip-tip', text: state.msg }));
        container.appendChild(tray);
        container.appendChild(bins);
        container.appendChild(el('div', { className: 'manip-actions' }, [
          el('button', {
            className: 'btn-fun btn-soft',
            type: 'button',
            text: '🔄 再玩一次分類',
            onclick: function () { state.placed = {}; state.selected = 's1'; state.msg = '再來挑戰！點選積木放入魔法箱。'; render(); }
          })
        ]));
      } else {
        var panel = el('div', { className: 'manip-panel' });
        panel.appendChild(el('p', { className: 'manip-tip', text: '點按下面按鈕，令火車上對應嘅立體圖形發光！' }));

        var hl = state.highlightTrain;
        function op(cat) { return hl === 'all' || hl === cat ? '1' : '0.22'; }
        function sw(cat) { return hl === cat ? '4' : '2'; }

        var trainSvg = svgEl('svg', { viewBox: '0 0 420 210', className: 'train-svg' });
        trainSvg.innerHTML =
          '<rect x="10" y="176" width="400" height="8" rx="4" fill="#E5E7EB"/>' +
          // 綠角柱 (車廂)
          '<g opacity="' + op('角柱') + '">' +
          '<rect x="70" y="78" width="85" height="72" rx="4" fill="#6EE7B7" stroke="#065F46" stroke-width="' + sw('角柱') + '"/>' +
          // 粉紅五角柱 (車頂小塊)
          '<polygon points="95,55 112,45 129,55 129,78 95,78" fill="#F9A8D4" stroke="#831843" stroke-width="' + sw('角柱') + '"/>' +
          // 藍角柱 (車身)
          '<rect x="155" y="106" width="165" height="44" rx="4" fill="#93C5FD" stroke="#1E3A8A" stroke-width="' + sw('角柱') + '"/>' +
          '</g>' +
          // 粉紅圓柱 (煙囪) + 綠圓柱 (車頭小管)
          '<g opacity="' + op('圓柱') + '">' +
          '<rect x="240" y="62" width="32" height="44" fill="#FBCFE8" stroke="#9D174D" stroke-width="' + sw('圓柱') + '"/>' +
          '<rect x="320" y="114" width="38" height="22" rx="6" fill="#A7F3D0" stroke="#065F46" stroke-width="' + sw('圓柱') + '"/>' +
          '</g>' +
          // 紫圓錐 (煙囪帽)
          '<g opacity="' + op('圓錐') + '">' +
          '<polygon points="256,20 226,64 286,64" fill="#C4B5FD" stroke="#4C1D95" stroke-width="' + sw('圓錐') + '"/>' +
          '</g>' +
          // 兩個球 (車輪)
          '<g opacity="' + op('球') + '">' +
          '<circle cx="115" cy="156" r="22" fill="#FDBA74" stroke="#9A3412" stroke-width="' + sw('球') + '"/>' +
          '<circle cx="265" cy="158" r="18" fill="#A78BFA" stroke="#4C1D95" stroke-width="' + sw('球') + '"/>' +
          '</g>';

        panel.appendChild(trainSvg);

        var btns = el('div', { className: 'manip-actions' });
        [
          { k: 'all', t: '✨ 顯示全部' },
          { k: '角柱', t: '🟦 角柱 (3 個)' },
          { k: '圓柱', t: '🛢️ 圓柱 (2 個)' },
          { k: '圓錐', t: '🔺 圓錐 (1 個)' },
          { k: '球', t: '⚽ 球 (2 個)' }
        ].forEach(function (b) {
          btns.appendChild(el('button', {
            type: 'button',
            className: 'btn-fun ' + (state.highlightTrain === b.k ? 'btn-purple' : 'btn-soft'),
            text: b.t,
            onclick: function () {
              state.highlightTrain = b.k;
              helpers.playSound('pop');
              render();
            }
          }));
        });
        panel.appendChild(btns);
        panel.appendChild(el('div', {
          className: 'formula-card',
          text: '課本 1A p.47 總結：上圖中有 3 個角柱、2 個圓柱、1 個圓錐和 2 個球。'
        }));
        container.appendChild(panel);
      }
    }

    render();
  }

  /* =========================================================
   * Unit 4: 互動算柱 + 1-100 十行表 + 比大小
   * ========================================================= */
  function renderU4(container, helpers) {
    var state = { mode: 'abacus', tens: 6, ones: 5, chartMode: 'all', cmpA: 65, cmpB: 48 };

    function render() {
      container.innerHTML = '';
      container.appendChild(el('div', { className: 'submode-tabs' }, [
        el('button', {
          className: 'submode-btn' + (state.mode === 'abacus' ? ' active' : ''),
          type: 'button',
          text: '🧮 1. 魔法算柱（個位與十位）',
          onclick: function () { state.mode = 'abacus'; helpers.playSound('tap'); render(); }
        }),
        el('button', {
          className: 'submode-btn' + (state.mode === 'chart' ? ' active' : ''),
          type: 'button',
          text: '🔢 2. 1–100 十行表與比大小',
          onclick: function () { state.mode = 'chart'; helpers.playSound('tap'); render(); }
        })
      ]));

      if (state.mode === 'abacus') {
        var val = state.tens * 10 + state.ones;
        var wrap = el('div', { className: 'abacus-wrap' });
        var board = el('div', { className: 'abacus-board' });

        function makeRod(label, count, colorClass, key) {
          var col = el('div', { className: 'abacus-col' });
          var rod = el('div', { className: 'abacus-rod' });
          for (var i = 0; i < 9; i++) {
            var active = i < count;
            rod.appendChild(el('div', {
              className: 'bead ' + colorClass + (active ? ' on' : ' off')
            }));
          }
          col.appendChild(rod);
          col.appendChild(el('div', { className: 'rod-label', text: label }));
          col.appendChild(el('div', { className: 'stepper-row' }, [
            el('button', { className: 'btn-circle', type: 'button', text: '−', onclick: function () { if (state[key] > 0) { state[key]--; helpers.playSound('tap'); render(); } } }),
            el('strong', { text: String(count) }),
            el('button', { className: 'btn-circle', type: 'button', text: '+', onclick: function () { if (state[key] < 9) { state[key]++; helpers.playSound('pop'); render(); } } })
          ]));
          return col;
        }

        board.appendChild(makeRod('十位', state.tens, 'bead-blue', 'tens'));
        board.appendChild(makeRod('個位', state.ones, 'bead-orange', 'ones'));
        wrap.appendChild(board);

        var info = el('div', { className: 'formula-card' }, [
          el('div', { className: 'formula-main', text: '算柱表示的數是：' + val }),
          el('div', {
            className: 'formula-lang',
            html: '「' + state.tens + '」在十位，即 ' + state.tens + ' 個 10，表示 <strong>' + (state.tens * 10) + '</strong>。<br>' +
              '「' + state.ones + '」在個位，即 ' + state.ones + ' 個 1，表示 <strong>' + state.ones + '</strong>。<br>' +
              val + ' = ' + (state.tens * 10) + ' + ' + state.ones + '（' + (val % 2 === 0 ? '雙數' : '單數') + '）'
          }),
          el('div', { className: 'manip-actions' }, [
            el('button', {
              className: 'btn-fun btn-purple',
              type: 'button',
              text: '🔊 用數學語言讀出',
              onclick: function () {
                helpers.speak('算柱表示的數是 ' + val + '。' + state.tens + ' 在十位，表示 ' + (state.tens * 10) + '；' + state.ones + ' 在個位，表示 ' + state.ones + '。');
              }
            })
          ])
        ]);
        wrap.appendChild(info);
        container.appendChild(wrap);
      } else {
        var panel = el('div', { className: 'manip-panel' });
        var tools = el('div', { className: 'manip-actions' }, [
          { k: 'all', t: '全部 1–100' },
          { k: 'odd', t: '🟣 只亮單數 (1,3,5,7,9)' },
          { k: 'even', t: '🟢 只亮雙數 (2,4,6,8,0)' },
          { k: 'tens', t: '🟡 只亮整十數' }
        ].map(function (b) {
          return el('button', {
            type: 'button',
            className: 'btn-fun ' + (state.chartMode === b.k ? 'btn-purple' : 'btn-soft'),
            text: b.t,
            onclick: function () { state.chartMode = b.k; helpers.playSound('pop'); render(); }
          });
        }));
        panel.appendChild(tools);

        var table = el('div', { className: 'hundred-grid' });
        for (var n = 1; n <= 100; n++) {
          (function (num) {
            var lit = true;
            if (state.chartMode === 'odd') lit = num % 2 === 1;
            else if (state.chartMode === 'even') lit = num % 2 === 0;
            else if (state.chartMode === 'tens') lit = num % 10 === 0;
            var isCmp = num === state.cmpA || num === state.cmpB;
            table.appendChild(el('button', {
              type: 'button',
              className: 'h-cell' + (lit ? ' lit' : ' dim') + (isCmp ? ' picked' : ''),
              text: String(num),
              onclick: function () {
                state.cmpA = state.cmpB;
                state.cmpB = num;
                helpers.playSound('tap');
                helpers.speak(String(num));
                render();
              }
            }));
          })(n);
        }
        panel.appendChild(table);

        var a = state.cmpA;
        var b = state.cmpB;
        var aT = Math.floor(a / 10), aO = a % 10;
        var bT = Math.floor(b / 10), bO = b % 10;
        var cmpExplain = a === b
          ? a + ' 和 ' + b + ' 一樣大！'
          : (aT !== bT
            ? '先比較十位：' + aT + ' 個 10 比 ' + bT + ' 個 10 ' + (aT > bT ? '大' : '小') + '，所以 ' + a + ' 比 ' + b + ' ' + (a > b ? '大' : '小') + '！'
            : '十位相同（都是 ' + aT + '），再比較個位：' + aO + ' 比 ' + bO + ' ' + (aO > bO ? '大' : '小') + '，所以 ' + a + ' 比 ' + b + ' ' + (a > b ? '大' : '小') + '！');

        panel.appendChild(el('div', { className: 'formula-card' }, [
          el('div', { className: 'formula-main', text: '點選十行表兩個數比大小：' + a + ' vs ' + b }),
          el('div', { className: 'formula-lang', text: cmpExplain })
        ]));
        container.appendChild(panel);
      }
    }

    render();
  }

  /* =========================================================
   * Unit 5: 2、5、10 跳數音樂機 & 估計遊戲
   * ========================================================= */
  function renderU5(container, helpers) {
    var state = { step: 2, activeIdx: 0, estGuess: null, estRevealed: false, estTotal: 21 };

    function render() {
      container.innerHTML = '';
      var tabs = el('div', { className: 'submode-tabs' }, [
        { s: 2, t: '🎀 每 2 個一數 (髮夾)' },
        { s: 5, t: '⭕ 每 5 個一數 (膠圈)' },
        { s: 10, t: '🔔 每 10 個一數 (金鈴)' },
        { s: 'est', t: '👀 估計物件數量' }
      ].map(function (b) {
        return el('button', {
          type: 'button',
          className: 'submode-btn' + (state.step === b.s ? ' active' : ''),
          text: b.t,
          onclick: function () {
            state.step = b.s;
            state.activeIdx = 0;
            helpers.playSound('tap');
            render();
          }
        });
      }));
      container.appendChild(tabs);

      if (state.step !== 'est') {
        var step = state.step;
        var icon = step === 2 ? '🎀' : step === 5 ? '⭕' : '🔔';
        var itemName = step === 2 ? '髮夾' : step === 5 ? '膠圈' : '金鈴';
        var count = 10;
        var row = el('div', { className: 'skip-grid' });
        for (var i = 1; i <= count; i++) {
          (function (idx) {
            var val = idx * step;
            var lit = idx <= state.activeIdx;
            var card = el('button', {
              type: 'button',
              className: 'skip-card' + (lit ? ' lit' : ''),
              onclick: function () {
                state.activeIdx = idx;
                helpers.playSound('pop');
                helpers.speak(String(val));
                render();
              }
            });
            var icons = '';
            for (var j = 0; j < Math.min(step, 5); j++) icons += icon;
            card.appendChild(el('div', { className: 'skip-icons', text: icons + (step === 10 ? '×2' : '') }));
            card.appendChild(el('div', { className: 'skip-num', text: String(val) }));
            row.appendChild(card);
          })(i);
        }

        container.appendChild(el('p', { className: 'manip-tip', text: '順序按每一張卡跳數（每 ' + step + ' 個一數），聽聽節奏！' }));
        container.appendChild(row);
        container.appendChild(el('div', { className: 'formula-card' }, [
          el('div', {
            className: 'formula-main',
            text: state.activeIdx > 0 ? '目前數到：' + (state.activeIdx * step) + ' 個' + itemName : '點第 1 張卡開始「每 ' + step + ' 個一數」！'
          }),
          el('div', { className: 'manip-actions' }, [
            el('button', {
              className: 'btn-fun btn-purple',
              type: 'button',
              text: '▶ 朗讀全條數列',
              onclick: function () {
                var arr = [];
                for (var k = 1; k <= 10; k++) arr.push(k * step);
                state.activeIdx = 10;
                helpers.playSound('success');
                helpers.speak('每 ' + step + ' 個一數：' + arr.join('，') + '。共有 ' + itemName + ' ' + (10 * step) + ' 個！');
                render();
              }
            })
          ])
        ]));
      } else {
        var panel = el('div', { className: 'manip-panel' });
        panel.appendChild(el('p', { className: 'manip-tip', text: '先用眼睛「估計」有幾多塊甜品，再按「每 5 個圈一圈」驗證！' }));

        var itemsBox = el('div', { className: 'est-box' + (state.estRevealed ? ' grouped' : '') });
        if (!state.estRevealed) {
          var raw = el('div', { className: 'est-scattered' });
          for (var x = 0; x < state.estTotal; x++) {
            raw.appendChild(el('span', { className: 'est-item', text: '🍗' }));
          }
          itemsBox.appendChild(raw);
        } else {
          var fullGroups = Math.floor(state.estTotal / 5);
          var rem = state.estTotal % 5;
          for (var g = 0; g < fullGroups; g++) {
            var grp = el('div', { className: 'est-group' });
            for (var m = 0; m < 5; m++) grp.appendChild(el('span', { text: '🍗' }));
            grp.appendChild(el('em', { text: String((g + 1) * 5) }));
            itemsBox.appendChild(grp);
          }
          if (rem > 0) {
            var rGrp = el('div', { className: 'est-group rem' });
            for (var r = 0; r < rem; r++) rGrp.appendChild(el('span', { text: '🍗' }));
            rGrp.appendChild(el('em', { text: '+' + rem }));
            itemsBox.appendChild(rGrp);
          }
        }
        panel.appendChild(itemsBox);

        var guesses = [15, 20, 25];
        var guessRow = el('div', { className: 'manip-actions' }, guesses.map(function (gv) {
          return el('button', {
            type: 'button',
            className: 'btn-fun ' + (state.estGuess === gv ? 'btn-purple' : 'btn-soft'),
            text: '我估約有 ' + gv + ' 隻',
            onclick: function () { state.estGuess = gv; helpers.playSound('tap'); render(); }
          });
        }));
        panel.appendChild(guessRow);
        panel.appendChild(el('div', { className: 'manip-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn-fun btn-mint',
            text: state.estRevealed ? '🔄 換新的一盤' : '⭕ 每 5 個圈一圈睇答案！',
            onclick: function () {
              if (!state.estRevealed) {
                state.estRevealed = true;
                helpers.playSound('success');
              } else {
                var pool = [16, 21, 24, 26];
                state.estTotal = pool[(pool.indexOf(state.estTotal) + 1) % pool.length];
                state.estRevealed = false;
                state.estGuess = null;
                helpers.playSound('tap');
              }
              render();
            }
          })
        ]));

        if (state.estRevealed) {
          panel.appendChild(el('div', {
            className: 'formula-card',
            text: '以每 5 隻一堆觀察，實際數一數：共有 ' + state.estTotal + ' 隻！' + (state.estGuess ? '（你估計約 ' + state.estGuess + ' 隻，好接近呀！）' : '')
          }));
        }
        container.appendChild(panel);
      }
    }

    render();
  }

  /* =========================================================
   * Unit 6: 小鯨魚互動時鐘 & 時間間隔模擬器
   * ========================================================= */
  function makeClockSVG(hour, minute, rangeDelta) {
    var svg = svgEl('svg', { width: '220', height: '220', viewBox: '0 0 220 220', className: 'whale-clock-svg' });
    // Cute whale silhouette backing
    svg.innerHTML =
      '<path d="M22,125 C15,75 45,38 110,38 C165,38 195,78 195,125 C195,175 162,198 110,198 C55,198 28,175 22,125 Z" fill="#60A5FA" opacity="0.22"/>' +
      '<circle cx="110" cy="115" r="82" fill="#FFFFFF" stroke="#2563EB" stroke-width="5"/>';

    // Arc for elapsed hours if rangeDelta provided
    if (rangeDelta && rangeDelta > 0) {
      for (var step = 1; step <= rangeDelta; step++) {
        var a1 = ((hour + step - 1) % 12) * 30 - 90;
        var a2 = ((hour + step) % 12) * 30 - 90;
        var mid = (a1 + a2) * Math.PI / 360;
        var r = 93;
        var tx = 110 + r * Math.cos(mid);
        var ty = 115 + r * Math.sin(mid);
        svg.innerHTML += '<circle cx="' + tx.toFixed(1) + '" cy="' + ty.toFixed(1) + '" r="9" fill="#3B82F6"/>' +
          '<text x="' + tx.toFixed(1) + '" y="' + (ty + 3.5).toFixed(1) + '" text-anchor="middle" font-size="10" fill="#fff" font-weight="bold">' + step + '</text>';
      }
    }

    for (var n = 1; n <= 12; n++) {
      var ang = (n * 30 - 90) * Math.PI / 180;
      var nx = 110 + 66 * Math.cos(ang);
      var ny = 115 + 66 * Math.sin(ang);
      svg.innerHTML += '<text x="' + nx.toFixed(1) + '" y="' + (ny + 5).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="700" fill="#3D314A">' + n + '</text>';
    }

    var hrAngle = ((hour % 12) + minute / 60) * 30 - 90;
    var minAngle = minute * 6 - 90;
    var hx = 110 + 36 * Math.cos(hrAngle * Math.PI / 180);
    var hy = 115 + 36 * Math.sin(hrAngle * Math.PI / 180);
    var mx = 110 + 51 * Math.cos(minAngle * Math.PI / 180);
    var my = 115 + 51 * Math.sin(minAngle * Math.PI / 180);

    svg.innerHTML +=
      '<line x1="110" y1="115" x2="' + mx.toFixed(1) + '" y2="' + my.toFixed(1) + '" stroke="#EF4444" stroke-width="4" stroke-linecap="round"/>' +
      '<line x1="110" y1="115" x2="' + hx.toFixed(1) + '" y2="' + hy.toFixed(1) + '" stroke="#1D4ED8" stroke-width="6.5" stroke-linecap="round"/>' +
      '<circle cx="110" cy="115" r="6" fill="#3D314A"/>';
    return svg;
  }

  function renderU6(container, helpers) {
    var state = { mode: 'tell', hour: 8, minute: 0, startH: 1, deltaH: 3 };

    function nextH(h) { return h === 12 ? 1 : h + 1; }

    function formatClockText(h, m) {
      if (m === 0) {
        return '時針指着 ' + h + '，分針指着 12，時間是【' + h + ' 時正】。';
      }
      return '時針指着 ' + h + ' 和 ' + nextH(h) + ' 中間，分針指着 6，時間是【' + h + ' 時半】。';
    }

    function render() {
      container.innerHTML = '';
      container.appendChild(el('div', { className: 'submode-tabs' }, [
        el('button', {
          className: 'submode-btn' + (state.mode === 'tell' ? ' active' : ''),
          type: 'button',
          text: '🐳 1. 撥撥小鯨魚時鐘報時',
          onclick: function () { state.mode = 'tell'; helpers.playSound('tap'); render(); }
        }),
        el('button', {
          className: 'submode-btn' + (state.mode === 'interval' ? ' active' : ''),
          type: 'button',
          text: '⏳ 2. 小時與時間間隔模擬',
          onclick: function () { state.mode = 'interval'; helpers.playSound('tap'); render(); }
        })
      ]));

      if (state.mode === 'tell') {
        var box = el('div', { className: 'clock-stage' });
        box.appendChild(makeClockSVG(state.hour, state.minute, 0));

        var legend = el('div', { className: 'clock-legend', html: '<span class="leg-blue">━ 藍色短針：時針</span> <span class="leg-red">━ 紅色長針：分針</span>' });
        box.appendChild(legend);

        var btns = el('div', { className: 'manip-actions' }, [
          el('button', {
            className: 'btn-fun btn-soft',
            type: 'button',
            text: '− 半小時',
            onclick: function () {
              if (state.minute === 30) state.minute = 0;
              else { state.minute = 30; state.hour = state.hour === 1 ? 12 : state.hour - 1; }
              helpers.playSound('tap');
              render();
            }
          }),
          el('button', {
            className: 'btn-fun btn-mint',
            type: 'button',
            text: '+ 半小時',
            onclick: function () {
              if (state.minute === 0) state.minute = 30;
              else { state.minute = 0; state.hour = nextH(state.hour); }
              helpers.playSound('pop');
              render();
            }
          }),
          el('button', {
            className: 'btn-fun btn-purple',
            type: 'button',
            text: '+ 1 小時',
            onclick: function () {
              state.hour = nextH(state.hour);
              helpers.playSound('pop');
              render();
            }
          }),
          el('button', {
            className: 'btn-fun btn-gold',
            type: 'button',
            text: '🎲 隨機時間',
            onclick: function () {
              state.hour = Math.floor(Math.random() * 12) + 1;
              state.minute = Math.random() > 0.5 ? 30 : 0;
              helpers.playSound('success');
              render();
            }
          })
        ]);

        var txt = formatClockText(state.hour, state.minute);
        box.appendChild(btns);
        box.appendChild(el('div', { className: 'formula-card' }, [
          el('div', { className: 'formula-main', text: state.hour + ' 時' + (state.minute === 0 ? '正' : '半') }),
          el('div', { className: 'formula-lang', text: txt }),
          el('div', { className: 'manip-actions' }, [
            el('button', {
              className: 'btn-fun btn-soft',
              type: 'button',
              text: '🔊 朗讀報時句式',
              onclick: function () { helpers.speak(txt); }
            })
          ])
        ]));
        container.appendChild(box);
      } else {
        var endH = ((state.startH - 1 + state.deltaH) % 12) + 1;
        var panel = el('div', { className: 'manip-panel' });
        panel.appendChild(el('p', { className: 'manip-tip', text: '分針走 1 圈，時針同時走 1 格，表示時間過了 1 小時！' }));

        var row = el('div', { className: 'interval-row' }, [
          el('div', { className: 'interval-col' }, [
            el('div', { className: 'badge-mini', text: '開始時間：' + state.startH + ' 時正' }),
            makeClockSVG(state.startH, 0, 0)
          ]),
          el('div', { className: 'interval-mid', text: '➜ 過了 ' + state.deltaH + ' 小時 ➜' }),
          el('div', { className: 'interval-col' }, [
            el('div', { className: 'badge-mini gold', text: '結束時間：' + endH + ' 時正' }),
            makeClockSVG(state.startH, 0, state.deltaH)
          ])
        ]);
        panel.appendChild(row);

        panel.appendChild(el('div', { className: 'compare-steppers' }, [
          el('div', { className: 'mini-stepper' }, [
            el('span', { text: '開始：' }),
            el('button', { className: 'btn-circle', type: 'button', text: '−', onclick: function () { state.startH = state.startH === 1 ? 12 : state.startH - 1; helpers.playSound('tap'); render(); } }),
            el('strong', { text: state.startH + ' 時正' }),
            el('button', { className: 'btn-circle', type: 'button', text: '+', onclick: function () { state.startH = nextH(state.startH); helpers.playSound('pop'); render(); } })
          ]),
          el('div', { className: 'mini-stepper' }, [
            el('span', { text: '經過：' }),
            el('button', { className: 'btn-circle', type: 'button', text: '−', onclick: function () { if (state.deltaH > 1) { state.deltaH--; helpers.playSound('tap'); render(); } } }),
            el('strong', { text: state.deltaH + ' 小時' }),
            el('button', { className: 'btn-circle', type: 'button', text: '+', onclick: function () { if (state.deltaH < 6) { state.deltaH++; helpers.playSound('pop'); render(); } } })
          ])
        ]));

        panel.appendChild(el('div', {
          className: 'formula-card',
          text: '從 ' + state.startH + ' 時正開始，時針走 ' + state.deltaH + ' 格（分針走 ' + state.deltaH + ' 圈），結束時間是 ' + endH + ' 時正！'
        }));
        container.appendChild(panel);
      }
    }

    render();
  }

  /* =========================================================
   * Unit 7: 直式進位計算板 + 單雙數相加實驗室
   * ========================================================= */
  function renderU7(container, helpers) {
    var state = { mode: 'vertical', nums: [36, 17], step: 3, oddA: 5, oddB: 8 };

    function render() {
      container.innerHTML = '';
      container.appendChild(el('div', { className: 'submode-tabs' }, [
        el('button', {
          className: 'submode-btn' + (state.mode === 'vertical' ? ' active' : ''),
          type: 'button',
          text: '📝 1. 直式進位計算板 (含進位)',
          onclick: function () { state.mode = 'vertical'; helpers.playSound('tap'); render(); }
        }),
        el('button', {
          className: 'submode-btn' + (state.mode === 'oddeven' ? ' active' : ''),
          type: 'button',
          text: '🔬 2. 單數和雙數相加規律',
          onclick: function () { state.mode = 'oddeven'; helpers.playSound('tap'); render(); }
        })
      ]));

      if (state.mode === 'vertical') {
        var presets = [
          { label: '13 + 6 (不進位)', nums: [13, 6] },
          { label: '36 + 17 (進位 1)', nums: [36, 17] },
          { label: '28 + 16 + 19 (連加進位 2)', nums: [28, 16, 19] },
          { label: '4 + 3 + 7 (先湊 10)', nums: [4, 3, 7] }
        ];

        var pRow = el('div', { className: 'manip-actions' }, presets.map(function (p) {
          var isCur = state.nums.join(',') === p.nums.join(',');
          return el('button', {
            type: 'button',
            className: 'btn-fun ' + (isCur ? 'btn-purple' : 'btn-soft'),
            text: p.label,
            onclick: function () {
              state.nums = p.nums.slice();
              state.step = 1;
              helpers.playSound('tap');
              render();
            }
          });
        }));
        container.appendChild(pRow);

        var onesSum = state.nums.reduce(function (acc, n) { return acc + (n % 10); }, 0);
        var carry = Math.floor(onesSum / 10);
        var onesRes = onesSum % 10;
        var total = state.nums.reduce(function (acc, n) { return acc + n; }, 0);
        var tensRes = Math.floor(total / 10);

        var vBoard = el('div', { className: 'vadd-board' });
        vBoard.appendChild(el('div', { className: 'vadd-head', html: '<span></span><span>十位</span><span>個位</span>' }));

        state.nums.forEach(function (n, idx) {
          var t = Math.floor(n / 10);
          var o = n % 10;
          var isLast = idx === state.nums.length - 1;
          var rowEl = el('div', { className: 'vadd-row' + (isLast ? ' last-row' : '') });
          rowEl.appendChild(el('span', { className: 'v-op', text: isLast ? '+' : '' }));
          rowEl.appendChild(el('span', { className: 'v-cell' + (state.step >= 3 ? ' hl-tens' : ''), text: t > 0 ? String(t) : '' }));
          // HK P1 style: carry digit placed at bottom-right of the tens cell of the last addend!
          if (isLast && carry > 0 && state.step >= 2) {
            rowEl.lastChild.innerHTML = (t > 0 ? String(t) : '') + '<sub class="v-carry">' + carry + '</sub>';
          }
          rowEl.appendChild(el('span', { className: 'v-cell' + (state.step >= 2 ? ' hl-ones' : ''), text: String(o) }));
          vBoard.appendChild(rowEl);
        });

        var ansRow = el('div', { className: 'vadd-row ans-row' });
        ansRow.appendChild(el('span', { className: 'v-op', text: '' }));
        ansRow.appendChild(el('span', { className: 'v-cell', text: state.step >= 3 ? (tensRes > 0 ? String(tensRes) : '') : '?' }));
        ansRow.appendChild(el('span', { className: 'v-cell', text: state.step >= 2 ? String(onesRes) : '?' }));
        vBoard.appendChild(ansRow);

        var stepBtns = el('div', { className: 'manip-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn-fun ' + (state.step === 1 ? 'btn-gold' : 'btn-soft'),
            text: '第 1 步：注意對位',
            onclick: function () { state.step = 1; helpers.playSound('tap'); render(); }
          }),
          el('button', {
            type: 'button',
            className: 'btn-fun ' + (state.step === 2 ? 'btn-gold' : 'btn-soft'),
            text: '第 2 步：先加個位',
            onclick: function () { state.step = 2; helpers.playSound('pop'); render(); }
          }),
          el('button', {
            type: 'button',
            className: 'btn-fun ' + (state.step === 3 ? 'btn-mint' : 'btn-soft'),
            text: '第 3 步：後加十位（得出答案）',
            onclick: function () { state.step = 3; helpers.playSound('success'); render(); }
          })
        ]);

        var stepMsg = state.step === 1
          ? '先檢查對位：個位對個位、十位對十位，唔好對錯位呀！'
          : state.step === 2
            ? '先加個位：' + state.nums.map(function (n) { return n % 10; }).join(' + ') + ' = ' + onesSum + (carry > 0 ? '，滿 10 進 ' + carry + ' 到十位（記喺十位右下角細字）！' : '，未滿 10 不用進位！')
            : '後加十位（記得加上進位 ' + carry + '）：和是 ' + total + '！';

        container.appendChild(vBoard);
        container.appendChild(stepBtns);
        container.appendChild(el('div', { className: 'formula-card', text: stepMsg }));
      } else {
        var box = el('div', { className: 'manip-panel' });
        box.appendChild(el('p', { className: 'manip-tip', text: '選兩個 1 至 15 的數相加，發掘單數和雙數的規律！' }));
        var sumOE = state.oddA + state.oddB;
        var tag = function (n) { return n % 2 === 1 ? '單數' : '雙數'; };

        box.appendChild(el('div', { className: 'compare-steppers' }, [
          el('div', { className: 'mini-stepper' }, [
            el('button', { className: 'btn-circle', type: 'button', text: '−', onclick: function () { if (state.oddA > 1) { state.oddA--; helpers.playSound('tap'); render(); } } }),
            el('strong', { text: state.oddA + ' (' + tag(state.oddA) + ')' }),
            el('button', { className: 'btn-circle', type: 'button', text: '+', onclick: function () { if (state.oddA < 15) { state.oddA++; helpers.playSound('pop'); render(); } } })
          ]),
          el('span', { className: 'plus-big', text: '+' }),
          el('div', { className: 'mini-stepper' }, [
            el('button', { className: 'btn-circle', type: 'button', text: '−', onclick: function () { if (state.oddB > 1) { state.oddB--; helpers.playSound('tap'); render(); } } }),
            el('strong', { text: state.oddB + ' (' + tag(state.oddB) + ')' }),
            el('button', { className: 'btn-circle', type: 'button', text: '+', onclick: function () { if (state.oddB < 15) { state.oddB++; helpers.playSound('pop'); render(); } } })
          ])
        ]));

        box.appendChild(el('div', { className: 'formula-card' }, [
          el('div', { className: 'formula-main', text: state.oddA + ' + ' + state.oddB + ' = ' + sumOE }),
          el('div', { className: 'formula-lang', text: tag(state.oddA) + ' ＋ ' + tag(state.oddB) + ' ＝ 【' + tag(sumOE) + '】' })
        ]));

        box.appendChild(el('div', { className: 'oe-rules' }, [
          el('div', { className: 'oe-pill', text: '雙數 + 雙數 = 雙數' }),
          el('div', { className: 'oe-pill', text: '單數 + 單數 = 雙數' }),
          el('div', { className: 'oe-pill', text: '單數 + 雙數 = 單數' }),
          el('div', { className: 'oe-pill', text: '雙數 + 單數 = 單數' })
        ]));
        container.appendChild(box);
      }
    }

    render();
  }

  /* =========================================================
   * Unit 8: 糖果與水杯分類魔法籃
   * ========================================================= */
  function renderU8(container, helpers) {
    var cups = [
      { id: 'c1', shape: '有手把矮杯', color: '綠色', pattern: '星星', icon: '☕', bg: '#6EE7B7', badge: '⭐' },
      { id: 'c2', shape: '無手把高杯', color: '綠色', pattern: '月亮', icon: '🥛', bg: '#6EE7B7', badge: '🌙' },
      { id: 'c3', shape: '有手把矮杯', color: '藍色', pattern: '星星', icon: '☕', bg: '#93C5FD', badge: '⭐' },
      { id: 'c4', shape: '無手把高杯', color: '綠色', pattern: '太陽', icon: '🥛', bg: '#6EE7B7', badge: '☀️' },
      { id: 'c5', shape: '有手把矮杯', color: '藍色', pattern: '太陽', icon: '☕', bg: '#93C5FD', badge: '☀️' },
      { id: 'c6', shape: '無手把高杯', color: '藍色', pattern: '月亮', icon: '🥛', bg: '#93C5FD', badge: '🌙' },
      { id: 'c7', shape: '有手把矮杯', color: '綠色', pattern: '月亮', icon: '☕', bg: '#6EE7B7', badge: '🌙' },
      { id: 'c8', shape: '無手把高杯', color: '藍色', pattern: '星星', icon: '🥛', bg: '#93C5FD', badge: '⭐' }
    ];
    var candies = [
      { id: 'd1', shape: '圓糖果', color: '綠色', pattern: '點點', icon: '🍬', bg: '#86EFAC', badge: '●' },
      { id: 'd2', shape: '條紋糖果', color: '綠色', pattern: '斜紋', icon: '🍯', bg: '#BEF264', badge: '///' },
      { id: 'd3', shape: '圓糖果', color: '紅色', pattern: '點點', icon: '🍬', bg: '#FCA5A5', badge: '●' },
      { id: 'd4', shape: '波板糖', color: '紅色', pattern: '螺旋', icon: '🍭', bg: '#FCA5A5', badge: '🌀' },
      { id: 'd5', shape: '條紋糖果', color: '綠色', pattern: '斜紋', icon: '🍯', bg: '#BEF264', badge: '///' },
      { id: 'd6', shape: '圓糖果', color: '紅色', pattern: '點點', icon: '🍬', bg: '#FCA5A5', badge: '●' },
      { id: 'd7', shape: '波板糖', color: '綠色', pattern: '螺旋', icon: '🍭', bg: '#86EFAC', badge: '🌀' }
    ];

    var state = { dataset: 'cups', rule: 'shape' };

    function render() {
      container.innerHTML = '';
      var setSwitch = el('div', { className: 'submode-tabs' }, [
        el('button', {
          type: 'button',
          className: 'submode-btn' + (state.dataset === 'cups' ? ' active' : ''),
          text: '🥤 魔法水杯 (1B p.62)',
          onclick: function () { state.dataset = 'cups'; state.rule = 'shape'; helpers.playSound('tap'); render(); }
        }),
        el('button', {
          type: 'button',
          className: 'submode-btn' + (state.dataset === 'candies' ? ' active' : ''),
          text: '🍬 彩虹糖果 (1B p.65)',
          onclick: function () { state.dataset = 'candies'; state.rule = 'shape'; helpers.playSound('tap'); render(); }
        })
      ]);
      container.appendChild(setSwitch);

      var rules = state.dataset === 'cups'
        ? [{ k: 'none', t: '全部混在一起' }, { k: 'shape', t: '依杯子的形狀來分' }, { k: 'color', t: '依顏色來分' }, { k: 'pattern', t: '依圖案來分' }]
        : [{ k: 'none', t: '全部混在一起' }, { k: 'shape', t: '依形狀來分' }, { k: 'color', t: '依顏色來分' }];

      container.appendChild(el('div', { className: 'manip-actions' }, rules.map(function (r) {
        return el('button', {
          type: 'button',
          className: 'btn-fun ' + (state.rule === r.k ? 'btn-purple' : 'btn-soft'),
          text: r.t,
          onclick: function () {
            state.rule = r.k;
            helpers.playSound('pop');
            if (r.k !== 'none') helpers.speak(r.t);
            render();
          }
        });
      })));

      var list = state.dataset === 'cups' ? cups : candies;
      var groups = {};
      list.forEach(function (it) {
        var key = state.rule === 'none' ? '全部物品' : it[state.rule];
        if (!groups[key]) groups[key] = [];
        groups[key].push(it);
      });

      var baskets = el('div', { className: 'classify-baskets' });
      Object.keys(groups).forEach(function (gk) {
        var basket = el('div', { className: 'classify-basket' });
        basket.appendChild(el('div', { className: 'basket-title', text: gk + '（' + groups[gk].length + ' 個）' }));
        var itemsRow = el('div', { className: 'basket-items' });
        groups[gk].forEach(function (it) {
          var chip = el('div', { className: 'classify-chip', style: 'background:' + it.bg });
          chip.innerHTML = '<span class="c-ico">' + it.icon + '</span><span class="c-bdg">' + it.badge + '</span>';
          itemsRow.appendChild(chip);
        });
        basket.appendChild(itemsRow);
        baskets.appendChild(basket);
      });

      container.appendChild(baskets);
      var ruleName = rules.find(function (x) { return x.k === state.rule; }).t;
      container.appendChild(el('div', {
        className: 'formula-card',
        text: state.rule === 'none'
          ? '按上面任何一個「分類標準」按鈕，睇下同一批物件可以點樣變出唔同分法！'
          : '這次的分類標準是「' + ruleName + '」，一共可以分成 ' + Object.keys(groups).length + ' 類！'
      }));
    }

    render();
  }

  /* =========================================================
   * Unit 9: 經過兩點的線 + 5x5 互動釘點紙 + 互動七巧板
   * ========================================================= */
  function renderU9(container, helpers) {
    var state = {
      mode: 'geoboard',
      curvesCount: 2,
      showLine: true,
      dots: [],
      closedShape: null,
      tangramPreset: 'free',
      selectedPiece: 0,
      pieces: [
        { id: 1, name: '1 大三角', pts: '0,0 100,0 50,50', cx: 50, cy: 18, x: 130, y: 55, rot: 0, flip: 1, color: '#86EFAC' },
        { id: 2, name: '2 大三角', pts: '0,0 50,50 0,100', cx: 18, cy: 50, x: 130, y: 55, rot: 0, flip: 1, color: '#4ADE80' },
        { id: 3, name: '3 中三角', pts: '50,100 100,50 100,100', cx: 82, cy: 82, x: 130, y: 55, rot: 0, flip: 1, color: '#38BDF8' },
        { id: 4, name: '4 小三角', pts: '100,0 100,50 75,25', cx: 90, cy: 25, x: 130, y: 55, rot: 0, flip: 1, color: '#FBBF24' },
        { id: 5, name: '5 正方形', pts: '50,50 75,25 100,50 75,75', cx: 75, cy: 50, x: 130, y: 55, rot: 0, flip: 1, color: '#F472B6' },
        { id: 6, name: '6 小三角', pts: '50,50 75,75 25,75', cx: 50, cy: 66, x: 130, y: 55, rot: 0, flip: 1, color: '#A78BFA' },
        { id: 7, name: '7 平行四邊形', pts: '0,100 25,75 75,75 50,100', cx: 38, cy: 88, x: 130, y: 55, rot: 0, flip: 1, color: '#FB923C' }
      ]
    };

    function resetTangram() {
      state.pieces.forEach(function (p) {
        p.x = 130;
        p.y = 55;
        p.rot = 0;
        p.flip = 1;
      });
    }

    function render() {
      container.innerHTML = '';
      container.appendChild(el('div', { className: 'submode-tabs' }, [
        el('button', {
          type: 'button',
          className: 'submode-btn' + (state.mode === 'geoboard' ? ' active' : ''),
          text: '📐 1. 互動 5×5 釘點紙',
          onclick: function () { state.mode = 'geoboard'; helpers.playSound('tap'); render(); }
        }),
        el('button', {
          type: 'button',
          className: 'submode-btn' + (state.mode === 'tangram' ? ' active' : ''),
          text: '🧩 2. 七巧板拼砌台 (7 塊)',
          onclick: function () { state.mode = 'tangram'; helpers.playSound('tap'); render(); }
        }),
        el('button', {
          type: 'button',
          className: 'submode-btn' + (state.mode === 'lines' ? ' active' : ''),
          text: '〰️ 3. 經過兩點的直線與曲線',
          onclick: function () { state.mode = 'lines'; helpers.playSound('tap'); render(); }
        })
      ]));

      if (state.mode === 'lines') {
        var panel = el('div', { className: 'manip-panel' });
        panel.appendChild(el('p', { className: 'manip-tip', text: '試下在 A 點和 B 點之間畫線：直線永遠只有 1 條，但曲線可以畫出無限多條！' }));
        var svg = svgEl('svg', { viewBox: '0 0 360 170', className: 'lines-svg' });
        var curvePaths = [
          'M 55,85 Q 180,15 305,85',
          'M 55,85 Q 180,155 305,85',
          'M 55,85 C 120,25 240,145 305,85',
          'M 55,85 C 120,145 240,25 305,85',
          'M 55,85 Q 180,-10 305,85'
        ];
        var colors = ['#F472B6', '#FB923C', '#A78BFA', '#38BDF8', '#34D399'];
        for (var i = 0; i < state.curvesCount; i++) {
          svg.innerHTML += '<path d="' + curvePaths[i % curvePaths.length] + '" fill="none" stroke="' + colors[i % colors.length] + '" stroke-width="3" stroke-dasharray="6 4"/>';
        }
        if (state.showLine) {
          svg.innerHTML += '<line x1="55" y1="85" x2="305" y2="85" stroke="#1E3A8A" stroke-width="4.5"/>';
        }
        svg.innerHTML += '<circle cx="55" cy="85" r="8" fill="#EF4444"/><text x="42" y="110" font-size="14" font-weight="bold">A</text>';
        svg.innerHTML += '<circle cx="305" cy="85" r="8" fill="#EF4444"/><text x="300" y="110" font-size="14" font-weight="bold">B</text>';
        panel.appendChild(svg);

        panel.appendChild(el('div', { className: 'manip-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn-fun btn-mint',
            text: '〰️ 加多一條曲線 (' + state.curvesCount + ')',
            onclick: function () {
              state.curvesCount = state.curvesCount >= 5 ? 1 : state.curvesCount + 1;
              helpers.playSound('pop');
              render();
            }
          }),
          el('button', {
            type: 'button',
            className: 'btn-fun btn-purple',
            text: state.showLine ? '📏 隱藏唯一一條直線' : '📏 畫出唯一一條直線',
            onclick: function () { state.showLine = !state.showLine; helpers.playSound('tap'); render(); }
          })
        ]));
        panel.appendChild(el('div', { className: 'formula-card', text: '探索發現：經過兩點的直線只有 1 條，但可有很多條曲線經過這兩點！' }));
        container.appendChild(panel);
      } else if (state.mode === 'geoboard') {
        var box = el('div', { className: 'manip-panel' });
        box.appendChild(el('p', { className: 'manip-tip', text: '依次點選釘點紙上的釘點（3 至 6 個點），最後點回起點（綠色圓點）完成封閉圖形！' }));

        var svgG = svgEl('svg', { viewBox: '0 0 260 260', className: 'geoboard-svg' });
        var stepPx = 48;
        var off = 34;

        if (state.dots.length >= 2) {
          var ptsStr = state.dots.map(function (d) { return (off + d.c * stepPx) + ',' + (off + d.r * stepPx); }).join(' ');
          if (state.closedShape) {
            svgG.appendChild(svgEl('polygon', {
              points: ptsStr,
              fill: '#A7F3D0',
              'fill-opacity': '0.55',
              stroke: '#059669',
              'stroke-width': '4'
            }));
          } else {
            svgG.appendChild(svgEl('polyline', {
              points: ptsStr,
              fill: 'none',
              stroke: '#3B82F6',
              'stroke-width': '4',
              'stroke-linecap': 'round'
            }));
          }
        }

        for (var r = 0; r < 5; r++) {
          for (var c = 0; c < 5; c++) {
            (function (rr, cc) {
              var idx = state.dots.findIndex(function (d) { return d.r === rr && d.c === cc; });
              var isFirst = idx === 0;
              var cx = off + cc * stepPx;
              var cy = off + rr * stepPx;
              var hit = svgEl('circle', {
                cx: cx, cy: cy, r: 16,
                fill: 'transparent',
                style: 'cursor:pointer'
              });
              var dot = svgEl('circle', {
                cx: cx, cy: cy,
                r: idx >= 0 ? 8 : 5.5,
                fill: isFirst ? '#10B981' : (idx > 0 ? '#3B82F6' : '#3D314A'),
                stroke: '#FFFFFF',
                'stroke-width': '2',
                style: 'pointer-events:none'
              });
              hit.addEventListener('click', function () {
                if (state.closedShape) {
                  state.dots = [{ r: rr, c: cc }];
                  state.closedShape = null;
                  helpers.playSound('tap');
                  render();
                  return;
                }
                if (state.dots.length >= 3 && rr === state.dots[0].r && cc === state.dots[0].c) {
                  var names = { 3: '三角形', 4: '四邊形', 5: '五邊形', 6: '六邊形' };
                  var sides = state.dots.length;
                  state.closedShape = names[sides] || (sides + ' 邊形');
                  helpers.playSound('success');
                  helpers.speak('恭喜你！你畫咗一個' + state.closedShape + '！');
                  render();
                  return;
                }
                if (idx === -1 && state.dots.length < 6) {
                  state.dots.push({ r: rr, c: cc });
                  helpers.playSound('pop');
                  render();
                }
              });
              svgG.appendChild(hit);
              svgG.appendChild(dot);
            })(r, c);
          }
        }

        box.appendChild(svgG);

        var actions = el('div', { className: 'manip-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn-fun btn-soft',
            text: '🧽 清除重畫',
            onclick: function () { state.dots = []; state.closedShape = null; helpers.playSound('tap'); render(); }
          }),
          el('button', {
            type: 'button',
            className: 'btn-fun btn-mint',
            text: '🔺 示範三角形',
            onclick: function () {
              state.dots = [{ r: 1, c: 2 }, { r: 3, c: 0 }, { r: 3, c: 4 }];
              state.closedShape = '三角形';
              helpers.playSound('success');
              render();
            }
          }),
          el('button', {
            type: 'button',
            className: 'btn-fun btn-purple',
            text: '⬡ 示範六邊形 (p.94)',
            onclick: function () {
              state.dots = [{ r: 0, c: 2 }, { r: 1, c: 4 }, { r: 3, c: 4 }, { r: 4, c: 2 }, { r: 3, c: 0 }, { r: 1, c: 0 }];
              state.closedShape = '六邊形';
              helpers.playSound('success');
              render();
            }
          })
        ]);
        box.appendChild(actions);

        var geoMsg = state.closedShape
          ? '太棒了！你選出 ' + state.dots.length + ' 點連成咗一個【' + state.closedShape + '】（有 ' + state.dots.length + ' 條直線邊）！'
          : (state.dots.length === 0 ? '點一點任意 3 至 6 粒釘點，試下自己畫平面圖形！' : '已選 ' + state.dots.length + ' 點；選夠 3–6 點後，點回綠色起點閉合圖形！');
        box.appendChild(el('div', { className: 'formula-card', text: geoMsg }));
        container.appendChild(box);
      } else {
        var tPanel = el('div', { className: 'manip-panel' });
        tPanel.appendChild(el('p', { className: 'manip-tip', text: '點選或拖動 7 塊七巧板，試用旋轉按鈕拼出三角形、四邊形或任意創意造型！' }));

        var svgT = svgEl('svg', { viewBox: '0 0 360 220', className: 'tangram-svg' });

        if (state.tangramPreset === 'tri') {
          svgT.innerHTML += '<polygon points="180,45 270,135 90,135" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2" stroke-dasharray="6 4"/>' +
            '<text x="180" y="160" text-anchor="middle" font-size="12" fill="#B45309">試用 4, 5, 6 號拼入大三角形影區！</text>';
        } else if (state.tangramPreset === 'quad') {
          svgT.innerHTML += '<rect x="120" y="65" width="120" height="60" fill="#E0F2FE" stroke="#0284C7" stroke-width="2" stroke-dasharray="6 4"/>' +
            '<text x="180" y="150" text-anchor="middle" font-size="12" fill="#0369A1">試用 4, 5, 6 號拼成長方形（四邊形）！</text>';
        }

        var dragInfo = null;

        state.pieces.forEach(function (p, idx) {
          var g = svgEl('g', {
            transform: 'translate(' + p.x + ',' + p.y + ') rotate(' + p.rot + ' ' + p.cx + ' ' + p.cy + ')',
            style: 'cursor:grab'
          });
          var poly = svgEl('polygon', {
            points: p.pts,
            fill: p.color,
            stroke: state.selectedPiece === idx ? '#DC2626' : '#3D314A',
            'stroke-width': state.selectedPiece === idx ? '3' : '1.5'
          });
          var txt = svgEl('text', {
            x: p.cx,
            y: p.cy + 4,
            'text-anchor': 'middle',
            'font-size': '11',
            'font-weight': 'bold',
            fill: '#1F2937',
            style: 'pointer-events:none'
          });
          txt.textContent = String(p.id);
          g.appendChild(poly);
          g.appendChild(txt);

          g.addEventListener('pointerdown', function (ev) {
            ev.preventDefault();
            state.selectedPiece = idx;
            var rect = svgT.getBoundingClientRect();
            var scaleX = 360 / rect.width;
            var scaleY = 220 / rect.height;
            dragInfo = {
              idx: idx,
              startClientX: ev.clientX,
              startClientY: ev.clientY,
              origX: p.x,
              origY: p.y,
              scaleX: scaleX,
              scaleY: scaleY,
              group: g
            };
            try { g.setPointerCapture(ev.pointerId); } catch (e) {}
            helpers.playSound('tap');
            // update highlight immediately without destroying drag element
            svgT.querySelectorAll('polygon').forEach(function (pl, pi) {
              if (state.tangramPreset !== 'free' && pi === 0) return;
              var pieceIdx = state.tangramPreset !== 'free' ? pi - 1 : pi;
              pl.setAttribute('stroke', pieceIdx === idx ? '#DC2626' : '#3D314A');
              pl.setAttribute('stroke-width', pieceIdx === idx ? '3' : '1.5');
            });
          });

          g.addEventListener('pointermove', function (ev) {
            if (!dragInfo || dragInfo.idx !== idx) return;
            var dx = (ev.clientX - dragInfo.startClientX) * dragInfo.scaleX;
            var dy = (ev.clientY - dragInfo.startClientY) * dragInfo.scaleY;
            p.x = Math.max(-20, Math.min(310, dragInfo.origX + dx));
            p.y = Math.max(-20, Math.min(180, dragInfo.origY + dy));
            g.setAttribute('transform', 'translate(' + p.x + ',' + p.y + ') rotate(' + p.rot + ' ' + p.cx + ' ' + p.cy + ')');
          });

          g.addEventListener('pointerup', function () {
            dragInfo = null;
          });

          svgT.appendChild(g);
        });

        tPanel.appendChild(svgT);

        var curP = state.pieces[state.selectedPiece];
        tPanel.appendChild(el('div', { className: 'manip-actions' }, [
          el('span', { className: 'badge-mini', text: '已選：' + curP.name }),
          el('button', {
            type: 'button',
            className: 'btn-fun btn-purple',
            text: '↻ 旋轉 45°',
            onclick: function () {
              curP.rot = (curP.rot + 45) % 360;
              helpers.playSound('pop');
              render();
            }
          }),
          el('button', {
            type: 'button',
            className: 'btn-fun btn-mint',
            text: '🔺 拼三角形任務',
            onclick: function () {
              state.tangramPreset = 'tri';
              resetTangram();
              state.pieces[3].x = 200; state.pieces[3].y = 70; state.pieces[3].rot = 45;
              state.pieces[4].x = 120; state.pieces[4].y = 50;
              state.pieces[5].x = 100; state.pieces[5].y = 50;
              helpers.playSound('tap');
              render();
            }
          }),
          el('button', {
            type: 'button',
            className: 'btn-fun btn-gold',
            text: '▭ 拼四邊形任務',
            onclick: function () {
              state.tangramPreset = 'quad';
              resetTangram();
              state.pieces[3].x = 170; state.pieces[3].y = 60;
              state.pieces[4].x = 140; state.pieces[4].y = 40;
              state.pieces[5].x = 120; state.pieces[5].y = 40;
              helpers.playSound('tap');
              render();
            }
          }),
          el('button', {
            type: 'button',
            className: 'btn-fun btn-soft',
            text: '🔄 放回原位',
            onclick: function () {
              state.tangramPreset = 'free';
              resetTangram();
              helpers.playSound('tap');
              render();
            }
          })
        ]));
        container.appendChild(tPanel);
      }
    }

    render();
  }

  global.MathBakery.Manipulatives = {
    makeClockSVG: makeClockSVG,
    makeSolidSVG: makeSolidSVG,
    render: function (unitId, container, helpers) {
      var map = {
        u1: renderU1,
        u2: renderU2,
        u3: renderU3,
        u4: renderU4,
        u5: renderU5,
        u6: renderU6,
        u7: renderU7,
        u8: renderU8,
        u9: renderU9
      };
      var fn = map[unitId];
      if (fn) fn(container, helpers);
    }
  };
})(window);
