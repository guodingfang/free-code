import { describe, expect, it } from 'vitest';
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
