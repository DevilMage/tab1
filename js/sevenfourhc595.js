/* 74HC595 — 8-битный сдвиговый регистр с защёлкой (DIP-16).

   ★ Распиновка (как на принципиальной схеме / даташите):
     Слева (1..8):  Q1, Q2, Q3, Q4, Q5, Q6, Q7, GND
     Справа (16..9): VCC, Q0, DS, OE, ST_CP, SH_CP, MR, Q7'

   Внутренние id:
     qa = Q0 (выход 0, пин 15)
     qb = Q1 (пин 1)
     qc = Q2 (пин 2)
     qd = Q3 (пин 3)
     qe = Q4 (пин 4)
     qf = Q5 (пин 5)
     qg = Q6 (пин 6)
     qh = Q7 (пин 7)
     ds, srclk (SH_CP), rclk (ST_CP), oe, srclr (MR), qhp (Q7')
     vcc, gnd

   Высота корпуса в 2.5 раза длиннее ширины.
   Надпись «74HC595» вертикально по центру.
   Ножки в 2 раза толще, номера расположены над ножками.
*/
(function () {
  'use strict';

  window.SchematicComponents = window.SchematicComponents || {};

  // ============================================================
  //  ГЕОМЕТРИЯ
  // ============================================================
  const BODY_W = 46;
  const BODY_H = 62 * 2.5;        // 155
  const PIN_LEN = 8;
  const PIN_W   = 2.4 * 2;        // 4.8

  const W = BODY_W + PIN_LEN * 2;
  const H = BODY_H + PIN_LEN * 2;

  // ★ Слева сверху вниз: Q1..Q7, GND
  const LEFT_PINS  = ['qb','qc','qd','qe','qf','qg','qh','gnd'];
  // ★ Справа сверху вниз: VCC, Q0, DS, OE, ST_CP(RCLK), SH_CP(SRCLK), MR(SRCLR), Q7'
  const RIGHT_PINS = ['vcc','qa','ds','oe','rclk','srclk','srclr','qhp'];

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

  const OUT_PINS = ['qa','qb','qc','qd','qe','qf','qg','qh'];

  // ============================================================
  //  КОМПОНЕНТ
  // ============================================================
  window.SchematicComponents['74hc595'] = {
    w: W,
    h: H,
    hitPadX: 2,
    hitPadY: 2,

    defaults: {
      type: '74hc595',
      label: '74HC595',
      _reg: 0,
      _latch: 0,
      _prevSrclk: 0,
      _prevRclk: 0,
      _outVoltages: [0,0,0,0,0,0,0,0],
      _inVoltages: {}
    },

    pins: PINS,

    updateLogic(sol, getNodeId) {
      const nDs    = getNodeId(this, 'ds');
      const nSrclk = getNodeId(this, 'srclk');
      const nRclk  = getNodeId(this, 'rclk');
      const nSrclr = getNodeId(this, 'srclr');
      const nOe    = getNodeId(this, 'oe');

      const vDs    = sol[nDs]    || 0;
      const vSrclk = sol[nSrclk] || 0;
      const vRclk  = sol[nRclk]  || 0;
      const vSrclr = sol[nSrclr] || 0;
      const vOe    = sol[nOe]    || 0;

      const ds    = vDs    > 2.5 ? 1 : 0;
      const srclk = vSrclk > 2.5 ? 1 : 0;
      const rclk  = vRclk  > 2.5 ? 1 : 0;
      const srclr = vSrclr > 2.5 ? 1 : 0;
      const oe    = vOe    > 2.5 ? 1 : 0;

      if (!srclr) this._reg = 0;

      if (srclk && !this._prevSrclk) {
        this._reg = ((this._reg << 1) | ds) & 0xFF;
      }
      this._prevSrclk = srclk;

      if (rclk && !this._prevRclk) {
        this._latch = this._reg;
      }
      this._prevRclk = rclk;

      const enabled = !oe;
      const vcc = 5.0;
      for (let i = 0; i < 8; i++) {
        const bit = (this._latch >> i) & 1;
        this._outVoltages[i] = (enabled && bit) ? vcc : 0;
      }

      this._qhp = ((this._reg >> 7) & 1) ? vcc : 0;
    },

    draw(ctx) {
      const hw = BODY_W / 2;
      const hh = BODY_H / 2;

      // Корпус
      ctx.save();
      ctx.fillStyle = '#1e1e1e';
      ctx.strokeStyle = '#0a0a0a';
      ctx.lineWidth = 1.2;
      roundRect(ctx, -hw, -hh, BODY_W, BODY_H, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Светлая полоса сверху
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(ctx, -hw + 2, -hh + 2, BODY_W - 4, 8, 2);
      ctx.fill();
      ctx.restore();

      // Надпись «74HC595» вертикально, по центру
      ctx.save();
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#e8e8e8';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('74HC595', 0, 0);
      ctx.restore();

      // Ключ (кружок слева сверху)
      ctx.save();
      ctx.fillStyle = '#0a0a0a';
      ctx.beginPath();
      ctx.arc(-hw + 5, -hh + 5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Индикация защёлки (8 светодиодов)
      ctx.save();
      const ledStartX = -hw + 6;
      const ledY = hh - 10;
      for (let i = 0; i < 8; i++) {
        const bit = (this._latch >> i) & 1;
        ctx.fillStyle = bit ? '#ff3b30' : '#3a3a3c';
        ctx.beginPath();
        ctx.arc(ledStartX + i * 4.2, ledY, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Ножки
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

      // Подписи выводов внутри корпуса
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

      // Номера выводов — НАД ножками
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
      ctx.fillText(this.label || '74HC595', 0, H / 2 + 4);
      ctx.restore();
    },

    getPin(id) { return PIN_MAP[id] || null; },

    isOutputPin(pinId) {
      return OUT_PINS.indexOf(pinId) !== -1 || pinId === 'qhp';
    },

    getOutputVoltage(pinId) {
      if (pinId === 'qhp') return this._qhp || 0;
      const idx = OUT_PINS.indexOf(pinId);
      if (idx === -1) return 0;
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