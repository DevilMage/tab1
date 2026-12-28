/* Светодиод 5 мм (THT) — фотореалистичный компонент для Canvas 2D.
   Регистрируется в window.SchematicComponents под ключом 'led'.

   Выбор типа корпуса (свойство lens, variant, ledType или package, по умолчанию 'tinted'):
     1. 'tinted'   (или 'semi', 1) — полупрозрачный цветной эпоксидный корпус;
     2. 'diffused' (или 'matte', 2) — матовый рассеивающий пластик с плавной тепловой инерцией;
     3. 'clear'    (или 'water-clear', 3) — бесцветная прозрачная колба (Water-Clear Ultra-Bright).

   Также поддерживаются:
     - цвета (color): 'red', 'green', 'blue', 'yellow', 'white', 'orange';
     - яркость (brightness: 0..1, при > 1.35 срабатывает автоматическое перегорание);
     - обратная полярность (reverse: true);
     - принудительное перегорание (burned: true);
     - методы setLens(instance, type), nextLens(instance) и клик по компоненту для смены типа.
*/
(function () {
  'use strict';

  window.SchematicComponents = window.SchematicComponents || {};

  const LENS_TYPES = ['tinted', 'diffused', 'clear'];

  function normalizeLens(raw) {
    if (raw === 1 || raw === '1' || raw === 'semi' || raw === 'default' || raw === 'tinted') return 'tinted';
    if (raw === 2 || raw === '2' || raw === 'matte' || raw === 'diffused') return 'diffused';
    if (raw === 3 || raw === '3' || raw === 'water-clear' || raw === 'transparent' || raw === 'clear') return 'clear';
    return 'tinted';
  }

  const COL = {
    red: {
      body: 'rgba(225, 34, 28, 0.72)', bodyEdge: 'rgba(115, 10, 8, 0.94)', bodyMid: 'rgba(185, 22, 18, 0.78)',
      dieLit: '#ff2e22', core: '#ff8a80', midGlow: '#ff4238', glow: 'rgba(255, 42, 32, 0.96)', rimLit: 'rgba(255, 185, 175, 0.9)',
      skirtOff: 'rgba(165, 22, 18, 0.94)', skirtOn: 'rgba(248, 62, 52, 0.98)',
      diffOffTop: '#c4352f', diffOffMid: '#941c17', diffOffEdge: '#590d0a',
      diffOnCore: '#ff9e94', diffOnMid: '#f44336', diffOnEdge: '#ad1414',
      clearTint: 'rgba(255, 60, 50, 0.52)', caustic: 'rgba(255, 120, 110, 0.65)'
    },
    green: {
      body: 'rgba(32, 188, 72, 0.70)', bodyEdge: 'rgba(12, 88, 32, 0.94)', bodyMid: 'rgba(22, 148, 54, 0.76)',
      dieLit: '#1eff56', core: '#8affaa', midGlow: '#3dff6e', glow: 'rgba(42, 232, 90, 0.96)', rimLit: 'rgba(185, 255, 202, 0.9)',
      skirtOff: 'rgba(20, 118, 46, 0.94)', skirtOn: 'rgba(54, 222, 96, 0.98)',
      diffOffTop: '#32a850', diffOffMid: '#1d7534', diffOffEdge: '#0e451d',
      diffOnCore: '#9effb6', diffOnMid: '#2ecc5b', diffOnEdge: '#12752c',
      clearTint: 'rgba(42, 230, 90, 0.48)', caustic: 'rgba(130, 255, 160, 0.65)'
    },
    blue: {
      body: 'rgba(16, 114, 245, 0.70)', bodyEdge: 'rgba(6, 46, 128, 0.94)', bodyMid: 'rgba(12, 88, 205, 0.76)',
      dieLit: '#1c86ff', core: '#8cc4ff', midGlow: '#3d9bff', glow: 'rgba(28, 134, 255, 0.96)', rimLit: 'rgba(180, 222, 255, 0.92)',
      skirtOff: 'rgba(14, 68, 160, 0.94)', skirtOn: 'rgba(40, 146, 255, 0.98)',
      diffOffTop: '#2678de', diffOffMid: '#154fa1', diffOffEdge: '#092c63',
      diffOnCore: '#abd2ff', diffOnMid: '#2b88ff', diffOnEdge: '#0d4ca8',
      clearTint: 'rgba(32, 138, 255, 0.52)', caustic: 'rgba(120, 185, 255, 0.68)'
    },
    yellow: {
      body: 'rgba(245, 190, 10, 0.73)', bodyEdge: 'rgba(138, 96, 0, 0.94)', bodyMid: 'rgba(205, 154, 6, 0.78)',
      dieLit: '#ffd60a', core: '#fff185', midGlow: '#ffe033', glow: 'rgba(255, 206, 14, 0.96)', rimLit: 'rgba(255, 248, 195, 0.92)',
      skirtOff: 'rgba(165, 118, 4, 0.94)', skirtOn: 'rgba(255, 206, 26, 0.98)',
      diffOffTop: '#deaf22', diffOffMid: '#a87e0a', diffOffEdge: '#6b4d03',
      diffOnCore: '#fff8ad', diffOnMid: '#fdd835', diffOnEdge: '#bd9100',
      clearTint: 'rgba(255, 208, 22, 0.52)', caustic: 'rgba(255, 235, 120, 0.68)'
    },
    white: {
      body: 'rgba(224, 234, 246, 0.56)', bodyEdge: 'rgba(118, 132, 150, 0.90)', bodyMid: 'rgba(186, 198, 214, 0.64)',
      dieLit: '#ffffff', core: '#ffffff', midGlow: '#f2f8ff', glow: 'rgba(225, 242, 255, 0.98)', rimLit: 'rgba(255, 255, 255, 0.98)',
      skirtOff: 'rgba(168, 178, 192, 0.92)', skirtOn: 'rgba(240, 247, 255, 0.98)',
      diffOffTop: '#e2e8f0', diffOffMid: '#b5c0ce', diffOffEdge: '#7d8998',
      diffOnCore: '#ffffff', diffOnMid: '#f4f9ff', diffOnEdge: '#c2d2e6',
      clearTint: 'rgba(235, 246, 255, 0.58)', caustic: 'rgba(255, 255, 255, 0.78)'
    },
    orange: {
      body: 'rgba(245, 120, 12, 0.73)', bodyEdge: 'rgba(135, 56, 2, 0.94)', bodyMid: 'rgba(205, 96, 8, 0.78)',
      dieLit: '#ff8800', core: '#ffc478', midGlow: '#ff9b26', glow: 'rgba(255, 134, 18, 0.96)', rimLit: 'rgba(255, 218, 178, 0.92)',
      skirtOff: 'rgba(162, 74, 8, 0.94)', skirtOn: 'rgba(255, 142, 30, 0.98)',
      diffOffTop: '#e0761e', diffOffMid: '#ab500a', diffOffEdge: '#6b2f03',
      diffOnCore: '#ffd28e', diffOnMid: '#fb8c00', diffOnEdge: '#b54f00',
      clearTint: 'rgba(255, 136, 22, 0.52)', caustic: 'rgba(255, 185, 115, 0.68)'
    }
  };

  function traceDomePath(ctx, cx, cy, r, bottomY) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, 0, false);
    ctx.lineTo(cx + r, bottomY - 1.2);
    ctx.quadraticCurveTo(cx + r, bottomY, cx + r + 1.4, bottomY);
    ctx.lineTo(cx - r - 1.4, bottomY);
    ctx.quadraticCurveTo(cx - r, bottomY, cx - r, bottomY - 1.2);
    ctx.closePath();
  }

  function traceFlangePath(ctx, leftX, rightX, y, h, rLeft) {
    const rr = Math.min(rLeft, (rightX - leftX) / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(leftX + rr, y);
    ctx.lineTo(rightX - 0.8, y);
    ctx.lineTo(rightX, y + 0.8);
    ctx.lineTo(rightX, y + h - 0.8);
    ctx.lineTo(rightX - 0.8, y + h);
    ctx.lineTo(leftX + rr, y + h);
    ctx.arcTo(leftX, y + h, leftX, y + h - rr, rr);
    ctx.lineTo(leftX, y + rr);
    ctx.arcTo(leftX, y, leftX + rr, y, rr);
    ctx.closePath();
  }

  function drawMetallicLeg(ctx, x, y0, y1) {
    const w = 2.7;
    const half = w / 2;

    const grad = ctx.createLinearGradient(x - half, 0, x + half, 0);
    grad.addColorStop(0.0, '#5a5f66');
    grad.addColorStop(0.22, '#cfd6df');
    grad.addColorStop(0.36, '#ffffff');
    grad.addColorStop(0.58, '#a6aeb8');
    grad.addColorStop(0.85, '#686e78');
    grad.addColorStop(1.0, '#4d5259');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - half, y0);
    ctx.lineTo(x + half, y0);
    ctx.lineTo(x + half, y1 - 1.2);
    ctx.lineTo(x + half - 0.5, y1);
    ctx.lineTo(x - half + 0.5, y1);
    ctx.lineTo(x - half, y1 - 1.2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(30, 34, 40, 0.45)';
    ctx.lineWidth = 0.45;
    ctx.stroke();

    const shadowGrad = ctx.createLinearGradient(0, y0, 0, y0 + 5.5);
    shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
    shadowGrad.addColorStop(0.45, 'rgba(0, 0, 0, 0.22)');
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(x - half, y0, w, 5.5);
  }

  function tintAlpha(rgbaStr, alpha) {
    return rgbaStr.replace(/[\d.]+\)$/, (m) => {
      const v = parseFloat(m);
      return (v * alpha).toFixed(3) + ')';
    });
  }

  const W = 40, H = 64;
  const Y0 = -H / 2;

  const DOME_CX = 0, DOME_CY = -14.5, DOME_R = 14.2;
  const SKIRT_Y = 4.2, SKIRT_H = 6.8;
  const FLANGE_LEFT = -(DOME_R + 2.8);
  const FLANGE_RIGHT = DOME_R + 2.8;
  const LEG_X = 6;
  const LEG_Y0 = SKIRT_Y + SKIRT_H;
  const LEG_Y1 = Y0 + H;

  window.SchematicComponents.led = {
    w: W,
    h: H,
    hitPadX: 2,
    hitPadY: 4,

    lensOptions: [
      { id: 'tinted',   label: '1. Полупрозрачный цветной (Tinted)' },
      { id: 'diffused', label: '2. Матовый рассеивающий (Diffused)' },
      { id: 'clear',    label: '3. Бесцветный сверхъяркий (Water-Clear)' }
    ],

    defaults: {
      type: 'led',
      color: 'red',
      lens: 'tinted',
      forwardResistance: 50,
      lit: false,
      brightness: 0,
      reverse: false,
      burned: false
    },

    pins: [
      { id: 'anode',   x: -LEG_X, y: LEG_Y1, label: 'A' },
      { id: 'cathode', x:  LEG_X, y: LEG_Y1, label: 'K' }
    ],

    getLens(instance) {
      if (!instance) return 'tinted';
      const raw = instance.lens ?? instance.variant ?? instance.ledType ?? instance.package;
      return normalizeLens(raw);
    },

    setLens(instance, lensType) {
      const normalized = normalizeLens(lensType);
      if (instance) {
        instance.lens = normalized;
        instance.variant = normalized;
        instance.ledType = normalized;
        instance.package = normalized;
      }
      return normalized;
    },

    nextLens(instance) {
      const current = this.getLens(instance);
      const next = LENS_TYPES[(LENS_TYPES.indexOf(current) + 1) % LENS_TYPES.length];
      return this.setLens(instance, next);
    },

    onClick() {
      window.SchematicComponents.led.nextLens(this);
    },

    draw(ctx) {
      const rawB = this.brightness || 0;
      const isBurned = Boolean(this.burned || rawB > 1.35);
      const targetLit = (!isBurned && this.lit) ? Math.max(0, Math.min(1, rawB)) : 0;

      const rawLens = this.lens ?? this.variant ?? this.ledType ?? this.package;
      const lens = normalizeLens(rawLens);

      if (this._smoothLit === undefined) this._smoothLit = targetLit;
      if (lens === 'diffused') {
        this._smoothLit += (targetLit - this._smoothLit) * 0.25;
        if (Math.abs(targetLit - this._smoothLit) < 0.005) this._smoothLit = targetLit;
      } else {
        this._smoothLit = targetLit;
      }

      const lit = this._smoothLit;
      const c = COL[this.color] || COL.red;

      // 1. Внешнее свечение
      if (lit > 0.005) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        const outerR = DOME_R * (lens === 'clear' ? 2.85 + lit * 0.95 : 2.35 + lit * 0.9);
        const halo = ctx.createRadialGradient(DOME_CX, DOME_CY + 1, 1, DOME_CX, DOME_CY + 1, outerR);
        // Для tinted/clear — насыщенный midGlow без белого ядра; для diffused — как было (core)
        if (lens === 'diffused') {
          halo.addColorStop(0, c.core);
          halo.addColorStop(0.28, c.glow);
          halo.addColorStop(0.65, tintAlpha(c.glow, 0.3 * lit));
          halo.addColorStop(1, 'rgba(0,0,0,0)');
        } else {
          halo.addColorStop(0, c.midGlow);
          halo.addColorStop(0.28, c.midGlow);
          halo.addColorStop(0.65, tintAlpha(c.glow, 0.32 * lit));
          halo.addColorStop(1, 'rgba(0,0,0,0)');
        }
        ctx.globalAlpha = lit;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(DOME_CX, DOME_CY + 1, outerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Металлические выводы (A слева, K справа)
      drawMetallicLeg(ctx, -LEG_X, LEG_Y0 - 0.5, LEG_Y1);
      drawMetallicLeg(ctx,  LEG_X, LEG_Y0 - 0.5, LEG_Y1);

      // 3. Эпоксидный купол
      ctx.save();
      traceDomePath(ctx, DOME_CX, DOME_CY, DOME_R, SKIRT_Y + 0.5);

      if (lens === 'diffused') {
        const offGrad = ctx.createRadialGradient(0, -18, 2, DOME_CX, DOME_CY + 3, DOME_R * 1.38);
        offGrad.addColorStop(0, c.diffOffTop);
        offGrad.addColorStop(0.62, c.diffOffMid);
        offGrad.addColorStop(1, c.diffOffEdge);
        ctx.fillStyle = offGrad;
      } else if (lens === 'clear') {
        const clearGrad = ctx.createLinearGradient(-DOME_R, 0, DOME_R, 0);
        clearGrad.addColorStop(0.0, 'rgba(115, 130, 150, 0.52)');
        clearGrad.addColorStop(0.18, 'rgba(215, 226, 240, 0.22)');
        clearGrad.addColorStop(0.5, 'rgba(185, 200, 220, 0.10)');
        clearGrad.addColorStop(0.76, 'rgba(235, 244, 255, 0.28)');
        clearGrad.addColorStop(0.92, 'rgba(140, 155, 175, 0.45)');
        clearGrad.addColorStop(1.0, 'rgba(95, 110, 130, 0.58)');
        ctx.fillStyle = clearGrad;
      } else {
        const bodyGrad = ctx.createRadialGradient(0, -18, 2, DOME_CX, DOME_CY + 4, DOME_R * 1.35);
        bodyGrad.addColorStop(0.0, c.body);
        bodyGrad.addColorStop(0.68, c.bodyMid);
        bodyGrad.addColorStop(1.0, c.bodyEdge);
        ctx.fillStyle = bodyGrad;
      }
      ctx.fill();

      ctx.save();
      ctx.clip();

      // 3a. Внутренняя арматура
      if (lens === 'diffused') {
        ctx.fillStyle = 'rgba(15, 10, 10, 0.18)';
        ctx.fillRect(-LEG_X - 1.6, -14, 3.3, 19);
        ctx.fillRect(LEG_X - 2.3, -16, 4.6, 21);
      } else {
        ctx.globalAlpha = lens === 'clear' ? 0.94 : 0.76;

        // Левый электрод (Анод)
        const postGrad = ctx.createLinearGradient(-LEG_X - 2, 0, -LEG_X + 2, 0);
        postGrad.addColorStop(0, '#7c848f');
        postGrad.addColorStop(0.45, '#dce2ea');
        postGrad.addColorStop(1, '#68707a');
        ctx.fillStyle = postGrad;

        ctx.beginPath();
        ctx.moveTo(-LEG_X - 1.3, SKIRT_Y + 1);
        ctx.lineTo(-LEG_X + 1.3, SKIRT_Y + 1);
        ctx.lineTo(-LEG_X + 1.3, -4.5);
        ctx.lineTo(-LEG_X + 2.1, -6.0);
        ctx.lineTo(-LEG_X + 2.1, -8.5);
        ctx.lineTo(-LEG_X + 1.3, -10.2);
        ctx.lineTo(-3.0, -13.4);
        ctx.lineTo(-3.0, -16.8);
        ctx.lineTo(-LEG_X - 1.3, -15.8);
        ctx.lineTo(-LEG_X - 1.3, -8.5);
        ctx.lineTo(-LEG_X - 2.0, -7.2);
        ctx.lineTo(-LEG_X - 2.0, -5.8);
        ctx.lineTo(-LEG_X - 1.3, -4.5);
        ctx.closePath();
        ctx.fill();

        // Правый электрод (Катод)
        const anvilGrad = ctx.createLinearGradient(-2, 0, LEG_X + 2, 0);
        anvilGrad.addColorStop(0, '#8d95a0');
        anvilGrad.addColorStop(0.35, '#e8eef5');
        anvilGrad.addColorStop(0.7, '#b0b8c4');
        anvilGrad.addColorStop(1, '#646c76');
        ctx.fillStyle = anvilGrad;

        ctx.beginPath();
        ctx.moveTo(LEG_X - 1.3, SKIRT_Y + 1);
        ctx.lineTo(LEG_X + 1.3, SKIRT_Y + 1);
        ctx.lineTo(LEG_X + 1.3, -4.5);
        ctx.lineTo(LEG_X + 2.0, -5.8);
        ctx.lineTo(LEG_X + 2.0, -7.2);
        ctx.lineTo(LEG_X + 1.3, -8.5);
        ctx.lineTo(LEG_X + 1.3, -11.0);
        ctx.lineTo(5.5, -14.0);
        ctx.lineTo(5.5, -17.9);
        ctx.lineTo(3.5, -15.4);
        ctx.lineTo(-0.8, -15.4);
        ctx.lineTo(-2.1, -17.9);
        ctx.lineTo(-2.1, -13.5);
        ctx.lineTo(LEG_X - 1.3, -10.8);
        ctx.lineTo(LEG_X - 1.3, -8.5);
        ctx.lineTo(LEG_X - 2.1, -7.2);
        ctx.lineTo(LEG_X - 2.1, -5.8);
        ctx.lineTo(LEG_X - 1.3, -4.5);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(-1.8, -17.5);
        ctx.lineTo(-0.7, -15.6);
        ctx.lineTo(3.4, -15.6);
        ctx.lineTo(5.2, -17.5);
        ctx.stroke();

        // Полупроводниковый кристалл и золотой контактный волосок
        if (!isBurned) {
          ctx.fillStyle = lit > 0 ? c.midGlow : '#2d323a';
          ctx.fillRect(0.3, -16.6, 2.3, 1.3);

          ctx.fillStyle = '#c89d3c';
          ctx.fillRect(0.2, -15.4, 2.5, 0.4);

          ctx.strokeStyle = lit > 0 ? c.midGlow : 'rgba(235, 190, 75, 0.95)';
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(1.4, -16.4);
          ctx.quadraticCurveTo(-0.8, -21.0, -3.3, -15.5);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // 3b. Эффект перегорания
      if (isBurned) {
        ctx.fillStyle = '#0d0d0d';
        ctx.beginPath();
        ctx.arc(1.4, -15.8, 2.7, 0, Math.PI * 2);
        ctx.fill();

        if (lens !== 'diffused') {
          ctx.strokeStyle = '#8c6b1c';
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(-3.3, -15.5);
          ctx.lineTo(-1.6, -18.8);
          ctx.stroke();
        }

        const soot = ctx.createRadialGradient(1.4, -16.2, 1, 0, -18, DOME_R);
        soot.addColorStop(0, 'rgba(12, 12, 12, 0.9)');
        soot.addColorStop(0.5, 'rgba(22, 19, 17, 0.62)');
        soot.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
        ctx.fillStyle = soot;
        ctx.fillRect(-DOME_R - 2, DOME_CY - DOME_R - 2, DOME_R * 2 + 4, DOME_R * 2 + 12);
      }

      // 3c. Свечение внутри купола + оптическая каустика
      if (lit > 0.005) {
        if (lens === 'diffused') {
          const onGrad = ctx.createRadialGradient(DOME_CX, -14.5, 2, DOME_CX, DOME_CY + 3, DOME_R * 1.25);
          onGrad.addColorStop(0, c.diffOnCore);
          onGrad.addColorStop(0.55, c.diffOnMid);
          onGrad.addColorStop(1, c.diffOnEdge);
          ctx.globalAlpha = lit;
          ctx.fillStyle = onGrad;
          ctx.fillRect(-DOME_R - 2, DOME_CY - DOME_R - 2, DOME_R * 2 + 4, DOME_R * 2 + 12);
          ctx.globalAlpha = 1;
        } else {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';

          const lensGlow = ctx.createRadialGradient(1.2, -16.0, 0.8, DOME_CX, DOME_CY - 1, DOME_R * 1.28);
          lensGlow.addColorStop(0, c.midGlow);
          lensGlow.addColorStop(0.28, c.midGlow);
          lensGlow.addColorStop(0.75, lens === 'clear' ? c.clearTint : tintAlpha(c.glow, 0.55));
          lensGlow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = lens === 'clear' ? lit : 0.55 + lit * 0.45;
          ctx.fillStyle = lensGlow;
          ctx.fillRect(-DOME_R - 2, DOME_CY - DOME_R - 2, DOME_R * 2 + 4, DOME_R * 2 + 10);

          const causticGrad = ctx.createLinearGradient(0, SKIRT_Y - 4, 0, SKIRT_Y + 1);
          causticGrad.addColorStop(0, 'rgba(0,0,0,0)');
          causticGrad.addColorStop(1, c.caustic);
          ctx.globalAlpha = lit * 0.85;
          ctx.fillStyle = causticGrad;
          ctx.fillRect(-DOME_R, SKIRT_Y - 4, DOME_R * 2, 5);

          ctx.restore();
        }
      }

      // 3d. Оптический контур толщины стенок
      if (lens !== 'diffused') {
        ctx.strokeStyle = lit > 0 ? (lens === 'clear' ? c.midGlow : c.rimLit) : 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1.4;
        traceDomePath(ctx, DOME_CX, DOME_CY, DOME_R - 1.3, SKIRT_Y - 0.6);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(DOME_R - 2.6, -13, 0.9, 15);
      }

      ctx.restore();

      // Внешний контур купола
      traceDomePath(ctx, DOME_CX, DOME_CY, DOME_R, SKIRT_Y + 0.5);
      ctx.strokeStyle = lens === 'clear' ? 'rgba(78, 92, 110, 0.85)' : 'rgba(20, 24, 28, 0.82)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();

      // 4. Нижний фланец
      ctx.save();
      traceFlangePath(ctx, FLANGE_LEFT, FLANGE_RIGHT, SKIRT_Y, SKIRT_H, 2.2);

      if (isBurned) {
        ctx.fillStyle = '#362a2a';
      } else if (lens === 'clear') {
        const clearSkirt = ctx.createLinearGradient(FLANGE_LEFT, 0, FLANGE_RIGHT, 0);
        clearSkirt.addColorStop(0.0, 'rgba(130, 145, 165, 0.68)');
        clearSkirt.addColorStop(0.25, lit > 0.1 ? c.clearTint : 'rgba(215, 226, 240, 0.58)');
        clearSkirt.addColorStop(0.75, lit > 0.1 ? c.clearTint : 'rgba(195, 208, 224, 0.52)');
        clearSkirt.addColorStop(1.0, 'rgba(115, 130, 150, 0.72)');
        ctx.fillStyle = clearSkirt;
      } else if (lens === 'diffused') {
        const diffSkirt = ctx.createLinearGradient(FLANGE_LEFT, 0, FLANGE_RIGHT, 0);
        const base = lit > 0.1 ? c.skirtOn : c.skirtOff;
        diffSkirt.addColorStop(0.0, c.diffOffEdge);
        diffSkirt.addColorStop(0.3, base);
        diffSkirt.addColorStop(0.85, base);
        diffSkirt.addColorStop(1.0, c.diffOffEdge);
        ctx.fillStyle = diffSkirt;
      } else {
        const skirtGrad = ctx.createLinearGradient(FLANGE_LEFT, 0, FLANGE_RIGHT, 0);
        const baseSkirt = lit > 0 ? c.skirtOn : c.skirtOff;
        skirtGrad.addColorStop(0.0, c.bodyEdge);
        skirtGrad.addColorStop(0.22, baseSkirt);
        skirtGrad.addColorStop(0.55, lit > 0 ? c.midGlow : baseSkirt);
        skirtGrad.addColorStop(0.88, baseSkirt);
        skirtGrad.addColorStop(1.0, c.bodyEdge);
        ctx.fillStyle = skirtGrad;
      }
      ctx.fill();

      if (!isBurned) {
        ctx.strokeStyle = lit > 0 ? c.rimLit : (lens === 'diffused' ? 'rgba(255, 255, 255, 0.25)' : 'rgba(255, 255, 255, 0.52)');
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(FLANGE_LEFT + 1.8, SKIRT_Y + 0.85);
        ctx.lineTo(FLANGE_RIGHT - 0.8, SKIRT_Y + 0.85);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(FLANGE_LEFT + 1.8, SKIRT_Y + SKIRT_H - 0.7);
      ctx.lineTo(FLANGE_RIGHT - 0.8, SKIRT_Y + SKIRT_H - 0.7);
      ctx.stroke();

      traceFlangePath(ctx, FLANGE_LEFT, FLANGE_RIGHT, SKIRT_Y, SKIRT_H, 2.2);
      ctx.strokeStyle = lens === 'clear' ? 'rgba(78, 92, 110, 0.88)' : 'rgba(20, 24, 28, 0.85)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.fillStyle = 'rgba(10, 14, 18, 0.42)';
      ctx.fillRect(FLANGE_RIGHT - 1.5, SKIRT_Y + 0.5, 1.5, SKIRT_H - 1.0);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(FLANGE_RIGHT - 1.5, SKIRT_Y + 0.8);
      ctx.lineTo(FLANGE_RIGHT - 1.5, SKIRT_Y + SKIRT_H - 0.8);
      ctx.stroke();
      ctx.restore();

      // 5. Индикаторы сверху
      if (isBurned) {
        ctx.save();
        ctx.strokeStyle = 'rgba(145, 150, 158, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-2, DOME_CY - DOME_R - 2);
        ctx.quadraticCurveTo(-6, DOME_CY - DOME_R - 7, -1, DOME_CY - DOME_R - 11);
        ctx.stroke();
        ctx.restore();
      } else if (this.reverse) {
        ctx.save();
        ctx.fillStyle = '#d93025';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 2;
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText('✕', DOME_CX, DOME_CY - DOME_R - 7);
        ctx.fillText('✕', DOME_CX, DOME_CY - DOME_R - 7);
        ctx.restore();
      }
    }
  };
})();
