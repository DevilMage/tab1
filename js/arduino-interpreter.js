/* Интерпретатор AST C++-подобного скетча Arduino — НЕБЛОКИРУЮЩИЙ.
   Использует генераторы (function*), чтобы delay() мог приостановить
   выполнение и вернуть управление браузеру.

   Поддерживает:
     - многомерные массивы (int a[10]; float m[2][3]; с инициализацией {...})
     - switch / case / default (с fall-through и break)
     - присваивание/инкремент не только по id, но и по a[i], m[i][j]
     - побитовые операторы: | & ^ << >> (включая в индексах и инициализаторах)
*/
(function () {
  'use strict';

  function createInterpreter() {
    const state = {
      running: false,
      stopped: false,
      functions: {},
      api: null,
      setupDone: false,
      loopFn: null,
      stepBudget: 1e6,
      stepCounter: 0,
      _pendingGen: null
    };

    const scopes = [];

    function pushScope() {
      scopes.push(Object.create(scopes[scopes.length - 1] || null));
    }
    function popScope() {
      scopes.pop();
    }
    function defineVar(name, value, isConst) {
      const scope = scopes[scopes.length - 1];
      if (!scope) throw { message: 'нет области видимости' };
      scope[name] = { value, isConst: !!isConst };
    }
    function lookupVar(name) {
      for (let i = scopes.length - 1; i >= 0; i--) {
        if (Object.prototype.hasOwnProperty.call(scopes[i], name)) {
          return scopes[i][name];
        }
      }
      return null;
    }

    function defaultFor(t) {
      if (t === 'int' || t === 'long' || t === 'byte' || t === 'char') return 0;
      if (t === 'float') return 0;
      if (t === 'bool') return false;
      return null;
    }

    function isTruthy(v) {
      if (v === null || v === undefined || v === false || v === 0 || v === '') return false;
      return true;
    }

    function buildArray(dims, varType, initNode) {
      const d = dims.slice();
      if ((d[0] === null || d[0] === undefined) && initNode && initNode.items) {
        d[0] = initNode.items.length;
      }
      const size = d[0];
      if (size === null || size === undefined) {
        throw { message: 'не удалось определить размер массива' };
      }
      const rest = d.slice(1);
      const arr = new Array(size);
      for (let i = 0; i < size; i++) {
        if (rest.length > 0) {
          const subInit = (initNode && initNode.items && initNode.items[i]) || null;
          arr[i] = buildArray(rest, varType, subInit);
        } else {
          const initItem = initNode && initNode.items ? initNode.items[i] : undefined;
          if (initItem !== undefined) {
            arr[i] = evalInitItemSync(initItem, varType);
          } else {
            arr[i] = defaultFor(varType);
          }
        }
      }
      return arr;
    }

    function evalInitItemSync(node, varType) {
      if (!node) return defaultFor(varType);
      switch (node.type) {
        case 'number': return node.value;
        case 'string': return node.value;
        case 'bool':   return node.value;
        case 'unop': {
          const v = evalInitItemSync(node.operand, varType);
          if (node.op === '-') return -v;
          if (node.op === '+') return +v;
          if (node.op === '!') return !isTruthy(v);
          if (node.op === '~') return ~v;
          return v;
        }
        case 'binop': {
          const a = evalInitItemSync(node.left, varType);
          const b = evalInitItemSync(node.right, varType);
          switch (node.op) {
            case '+': return a + b;
            case '-': return a - b;
            case '*': return a * b;
            case '/': return b === 0 ? 0 : a / b;
            case '%': return b === 0 ? 0 : a % b;
            case '^': return (a | 0) ^ (b | 0);
            case '|': return (a | 0) | (b | 0);
            case '&': return (a | 0) & (b | 0);
            case '<<': return (a | 0) << (b | 0);
            case '>>': return (a | 0) >> (b | 0);
            default: return defaultFor(varType);
          }
        }
        case 'arrayinit': {
          return node.items.map(it => evalInitItemSync(it, varType));
        }
        default:
          return defaultFor(varType);
      }
    }

    function resolveLValue(node) {
      if (node.type === 'id') {
        const v = lookupVar(node.name);
        if (!v) throw { message: `переменная «${node.name}» не объявлена` };
        return {
          get: () => v.value,
          set: (val) => { v.value = val; }
        };
      }
      if (node.type === 'index') {
        const parentLv = resolveLValue(node.object);
        const obj = parentLv.get();
        const idx = evalIndexSync(node.index);
        if (!Array.isArray(obj)) throw { message: 'индексация применима только к массивам' };
        if (idx < 0 || idx >= obj.length) {
          throw { message: `индекс ${idx} вне границ массива (длина ${obj.length})` };
        }
        return {
          get: () => obj[idx],
          set: (val) => { obj[idx] = val; }
        };
      }
      throw { message: 'слева от «=» должна быть переменная или элемент массива' };
    }

    function evalIndexSync(node) {
      switch (node.type) {
        case 'number': return node.value;
        case 'bool':   return node.value ? 1 : 0;
        case 'id': {
          const v = lookupVar(node.name);
          if (v) return v.value;
          if (state.api && Object.prototype.hasOwnProperty.call(state.api, node.name)) {
            return state.api[node.name];
          }
          throw { message: `переменная «${node.name}» не объявлена` };
        }
        case 'unop': {
          const v = evalIndexSync(node.operand);
          if (node.op === '-') return -v;
          if (node.op === '+') return +v;
          if (node.op === '~') return ~v;
          return v;
        }
        case 'binop': {
          const a = evalIndexSync(node.left);
          const b = evalIndexSync(node.right);
          switch (node.op) {
            case '+': return a + b;
            case '-': return a - b;
            case '*': return a * b;
            case '/': return b === 0 ? 0 : a / b;
            case '%': return b === 0 ? 0 : a % b;
            case '^': return (a | 0) ^ (b | 0);
            case '|': return (a | 0) | (b | 0);
            case '&': return (a | 0) & (b | 0);
            case '<<': return (a | 0) << (b | 0);
            case '>>': return (a | 0) >> (b | 0);
            default: throw { message: `неподдерживаемый оператор в индексе: ${node.op}` };
          }
        }
        default:
          throw { message: `неподдерживаемое выражение в индексе: ${node.type}` };
      }
    }

    function* execBlock(node) {
      for (const stmt of node.body) {
        yield* execStatement(stmt);
        if (state.stopped) return;
      }
    }

    function* execStatement(node) {
      if (state.stopped) return;

      state.stepCounter++;
      if (state.stepCounter > state.stepBudget) {
        throw { message: 'превышен лимит шагов — возможно, бесконечный цикл' };
      }

      switch (node.type) {
        case 'block':
          pushScope();
          try { yield* execBlock(node); } finally { popScope(); }
          return;

        case 'exprstmt':
          yield* evalExpr(node.expr);
          return;

        case 'vardecl': {
          if (node.dims && node.dims.length > 0) {
            const dims = [];
            for (const dNode of node.dims) {
              if (dNode === null) { dims.push(null); }
              else { dims.push(yield* evalExpr(dNode)); }
            }
            const arr = buildArray(dims, node.varType, node.init);
            defineVar(node.name, arr, node.isConst);
          } else {
            const value = node.init ? (yield* evalExpr(node.init)) : defaultFor(node.varType);
            defineVar(node.name, value, node.isConst);
          }
          return;
        }

        case 'assign': {
          const lv = resolveLValue(node.target);
          const rhs = yield* evalExpr(node.value);
          const cur = lv.get();
          if (node.op === '=') lv.set(rhs);
          else if (node.op === '+=') lv.set(cur + rhs);
          else if (node.op === '-=') lv.set(cur - rhs);
          else if (node.op === '*=') lv.set(cur * rhs);
          else if (node.op === '/=') lv.set(rhs === 0 ? 0 : cur / rhs);
          else if (node.op === '|=') lv.set((cur | 0) | (rhs | 0));
          else if (node.op === '&=') lv.set((cur | 0) & (rhs | 0));
          else if (node.op === '^=') lv.set((cur | 0) ^ (rhs | 0));
          return;
        }

        case 'if': {
          const cond = yield* evalExpr(node.cond);
          if (isTruthy(cond)) yield* execStatement(node.then);
          else if (node.else) yield* execStatement(node.else);
          return;
        }

        case 'while': {
          while (isTruthy(yield* evalExpr(node.cond))) {
            if (state.stopped) return;
            try {
              yield* execStatement(node.body);
            } catch (e) {
              if (e && e.__break) break;
              if (e && e.__continue) continue;
              throw e;
            }
            state.stepCounter++;
            if (state.stepCounter > state.stepBudget) {
              throw { message: 'превышен лимит шагов — возможно, бесконечный цикл' };
            }
          }
          return;
        }

        case 'for': {
          pushScope();
          try {
            if (node.init) yield* execStatement(node.init);
            while (node.cond ? isTruthy(yield* evalExpr(node.cond)) : true) {
              if (state.stopped) return;
              try {
                yield* execStatement(node.body);
              } catch (e) {
                if (e && e.__break) break;
                if (e && e.__continue) { }
                else throw e;
              }
              if (node.update) yield* evalExpr(node.update);
              state.stepCounter++;
              if (state.stepCounter > state.stepBudget) {
                throw { message: 'превышен лимит шагов — возможно, бесконечный цикл' };
              }
            }
          } finally { popScope(); }
          return;
        }

        case 'switch': {
          const disc = yield* evalExpr(node.disc);

          let startIdx = -1;
          for (let i = 0; i < node.cases.length; i++) {
            const test = yield* evalExpr(node.cases[i].test);
            if (test === disc) { startIdx = i; break; }
          }

          try {
            if (startIdx >= 0) {
              for (let i = startIdx; i < node.cases.length; i++) {
                for (const stmt of node.cases[i].body) {
                  yield* execStatement(stmt);
                  if (state.stopped) return;
                }
              }
              if (node.defaultCase) {
                for (const stmt of node.defaultCase.body) {
                  yield* execStatement(stmt);
                  if (state.stopped) return;
                }
              }
            } else if (node.defaultCase) {
              for (const stmt of node.defaultCase.body) {
                yield* execStatement(stmt);
                if (state.stopped) return;
              }
            }
          } catch (e) {
            if (e && e.__break) {
              return;
            }
            throw e;
          }
          return;
        }

        case 'return': {
          const val = node.arg ? (yield* evalExpr(node.arg)) : null;
          throw { __return: true, value: val };
        }

        case 'break':    throw { __break: true };
        case 'continue': throw { __continue: true };

        case 'funcdecl':
          state.functions[node.name] = node;
          return;

        default:
          throw { message: `неизвестный тип инструкции: ${node.type}` };
      }
    }

    function* evalExpr(node) {
      if (state.stopped) return null;

      switch (node.type) {
        case 'number': return node.value;
        case 'string': return node.value;
        case 'bool':   return node.value;

        case 'arrayinit': {
          const res = [];
          for (const it of node.items) {
            res.push(yield* evalExpr(it));
          }
          return res;
        }

        case 'id': {
          const v = lookupVar(node.name);
          if (v) return v.value;
          if (state.api && Object.prototype.hasOwnProperty.call(state.api, node.name)) {
            return state.api[node.name];
          }
          throw { message: `переменная «${node.name}» не объявлена` };
        }

        case 'unop': {
          const operandVal = yield* evalExpr(node.operand);
          if (node.op === '!') return !isTruthy(operandVal);
          if (node.op === '-') return -operandVal;
          if (node.op === '+') return +operandVal;
          if (node.op === '~') return ~operandVal;
          throw { message: `неизвестный унарный оператор: ${node.op}` };
        }

        case 'binop': {
          const op = node.op;
          if (op === '&&') {
            const l = yield* evalExpr(node.left);
            return isTruthy(l) ? (yield* evalExpr(node.right)) : l;
          }
          if (op === '||') {
            const l = yield* evalExpr(node.left);
            return isTruthy(l) ? l : (yield* evalExpr(node.right));
          }
          const a = yield* evalExpr(node.left);
          const b = yield* evalExpr(node.right);
          switch (op) {
            case '+': return a + b;
            case '-': return a - b;
            case '*': return a * b;
            case '/': return b === 0 ? 0 : a / b;
            case '%': return b === 0 ? 0 : a % b;
            case '==': return a == b; // eslint-disable-line
            case '!=': return a != b; // eslint-disable-line
            case '<':  return a < b;
            case '>':  return a > b;
            case '<=': return a <= b;
            case '>=': return a >= b;
            case '^': return (a | 0) ^ (b | 0);
            case '|': return (a | 0) | (b | 0);
            case '&': return (a | 0) & (b | 0);
            // ★★★ СДВИГИ ★★★
            case '<<': return (a | 0) << (b | 0);
            case '>>': return (a | 0) >> (b | 0);
            default: throw { message: `неизвестный оператор: ${op}` };
          }
        }

        case 'member': {
          const obj = yield* evalExpr(node.object);
          if (obj == null) {
            throw { message: `обращение к «${node.property}» у неопределённого объекта` };
          }
          return obj[node.property];
        }

        case 'call': {
          if (node.callee.type === 'id' && node.callee.name === 'delay') {
            const args = [];
            for (const argNode of node.args) args.push(yield* evalExpr(argNode));
            const ms = Math.max(0, Math.min(60000, Number(args[0]) || 0));
            yield { __delay: ms };
            return null;
          }

          const args = [];
          for (const argNode of node.args) {
            args.push(yield* evalExpr(argNode));
          }

          if (node.callee.type === 'id') {
            const name = node.callee.name;
            if (state.functions[name]) {
              return yield* callUserFunction(name, args);
            }
            if (state.api && typeof state.api[name] === 'function') {
              return state.api[name].apply(state.api, args);
            }
            throw { message: `функция «${name}» не определена` };
          }

          if (node.callee.type === 'member') {
            const obj = yield* evalExpr(node.callee.object);
            const prop = node.callee.property;
            if (obj == null) {
              throw { message: `обращение к «${prop}» у неопределённого объекта` };
            }
            if (typeof obj[prop] === 'function') {
              return obj[prop].apply(obj, args);
            }
            throw { message: `у объекта нет метода «${prop}»` };
          }

          throw { message: 'вызов должен быть по имени функции или методу объекта' };
        }

        case 'index': {
          const obj = yield* evalExpr(node.object);
          const idx = yield* evalExpr(node.index);
          if (!Array.isArray(obj)) throw { message: 'индексация применима только к массивам' };
          if (idx < 0 || idx >= obj.length) {
            throw { message: `индекс ${idx} вне границ массива (длина ${obj.length})` };
          }
          return obj[idx];
        }

        case 'incdec': {
          const lv = resolveLValue(node.target);
          const delta = node.op === '++' ? 1 : -1;
          if (node.prefix) {
            const nv = lv.get() + delta;
            lv.set(nv);
            return nv;
          } else {
            const old = lv.get();
            lv.set(old + delta);
            return old;
          }
        }

        default:
          throw { message: `неизвестный тип выражения: ${node.type}` };
      }
    }

    function* callUserFunction(name, args) {
      const fn = state.functions[name];
      pushScope();
      try {
        for (let i = 0; i < fn.params.length; i++) {
          defineVar(fn.params[i].name,
                    args[i] !== undefined ? args[i] : defaultFor(fn.params[i].type),
                    false);
        }
        try {
          yield* execBlock(fn.body);
        } catch (e) {
          if (e && e.__return) return e.value;
          throw e;
        }
        return null;
      } finally {
        popScope();
      }
    }

    function driveGenerator(gen) {
      let next = gen.next();
      while (!next.done) {
        const val = next.value;
        if (val && typeof val.__delay === 'number') {
          state._pendingGen = gen;
          return { __delay: val.__delay };
        }
        next = gen.next();
      }
      state._pendingGen = null;
      return null;
    }

    function run(ast, api) {
      state.running = true;
      state.stopped = false;
      state.functions = {};
      state.api = api;
      state.setupDone = false;
      state.loopFn = null;
      state.stepCounter = 0;
      state._pendingGen = null;

      scopes.length = 0;
      pushScope();

      for (const stmt of ast.body) {
        if (stmt.type === 'funcdecl') {
          state.functions[stmt.name] = stmt;
        }
      }

      try {
        for (const stmt of ast.body) {
          if (stmt.type === 'vardecl') {
            const gen = execStatement(stmt);
            let next = gen.next();
            while (!next.done) {
              next = gen.next();
            }
          }
        }
      } catch (e) {
        state.running = false;
        return { ok: false, error: 'ошибка в глобальных переменных: ' + (e.message || String(e)) };
      }

      const loopFn = state.functions['loop'];
      if (!loopFn) {
        state.running = false;
        return { ok: false, error: 'в скетче нет функции loop()' };
      }

      state.loopFn = loopFn;
      return { ok: true };
    }

    function stepLoop() {
      if (!state.running || state.stopped) return { __stopped: true };

      if (state._pendingGen) {
        return driveGenerator(state._pendingGen);
      }

      if (!state.setupDone) {
        state.setupDone = true;
        if (state.functions['setup']) {
          const gen = callUserFunction('setup', []);
          const result = driveGenerator(gen);
          if (result && result.__stopped) return result;
          if (result && result.__delay !== undefined) return result;
        }
      }

      const gen = callUserFunction('loop', []);
      return driveGenerator(gen);
    }

    function hasPending() {
      return !!state._pendingGen;
    }

    function stop() {
      state.running = false;
      state.stopped = true;
      state._pendingGen = null;
    }

    function isRunning() { return state.running && !state.stopped; }

    return {
      run,
      stepLoop,
      hasPending,
      stop,
      isRunning
    };
  }

  window.ArduinoInterpreter = { createInterpreter };
})();