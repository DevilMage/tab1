/* CD4511 / 74HC4511 — BCD-дешифратор для 7-сегментного дисплея.
   Распиновка DIP-16 (по даташиту / картинке circuits-diy.com):

     Левая сторона (1..8):
       1  B    — вход BCD, вес 2
       2  C    — вход BCD, вес 4
       3  LT   — тест (активный LOW)
       4  BI   — гашение (активный LOW)
       5  LE   — защёлка (0 — прозрачный, 1 — фиксация)
       6  D    — вход BCD, вес 8
       7  A    — вход BCD, вес 1 (младший)
       8  VSS  — земля

     Правая сторона (16..9):
       16 VDD  — питание +5В
       15 f    — сегмент f
       14 g    — сегмент g
       13 a    — сегмент a
       12 b    — сегмент b
       11 c    — сегмент c
       10 d    — сегмент d
       9  e    — сегмент e

   Выходы a..g → сегменты дисплея (через резисторы 220–330 Ом).
   COM дисплея (общий катод) → GND.

   Регистрируется в window.SchematicComponents['cd4511'].
*/
(function () {
  'use strict';

  window.SchematicComponents = window.SchematicComponents || {};

  const BODY_W = 46;
  const BODY_H = 62 * 2.5;
  const PIN_LEN = 8;
  const PIN_W   = 4.8;

  const W = BODY_W + PIN_LEN * 2;
  const H = BODY_H + PIN_LEN * 2;

  // Левая сторона: 1..8
  const LEFT_PINS  = ['b_in','c_in','lt','bi','le','d_in','a_in','gnd'];
  // Правая сторона: 16..9 (сверху вниз)
  const RIGHT_PINS = ['vcc','f','g','a','b','c','d','e'];

  const PIN_PITCH = BODY_H / 8;

  function pinLocalX(side) {
    return side === 'left' ? -W / 2 + PIN_LEN / 2 : W / 2 - PIN_LEN / 2;
  }
  function pinLocalY(idx) {
    return -BODY_H / 2 + PIN_PITCH * (idx + 0.5);
  }

  const PINS = [];
  for (let i = 0; i < 8; i++) {
    PINS.push({
      id: LEFT_PINS[i],
      x: pinLocalX('left'),
      y: pinLocalY(i),
      label: LEFT_PINS[i].toUpperCase(),
      side: 'left',
      number: i + 1
    });
  }
  for (let i = 0; i < 8; i++) {
    PINS.push({
      id: RIGHT_PINS[i],
      x: pinLocalX('right'),
      y: pinLocalY(i),
      label: RIGHT_PINS[i].toUpperCase(),
      side: 'right',
      number: 16 - i
    });
  }

  const PIN_MAP = {};
  for (const p of PINS) PIN_MAP[p.id] = p;

  const SEG_MAP = [
    [1,1,1,1,1,1,0], // 0
    [0,1,1,0,0,0,0], // 1
    [1,1,0,1,1,0,1], // 2
    [1,1,1,1,0,0,1], // 3
    [0,1,1,0,0,1,1], // 4
    [1,0,1,1,0,1,1], // 5
    [1,0,1,1,1,1,1], // 6
    [1,1,1,0,0,0,0], // 7
    [1,1,1,1,1,1,1], // 8
    [1,1,1,1,0,1,1], // 9
    [0,0,0,0,0,0,0],
    [0,0,0,0,0,0,0],
    [0,0,0,0,0,0,0],
    [0,0,0,0,0,0,0],
    [0,0,0,0,0,0,0],
    [0,0,0,0,0,0,0]
  ];

  window.SchematicComponents['cd4511'] = {
    w: W,
    h: H,
    hitPadX: 2,
    hitPadY: 2,

    defaults: {
      type: 'cd4511',
      label: 'CD4511',
      _bcd: 0,
      _latched: 0,
      _blank: false,
      _lampTest: false,
      _outVoltages: null
    },

    pins: PINS,

    updateLogic(sol, getNodeId) {
      const readPin = (pinId) => {
        const n = getNodeId(this, pinId);
        if (n === undefined || n === null) return 0;
        const v = sol[n];
        return (typeof v === 'number' && isFinite(v)) ? v : 0;
      };

      const vA  = readPin('a_in');  // pin 7
      const vB  = readPin('b_in');  // pin 1
      const vC  = readPin('c_in');  // pin 2
      const vD  = readPin('d_in');  // pin 6
      const vLE = readPin('le');    // pin 5
      const vBI = readPin('bi');    // pin 4
      const vLT = readPin('lt');    // pin 3

      const bitA = vA > 2.5 ? 1 : 0;
      const bitB = vB > 2.5 ? 1 : 0;
      const bitC = vC > 2.5 ? 1 : 0;
      const bitD = vD > 2.5 ? 1 : 0;
      const le   = vLE > 2.5 ? 1 : 0;
      const bi   = vBI > 2.5 ? 1 : 0;
      const lt   = vLT > 2.5 ? 1 : 0;

      if (!this._outVoltages) this._outVoltages = [0,0,0,0,0,0,0,0];

      if (!bi) {
        this._blank = true;
        this._outVoltages = [0,0,0,0,0,0,0,0];
        return;
      }
      this._blank = false;

      if (!lt) {
        this._lampTest = true;
        this._outVoltages = [5,5,5,5,5,5,5,5];
        return;
      }
      this._lampTest = false;

      const bcd = (bitD << 3) | (bitC << 2) | (bitB << 1) | bitA;
      this._bcd = bcd;

      if (!le) {
        this._latched = bcd;
      }

      const segs = SEG_MAP[this._latched & 0x0F] || SEG_MAP[0];
      const vcc = 5.0;
      this._outVoltages = segs.map(s => s ? vcc : 0);
    },

    draw(ctx) {
      const hw = BODY_W / 2;
      const hh = BODY_H / 2;

      ctx.save();
      ctx.fillStyle = '#1e1e1e';
      ctx.strokeStyle = '#0a0a0a';
      ctx.lineWidth = 1.2;
      roundRect(ctx, -hw, -hh, BODY_W, BODY_H, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(ctx, -hw + 2, -hh + 2, BODY_W - 4, 8, 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#e8e8e8';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CD4511', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#0a0a0a';
      ctx.beginPath();
      ctx.arc(-hw + 5, -hh + 5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      const ledStartX = -hw + 6;
      const ledY = hh - 4;
      for (let i = 0; i < 7; i++) {
        const v = (this._outVoltages && this._outVoltages[i]) || 0;
        ctx.fillStyle = v > 2.5 ? '#ff3b30' : '#3a3a3c';
        ctx.beginPath();
        ctx.arc(ledStartX + i * 4.2, ledY, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#c0c0c0';
      ctx.strokeStyle = '#777';
      ctx.lineWidth = 0.4;
      for (const p of PINS) {
        const x = p.side === 'left' ? -W / 2 : W / 2 - PIN_LEN;
        const y = p.y - PIN_W / 2;
        ctx.fillRect(x, y, PIN_LEN, PIN_W);
        ctx.strokeRect(x, y, PIN_LEN, PIN_W);
      }
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#bdc3c7';
      ctx.font = '5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const p of PINS) {
        const x = p.side === 'left' ? -hw + 8 : hw - 8;
        ctx.fillText(p.label, x, p.y);
      }
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#95a5a6';
      ctx.font = 'bold 5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (const p of PINS) {
        const x = p.side === 'left' ? -W / 2 + PIN_LEN / 2 : W / 2 - PIN_LEN / 2;
        const y = p.y - PIN_W / 2 - 1.5;
        ctx.fillText(String(p.number), x, y);
      }
      ctx.restore();
    },

    drawLabel(ctx) {
      ctx.save();
      ctx.fillStyle = '#e8e8e8';
      ctx.font = 'bold 8px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(this.label || 'CD4511', 0, H / 2 + 4);
      ctx.restore();
    },

    getPin(id) { return PIN_MAP[id] || null; },

    isOutputPin(pinId) {
      return ['a','b','c','d','e','f','g'].indexOf(pinId) !== -1;
    },

    getOutputVoltage(pinId) {
      const idx = ['a','b','c','d','e','f','g'].indexOf(pinId);
      if (idx === -1) return 0;
      if (!this._outVoltages) return 0;
      return this._outVoltages[idx] || 0;
    }
  };

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y,     x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x,     y + h, rr);
    ctx.arcTo(x,     y + h, x,     y,     rr);
    ctx.arcTo(x,     y,     x + w, y,     rr);
    ctx.closePath();
  }
})();