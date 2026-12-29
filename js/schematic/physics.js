/* Физика компонентов: свечение лампы/LED, обновление 7-сегментного
   дисплея, детекторы перегорания, мультиметр, гальванометр,
   обновление pinStates Arduino, логика 74HC595 и CD4511.

   ★ Два прохода решателя:
     1-й — узнать напряжения на входах 74HC595/CD4511 и обновить логику;
     2-й — с новыми выходными напряжениями → корректный расчёт схемы.

   ★ Для схем с 74HC595 или CD4511 кэш НЕ блокирует пересчёт.

   Публичный API:
     computeLit(ctx)              — обновить физику всех компонентов
     clearAllSevenSegments(ctx)   — погасить все 7-сегментные дисплеи
     updateSevenSegmentsFromSolution(ctx, sol, getNodeId)
     updateShiftRegisters(ctx, sol, getNodeId)
     updateDecoders(ctx, sol, getNodeId)
     resetAllPhysics(ctx)

   Регистрируется в window.SchematicApp.physics.
*/
(function () {
  'use strict';

  window.SchematicApp = window.SchematicApp || {};

  const Solver  = window.SchematicApp.solver;
  const Netlist = window.SchematicApp.netlist;
  const Fmt     = window.SchematicApp.format;
  const Snd     = window.SchematicApp.audio;

  function isResistorLike(c) {
    return c.type === 'resistor' || c.type === 'potentiometer';
  }

  // ---------------------------------------------------------------------------
  //  7-сегментный дисплей
  // ---------------------------------------------------------------------------
  function updateSevenSegmentsFromSolution(ctx, sol, getNodeId) {
    const { components, getSpec, Geo, Const } = ctx;

    let hasSevenSeg = false;
    for (const c of components) {
      if (c.type === 'sevensegment') { hasSevenSeg = true; break; }
    }
    if (!hasSevenSeg) return;

    const segIds = ['a','b','c','d','e','f','g','dp'];
    const VTH   = Const.SEG_VTH;
    const VFULL = Const.SEG_VFULL;

    for (const seg of components) {
      if (seg.type !== 'sevensegment') continue;

      if (!seg.segments) seg.segments = { a:0, b:0, c:0, d:0, e:0, f:0, g:0, dp:0 };
      for (const id of segIds) seg.segments[id] = 0;

      const nCom = getNodeId(seg, 'com');
      if (sol[nCom] === undefined) continue;
      if (!Netlist.isPinConnected(components, seg, 'com', Geo, getSpec)) continue;

      const vCom = sol[nCom];

      for (const id of segIds) {
        const nSeg = getNodeId(seg, id);
        if (sol[nSeg] === undefined) continue;
        if (!Netlist.isPinConnected(components, seg, id, Geo, getSpec)) continue;

        const vSeg = sol[nSeg];

        let vDiff;
        if (seg.commonType === 'anode') {
          vDiff = vCom - vSeg;
        } else {
          vDiff = vSeg - vCom;
        }

        if (vDiff <= VTH) continue;

        let k = (vDiff - VTH) / (VFULL - VTH);
        if (k < 0) k = 0;
        if (k > 1) k = 1;
        seg.segments[id] = k;
      }
    }
  }

  function clearAllSevenSegments(ctx) {
    const { components } = ctx;
    for (const c of components) {
      if (c.type !== 'sevensegment') continue;
      if (!c.segments) c.segments = { a:0, b:0, c:0, d:0, e:0, f:0, g:0, dp:0 };
      for (const id of ['a','b','c','d','e','f','g','dp']) {
        c.segments[id] = 0;
      }
    }
  }

  // ---------------------------------------------------------------------------
  //  Логика 74HC595
  // ---------------------------------------------------------------------------
  function updateShiftRegisters(ctx, sol, getNodeId) {
    const { components, getSpec } = ctx;
    for (const c of components) {
      if (c.type !== '74hc595') continue;
      const spec = getSpec(c);
      if (spec && typeof spec.updateLogic === 'function') {
        spec.updateLogic.call(c, sol, getNodeId);
      }
    }
  }

  // ---------------------------------------------------------------------------
  //  Логика CD4511 (BCD-дешифратор)
  // ---------------------------------------------------------------------------
  function updateDecoders(ctx, sol, getNodeId) {
    const { components, getSpec } = ctx;
    for (const c of components) {
      if (c.type !== 'cd4511') continue;
      const spec = getSpec(c);
      if (spec && typeof spec.updateLogic === 'function') {
        spec.updateLogic.call(c, sol, getNodeId);
      }
    }
  }

  // ---------------------------------------------------------------------------
  //  Сброс физики
  // ---------------------------------------------------------------------------
  function resetAllPhysics(ctx) {
    const { components, getSpec } = ctx;
    for (const c of components) {
      if (c.type === 'lamp' && !c.burned) { c.lit = false; c.brightness = 0; }
      if (c.type === 'multimeter') c.display = '— — —';
      if (c.type === 'led') { c.lit = false; c.reverse = false; c.brightness = 0; }
      if (isResistorLike(c)) c.dissipatedPower = 0;
      if (c.type === 'galvanometer') {
        c._needle = 0;
        const spec = getSpec(c);
        if (spec && typeof spec.setNeedle === 'function') spec.setNeedle(0);
      }
      if (c.type === 'sevensegment') {
        if (!c.segments) c.segments = { a:0, b:0, c:0, d:0, e:0, f:0, g:0, dp:0 };
        for (const id of ['a','b','c','d','e','f','g','dp']) {
          c.segments[id] = 0;
        }
      }
      if (c.type === '74hc595') {
        c._outVoltages = [0,0,0,0,0,0,0,0];
        c._qhp = 0;
        c._reg = 0;
        c._latch = 0;
        c._prevSrclk = 0;
        c._prevRclk = 0;
      }
      if (c.type === 'cd4511') {
        c._bcd = 0;
        c._latched = 0;
        c._blank = false;
        c._lampTest = false;
        c._outVoltages = [0,0,0,0,0,0,0,0];
      }
      if (c.type === 'mosfet') {
        c._Vg = 0; c._Vs = 0; c.Vgs = 0; c.Vds = 0;
        c.Rds = 1e9; c.Ids = 0; c.dissipatedPower = 0;
      }
    }
  }

  // ---------------------------------------------------------------------------
  //  Главная функция
  // ---------------------------------------------------------------------------
  function computeLit(ctx) {
    const { components, getSpec, Geo, Const, simulateMode } = ctx;

    // ---- Моделирование выключено ----
    if (!simulateMode) {
      resetAllPhysics(ctx);
      ctx.lastCircuitKey.value = '';
      return;
    }

    // ★ Есть ли 74HC595 / CD4511? Если да — пропускаем кэш
    let has595 = false;
    let has4511 = false;
    for (const c of components) {
      if (c.type === '74hc595') has595 = true;
      if (c.type === 'cd4511')  has4511 = true;
    }

    // ---- Кэш по «ключу схемы» (только если нет 595/4511) ----
    const now = performance.now();
    const circuitKey = ctx.getCircuitKey();
    if (!has595 && !has4511 &&
        circuitKey === ctx.lastCircuitKey.value &&
        now - ctx.lastCircuitKey.time < Const.CIRCUIT_MIN_INTERVAL) {
      return;
    }
    ctx.lastCircuitKey.value = circuitKey;
    ctx.lastCircuitKey.time  = now;

    for (const c of components) {
      if (c.type === 'mosfet') { c._Vg = 0; c._Vs = 0; }
    }

    for (const c of components) {
      if (c.type === 'lamp' && !c.burned) { c.lit = false; c.brightness = 0; }
      if (c.type === 'multimeter') c.display = '— — —';
      if (c.type === 'led') { c.lit = false; c.reverse = false; c.brightness = 0; }
      if (isResistorLike(c)) c.dissipatedPower = 0;
      if (c.type === 'galvanometer') {
        c._needle = 0;
        const spec = getSpec(c);
        if (spec && typeof spec.setNeedle === 'function') spec.setNeedle(0);
      }
    }

    // ============================================================
    //  ★ ДВА ПРОХОДА РЕШАТЕЛЯ ДЛЯ 74HC595 / CD4511
    // ============================================================

    // 1-й проход
    let result = Solver.solveCircuit(ctx);

    if (result) {
      try {
        updateShiftRegisters(ctx, result.sol, result.getNodeId);
        updateDecoders(ctx, result.sol, result.getNodeId);
      } catch (e) {
        // ★ Было: /* ignore */
        console.error('[physics] updateShiftRegisters/updateDecoders error:', e);
      }
    }

    // 2-й проход
    result = Solver.solveCircuit(ctx);

    if (!result) {
      for (const mm of components) {
        if (mm.type === 'multimeter' && mm.mode === 'resistance') {
          const R = Solver.measureResistance(ctx, mm);
          mm.display = Fmt.resistance(R);
        }
      }
      clearAllSevenSegments(ctx);
      return;
    }

    const { sol, getNodeId } = result;

    try {
      updateSevenSegmentsFromSolution(ctx, sol, getNodeId);
    } catch (e) {
      // ★ Было: /* ignore */
      console.error('[physics] updateSevenSegmentsFromSolution error:', e);
    }

    // ---- Напряжения на пинах Arduino ----
    const arduinoNow = components.find(c => c.type === 'arduino');
    if (arduinoNow && arduinoNow.pinStates) {
      for (const pinId in arduinoNow.pinStates) {
        const st = arduinoNow.pinStates[pinId];
        const n = getNodeId(arduinoNow, pinId);
        if (sol[n] !== undefined) st.voltage = sol[n];
      }
    }
    if (arduinoNow) {
      if (!arduinoNow.powerVoltages) arduinoNow.powerVoltages = {};
      const POWER_IDS = ['v5','v33','vin','gnd1','gnd2','gnd3','ioref','aref','reset'];
      for (const pid of POWER_IDS) {
        const n = getNodeId(arduinoNow, pid);
        if (sol[n] !== undefined) arduinoNow.powerVoltages[pid] = sol[n];
      }
    }

    // ---- MOSFET ----
    for (const m of components) {
      if (m.type !== 'mosfet') continue;
      const nG = getNodeId(m, 'g');
      const nD = getNodeId(m, 'd');
      const nS = getNodeId(m, 's');
      const Vg = sol[nG];
      const Vd = sol[nD];
      const Vs = sol[nS];
      const Vgs = Vg - Vs;
      const Vds = Vd - Vs;

      m._Vg = Vg;
      m._Vs = Vs;

      const spec = getSpec(m);
      const Rds = spec.computeRds(m, Vg, Vs);

      m.Vgs = Vgs;
      m.Vds = Vds;
      m.Rds = Rds;
      m.Ids = Vds / Math.max(Rds, 1e-6);
      m.dissipatedPower = (Vds * Vds) / Math.max(Rds, 1e-6);

      if (!m.burned) {
        const Pmax = m.Pmax || 40;
        if (m.dissipatedPower > Pmax) {
          m.burned = true;
          m._smoke = m._smoke || [];
          m._smokeSpawnAcc = 0;
          Snd.playBurnSound();
        }
      }
    }

    // ---- Лампы ----
    for (const lamp of components) {
      if (lamp.type !== 'lamp') continue;
      if (lamp.burned) continue;
      const nA = getNodeId(lamp, 'a');
      const nB = getNodeId(lamp, 'b');
      const vDiff = Math.abs(sol[nA] - sol[nB]);
      const rated = lamp.ratedVoltage || 9;
      const b = vDiff / rated;
      if (b >= Const.LAMP_BURN_RATIO) {
        lamp.burned = true; lamp.lit = false; lamp.brightness = 0;
        Snd.playLampPopSound();
        continue;
      }
      lamp.brightness = b;
      lamp.lit = b >= 0.2;
    }

    // ---- Светодиоды ----
    for (const led of components) {
      if (led.type !== 'led') continue;
      const nA = getNodeId(led, 'anode');
      const nC = getNodeId(led, 'cathode');
      const vDiff = sol[nA] - sol[nC];

      if (vDiff > 0.5) {
        led.lit = true;
        led.reverse = false;
        const k = Math.max(0, Math.min(1, (vDiff - 0.5) / 2.0));
        led.brightness = Math.max(0.35, k);
      } else if (vDiff < -0.5) {
        led.lit = false;
        led.reverse = true;
        led.brightness = 0;
      } else {
        led.lit = false;
        led.reverse = false;
        led.brightness = 0;
      }
    }

    // ---- Резисторы ----
    for (const res of components) {
      if (res.type !== 'resistor') continue;
      if (res.burned) continue;
      const nA = getNodeId(res, 'a');
      const nB = getNodeId(res, 'b');
      const vDiff = Math.abs(sol[nA] - sol[nB]);
      const R = Math.max(res.resistance || 220, 1e-9);
      const P = (vDiff * vDiff) / R;
      res.dissipatedPower = P;
      const Pmax = res.power || 0.25;
      if (P > Pmax) {
        res.burned = true; res.dissipatedPower = P;
        Snd.playBurnSound();
      }
    }

    // ---- Потенциометры ----
    for (const pot of components) {
      if (pot.type !== 'potentiometer') continue;
      if (pot.burned) continue;
      const Rtot = pot.resistance || 10000;
      const w = Math.max(0, Math.min(1, pot.wiper !== undefined ? pot.wiper : 0.5));
      const Raw = Math.max(Rtot * w, 1e-3);
      const Rwb = Math.max(Rtot * (1 - w), 1e-3);
      const nA = getNodeId(pot, 'a');
      const nW = getNodeId(pot, 'w');
      const nB = getNodeId(pot, 'b');
      let Paw = 0, Pwb = 0;
      if (nA !== undefined && nW !== undefined) {
        const v = Math.abs(sol[nA] - sol[nW]); Paw = (v * v) / Raw;
      }
      if (nW !== undefined && nB !== undefined) {
        const v = Math.abs(sol[nW] - sol[nB]); Pwb = (v * v) / Rwb;
      }
      pot.dissipatedPower = Math.max(Paw, Pwb);
      const Pmax = pot.power || 0.25;
      if (pot.dissipatedPower > Pmax) { pot.burned = true; Snd.playBurnSound(); }
    }

    // ---- Мультиметры ----
    for (const mm of components) {
      if (mm.type !== 'multimeter') continue;
      if (mm.mode === 'resistance') {
        const R = Solver.measureResistance(ctx, mm);
        mm.display = Fmt.resistance(R);
        continue;
      }
      const nR = getNodeId(mm, 'red');
      const nB = getNodeId(mm, 'black');
      const vDiff = sol[nR] - sol[nB];
      if (mm.mode === 'voltage') {
        mm.display = Fmt.voltage(vDiff);
      } else if (mm.mode === 'current') {
        const current = vDiff / Const.MM_R_CURRENT;
        mm.display = Fmt.current(Math.abs(current));
      }
    }

    // ---- Гальванометры ----
    for (const g of components) {
      if (g.type !== 'galvanometer') continue;
      const spec = getSpec(g);
      if (!spec) continue;

      const nP = getNodeId(g, 'pos');
      const nN = getNodeId(g, 'neg');
      const Vp = sol[nP] || 0;
      const Vn = sol[nN] || 0;
      const V  = Vp - Vn;
      const Rint = Math.max(g.resistance || 100, 1e-3);
      const I  = V / Rint;

      const value = (g.mode === 'voltage') ? V : I;
      const range = Math.max(g.range || 0.001, 1e-9);
      let frac = value / range;
      frac = Math.max(-1, Math.min(1, frac));

      g._needle = frac;
      if (typeof spec.setNeedle === 'function') spec.setNeedle(frac);
    }

    // ---- Обновление панели свойств ----
    if (typeof ctx.onRenderPropsRefresh === 'function') {
      ctx.onRenderPropsRefresh();
    }
  }

  window.SchematicApp.physics = {
    computeLit,
    clearAllSevenSegments,
    updateSevenSegmentsFromSolution,
    updateShiftRegisters,
    updateDecoders,
    resetAllPhysics
  };
})();