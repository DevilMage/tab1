/* Гальванометр — стрелочный измеритель (двухсторонняя шкала, ноль по центру).
   Регистрируется в window.SchematicComponents под ключом 'galvanometer'.

   Внешний вид:
     - корпус: зелёный низ + светлая верхняя панель;
     - белое окно шкалы: −30 … 0 … +30;
     - красная стрелка, в покое строго вертикально (0);
     - буква «G» под шкалой;
     - РОВНО 2 клеммы снизу: слева чёрная «−», справа красная «+»;
     - серые винты и лишние «плюсы» на корпусе убраны.

   Свойства:
     - mode: 'current' | 'voltage'
     - range: предел измерения (А или В) — соответствует ±30 на шкале
     - resistance: внутреннее сопротивление (Ом)
     - needle: отклонение -1..+1 (0 — по центру)
*/
(function () {
  'use strict';

  window.SchematicComponents = window.SchematicComponents || {};

  const COL = {
    bodyGreen:    '#8bc34a',
    bodyGreenEd:  '#5a8a2a',
    bodyTop:      '#e8e8e8',
    bodyTopEd:    '#b0b0b0',
    face:         '#f4f1e8',
    faceEdge:     '#b8b0a0',
    scaleArc:     '#2a2a2a',
    scaleTick:    '#2a2a2a',
    needle:       '#d32f2f',
    needlePivot:  '#1a1a1a',
    letterG:      '#1a1a1a',
    terminalRed:  '#d32f2f',
    terminalRedEd:'#8a1a1a',
    terminalBlk:  '#2a2a2a',
    terminalBlkEd:'#000000',
    label:        '#2a2a2a'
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

  const W = 90, H = 110;
  const X0 = -W / 2;
  const Y0 = -H / 2;

  // Граница: верх — светлая панель, низ — зелёная панель с клеммами
  const SPLIT_Y = Y0 + H * 0.72;

  // РОВНО ДВЕ клеммы
  const TERM_Y   = SPLIT_Y + 16;
  const TERM_R   = 7;
  const LEFT_X   = X0 + 24;          // чёрная «−»
  const RIGHT_X  = X0 + W - 24;      // красная «+»
  const PIN_Y    = TERM_Y + TERM_R;  // пины — нижняя кромка клемм

  // Геометрия шкалы
  const SCALE_CX  = 0;
  const SCALE_CY  = Y0 + H * 0.50;
  const SCALE_R   = 30;
  const ARC_START = -50; // градусы от вертикали (влево)
  const ARC_END   =  50; // градусы от вертикали (вправо)

  function drawTerminal(ctx, cx, cy, isRed) {
    ctx.save();
    ctx.fillStyle   = isRed ? COL.terminalRed   : COL.terminalBlk;
    ctx.strokeStyle = isRed ? COL.terminalRedEd : COL.terminalBlkEd;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, TERM_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // блик
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(cx - 2.2, cy - 2.2, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // тёмный центр
    ctx.fillStyle = isRed ? '#7a1010' : '#111';
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawScale(ctx) {
    const cx = SCALE_CX, cy = SCALE_CY, r = SCALE_R;

    // дуга
    ctx.strokeStyle = COL.scaleArc;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    const a0 = (-90 + ARC_START) * Math.PI / 180;
    const a1 = (-90 + ARC_END)   * Math.PI / 180;
    ctx.arc(cx, cy, r, a0, a1);
    ctx.stroke();

    // деления: 60 малых (по 1 ед.), крупные каждые 10 ед.
    const TOTAL_TICKS = 60; // -30 .. +30
    for (let i = 0; i <= TOTAL_TICKS; i++) {
      const t = i / TOTAL_TICKS;
      const angDeg = ARC_START + (ARC_END - ARC_START) * t;
      const ang = (-90 + angDeg) * Math.PI / 180;

      const unitVal = -30 + i;
      const isMajor = (unitVal % 10 === 0);
      const isMid   = (unitVal % 5 === 0) && !isMajor;

      const len  = isMajor ? 7 : isMid ? 5 : 3;
      const rIn  = r - len;
      const rOut = r;

      ctx.strokeStyle = COL.scaleTick;
      ctx.lineWidth = isMajor ? 1.4 : 0.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rIn,  cy + Math.sin(ang) * rIn);
      ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
      ctx.stroke();
    }

    // подписи чисел
    ctx.fillStyle = COL.label;
    ctx.font = 'bold 7px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let v = -30; v <= 30; v += 10) {
      const t = (v + 30) / 60;
      const angDeg = ARC_START + (ARC_END - ARC_START) * t;
      const ang = (-90 + angDeg) * Math.PI / 180;
      const rLabel = r + 8;
      const lx = cx + Math.cos(ang) * rLabel;
      const ly = cy + Math.sin(ang) * rLabel;
      ctx.fillText(String(v), lx, ly);
    }

    // буква G
    ctx.fillStyle = COL.letterG;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('G', cx, cy + 18);
  }

  function drawNeedle(ctx, frac) {
    const cx = SCALE_CX, cy = SCALE_CY;
    const f = Math.max(-1, Math.min(1, frac || 0));
    const angDeg = (ARC_END - ARC_START) / 2 * f;   // -50..+50
    const ang = (-90 + angDeg) * Math.PI / 180;
    const len = SCALE_R - 2;

    ctx.save();
    ctx.strokeStyle = COL.needle;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
    ctx.stroke();
    ctx.restore();

    // ось
    ctx.fillStyle = COL.needlePivot;
    ctx.beginPath();
    ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  window.SchematicComponents.galvanometer = {
    w: W,
    h: H,

    hitPadX: 2,
    hitPadY: 4,

    defaults: {
      type: 'galvanometer',
      mode: 'current',
      range: 0.001,
      resistance: 100,
      needle: 0
    },

    // РОВНО ДВА ПИНА: слева «−» (чёрная клемма), справа «+» (красная клемма)
    pins: [
      { id: 'neg', x: LEFT_X,  y: PIN_Y, label: '−' },
      { id: 'pos', x: RIGHT_X, y: PIN_Y, label: '+' }
    ],

    setNeedle(frac) {
      if (typeof frac !== 'number' || isNaN(frac)) frac = 0;
      this._needle = Math.max(-1, Math.min(1, frac));
    },

    draw(ctx) {
      const x0 = X0, y0 = Y0;

      // корпус
      ctx.fillStyle = COL.bodyGreen;
      ctx.strokeStyle = COL.bodyGreenEd;
      ctx.lineWidth = 1.2;
      roundRect(ctx, x0, y0, W, H, 8);
      ctx.fill();
      ctx.stroke();

      // светлая верхняя панель
      const topH = SPLIT_Y - y0;
      ctx.fillStyle = COL.bodyTop;
      ctx.strokeStyle = COL.bodyTopEd;
      ctx.lineWidth = 1;
      roundRect(ctx, x0 + 2, y0 + 2, W - 4, topH - 4, 6);
      ctx.fill();
      ctx.stroke();

      // окно шкалы
      const facePad = 6;
      const faceX = x0 + facePad;
      const faceY = y0 + facePad;
      const faceW = W - facePad * 2;
      const faceH = topH - facePad * 2;
      ctx.fillStyle = COL.face;
      ctx.strokeStyle = COL.faceEdge;
      ctx.lineWidth = 1;
      roundRect(ctx, faceX, faceY, faceW, faceH, 4);
      ctx.fill();
      ctx.stroke();

      // шкала
      drawScale(ctx);

      // стрелка
      const needleFrac = (typeof this._needle === 'number') ? this._needle : 0;
      drawNeedle(ctx, needleFrac);

      // ДВЕ клеммы: слева «−» (чёрная), справа «+» (красная)
      drawTerminal(ctx, LEFT_X,  TERM_Y, false);
      drawTerminal(ctx, RIGHT_X, TERM_Y, true);

      // подписи «−» и «+» под клеммами
      ctx.fillStyle = COL.label;
      ctx.font = 'bold 7px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('−', LEFT_X,  TERM_Y + TERM_R + 7);
      ctx.fillText('+', RIGHT_X, TERM_Y + TERM_R + 7);
    }
  };
})();