import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { effect, reactive } from 'vue';
import { buildExpressionContext } from '../../packages/store/src/modules/data/expressionContext';

function makeStates() {
  return reactive({
    a: { data: [1], loading: false, error: null, rawData: [1] },
    b: { data: [2], loading: false, error: null, rawData: [2] },
  });
}

/**
 * 依赖粒度是渲染端性能的根：建上下文本身不能订阅所有接口，
 * 否则任意接口落地都会作废整页组件的 computed。
 */
describe('buildExpressionContext 依赖粒度', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('只订阅表达式真正读到的接口', () => {
    const states = makeStates();
    let runs = 0;
    const stop = effect(() => {
      runs += 1;
      return buildExpressionContext(states).apis.a.data;
    });
    expect(runs).toBe(1);

    // 没被读到的接口变化，不应触发重算
    states.b.data = [3];
    expect(runs).toBe(1);

    // 读到的接口变化，必须触发
    states.a.data = [4];
    expect(runs).toBe(2);
    stop();
  });

  it('读到某接口时，它的 loading / error 也算依赖', () => {
    const states = makeStates();
    let runs = 0;
    const stop = effect(() => {
      runs += 1;
      return buildExpressionContext(states).apis.a.loading;
    });

    states.a.loading = true;
    expect(runs).toBe(2);
    states.b.loading = true;
    expect(runs).toBe(2);
    stop();
  });

  it('新增别的接口不应让只读某个接口的依赖失效', () => {
    const states: Record<string, any> = makeStates();
    let runs = 0;
    const stop = effect(() => {
      runs += 1;
      return buildExpressionContext(states).apis.a.data;
    });

    states.c = { data: [3], loading: false, error: null, rawData: [3] };
    expect(runs).toBe(1);
    delete states.c;
    expect(runs).toBe(1);
    stop();
  });

  it('表达式引用了尚未出现的接口时，该接口落地仍触发重算', () => {
    const states = reactive({} as Record<string, any>);
    let runs = 0;
    const stop = effect(() => {
      runs += 1;
      return buildExpressionContext(states).apis.a?.data;
    });
    expect(runs).toBe(1);

    states.a = { data: [1], loading: false, error: null, rawData: [1] };
    expect(runs).toBe(2);
    stop();
  });

  it('枚举 / 展开 apis 时才订阅键集合，接口增删会重算', () => {
    const states: Record<string, any> = makeStates();
    let runs = 0;
    const stop = effect(() => {
      runs += 1;
      return Object.keys(buildExpressionContext(states).apis).length;
    });
    expect(runs).toBe(1);

    states.c = { data: [3], loading: false, error: null, rawData: [3] };
    expect(runs).toBe(2);
    delete states.c;
    expect(runs).toBe(3);
    stop();
  });

  it('保持可枚举与可序列化（JSON / 展开 / in 判断行为不变）', () => {
    const states = makeStates();
    const context = buildExpressionContext(states);

    expect(Object.keys(context.apis)).toEqual(['a', 'b']);
    expect('a' in context.apis).toBe(true);
    expect(context.apis.missing).toBeUndefined();
    expect(JSON.parse(JSON.stringify(context.apis))).toEqual({
      a: { data: [1], loading: false, error: null, rawData: [1] },
      b: { data: [2], loading: false, error: null, rawData: [2] },
    });
    expect({ ...context.apis }.a.data).toEqual([1]);
  });
});
