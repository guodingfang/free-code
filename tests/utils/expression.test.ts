import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  evaluateCondition,
  evaluateExpression,
  hasExpression,
  resolveExpressions,
} from '../../packages/utils/src/expression';

const context = {
  vars: { count: 3, user: { name: 'Ada', roles: ['admin'] } },
  apis: { list: { data: { rows: [{ id: 1 }, { id: 2 }] } } },
};

describe('hasExpression', () => {
  it('detects the mustache marker only in strings', () => {
    expect(hasExpression('{{ vars.count }}')).toBe(true);
    expect(hasExpression('plain')).toBe(false);
    expect(hasExpression(3)).toBe(false);
  });
});

describe('evaluateExpression', () => {
  it('resolves identifiers from context and supports member access / indexing', () => {
    expect(evaluateExpression('vars.count', context)).toBe(3);
    expect(evaluateExpression('vars.user.name', context)).toBe('Ada');
    expect(evaluateExpression('apis.list.data.rows[1].id', context)).toBe(2);
    expect(evaluateExpression('vars.user.roles[0]', context)).toBe('admin');
  });

  it('supports operators, ternary, arrays, objects and method calls', () => {
    expect(evaluateExpression('vars.count + 2 * 3', context)).toBe(9);
    expect(evaluateExpression('vars.count > 2 ? "big" : "small"', context)).toBe('big');
    expect(evaluateExpression('[1, 2, 3]', context)).toEqual([1, 2, 3]);
    expect(evaluateExpression('{ a: 1, b: "x" }', context)).toEqual({ a: 1, b: 'x' });
    expect(evaluateExpression('vars.user.roles.includes("admin")', context)).toBe(true);
  });

  it('never reaches globals outside the context', () => {
    expect(evaluateExpression('window', context)).toBeUndefined();
    expect(evaluateExpression('process', context)).toBeUndefined();
  });

  it('rejects unsupported characters with a readable error', () => {
    expect(() => evaluateExpression('a @ b', context)).toThrow(/不支持的字符/);
  });
});

describe('短路求值', () => {
  it('does not evaluate the skipped side of && / ||', () => {
    // 守卫写法：左侧已经决定结果时，右侧的「调用非函数」不该被触发
    expect(evaluateExpression('vars.missing && vars.missing.includes("a")', context)).toBeUndefined();
    expect(evaluateExpression('vars.count > 0 || vars.user.roles.join(",")', context)).toBe(true);
    expect(evaluateExpression('vars.missing && vars.missing.constructor', context)).toBeUndefined();
  });

  it('does not evaluate the untaken ternary branch', () => {
    expect(evaluateExpression('vars.missing ? vars.missing.join(",") : "fallback"', context)).toBe('fallback');
    expect(evaluateExpression('vars.count ? "yes" : vars.missing.join(",")', context)).toBe('yes');
  });

  it('still reports syntax errors inside a skipped branch', () => {
    expect(() => evaluateExpression('true || 1 +', context)).toThrow();
    expect(() => evaluateExpression('false ? 1 + : 2', context)).toThrow();
  });
});

describe('evaluateCondition', () => {
  it('accepts both bare expressions and mustache-wrapped conditions', () => {
    expect(evaluateCondition('vars.count > 1', context)).toBe(true);
    expect(evaluateCondition('{{ vars.count > 1 }}', context)).toBe(true);
    expect(evaluateCondition('{{ vars.count > 5 }}', context)).toBe(false);
  });
});

describe('resolveExpressions', () => {
  it('preserves the value type when the whole string is one expression', () => {
    expect(resolveExpressions('{{ apis.list.data.rows }}', context)).toEqual([{ id: 1 }, { id: 2 }]);
    expect(resolveExpressions('{{ vars.count }}', context)).toBe(3);
  });

  it('interpolates mixed text and drops nullish segments', () => {
    expect(resolveExpressions('total: {{ vars.count }}', context)).toBe('total: 3');
    expect(resolveExpressions('[{{ vars.missing }}]', context)).toBe('[]');
  });

  it('keeps two adjacent expressions in one string as a template, not a single expression', () => {
    expect(resolveExpressions('{{ vars.count }}:{{ vars.user.name }}', context)).toBe('3:Ada');
  });

  it('walks arrays and nested objects without touching plain values', () => {
    const input = { a: '{{ vars.count }}', b: ['x', '{{ vars.user.name }}'], c: 7, d: null };
    expect(resolveExpressions(input, context)).toEqual({ a: 3, b: ['x', 'Ada'], c: 7, d: null });
  });
});

describe('原型链逃逸', () => {
  it('rejects constructor / prototype / __proto__ access, including computed keys', () => {
    expect(() => evaluateExpression('[].constructor', context)).toThrow(/不允许访问属性/);
    expect(() => evaluateExpression('vars.user.__proto__', context)).toThrow(/不允许访问属性/);
    expect(() => evaluateExpression('vars["con" + "structor"]', context)).toThrow(/不允许访问属性/);
  });

  it('never reaches Function through the prototype chain', () => {
    // 修复前这两条等价于 eval('return 1') / 拿到全局对象
    expect(() => evaluateExpression('[].constructor.constructor("return 1")()', context)).toThrow(/不允许访问属性/);
    expect(() => evaluateExpression('vars.user.constructor.constructor("return globalThis")()', context)).toThrow(
      /不允许访问属性/,
    );
  });
});

describe('求值失败降级', () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('keeps the original value instead of throwing', () => {
    expect(resolveExpressions('{{ vars.count + }}', context)).toBe('{{ vars.count + }}');
    expect(resolveExpressions('total: {{ vars.count + }}', context)).toBe('total: {{ vars.count + }}');
  });

  it('does not let one broken expression take down its siblings', () => {
    const input = { ok: '{{ vars.count }}', broken: '{{ 1 + }}', nested: ['{{ vars.user.name }}'] };
    expect(resolveExpressions(input, context)).toEqual({
      ok: 3,
      broken: '{{ 1 + }}',
      nested: ['Ada'],
    });
  });

  it('blocks prototype escape through resolveExpressions without executing it', () => {
    expect(resolveExpressions('{{ [].constructor.constructor("return 1")() }}', context)).toBe(
      '{{ [].constructor.constructor("return 1")() }}',
    );
  });

  it('warns once per broken expression and stays quiet on success', () => {
    // 用本文件里没出现过的表达式：去重集合是按表达式文本记的，复用会让计数落空
    resolveExpressions('{{ vars.count * }}', context);
    resolveExpressions('{{ vars.count * }}', context);
    resolveExpressions('{{ vars.count }}', context);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});
