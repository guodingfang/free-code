import type { ApiDefinition, ApiState } from '@free-code/types';
import { nextTick } from 'vue';

/**
 * autoLoad 队列（store 级单例）：只决定哪些 autoLoad 数据源按什么顺序何时发，定义/状态现读宿主。
 * `scheduled` 防同一 tick 叠多条队列；`running` 期间只置 `dirty`，收尾再补跑，避免并发发请求。
 */

/** 等待引用解析的上限（ms）：超时按当前快照降级发出，避免网络问题卡住首屏 */
const AUTO_LOAD_GATE_TIMEOUT = 10_000;

/** 队列要读的宿主状态：定义、接口状态、「发一次加载」 */
export interface AutoLoadHost {
  definitions: Record<string, ApiDefinition>;
  states: Record<string, ApiState>;
  load(apiId: string): Promise<void>;
}

export interface AutoLoadQueue {
  /** 安排一次自动加载（等本轮渲染 / 挂载的 flush 结束后执行） */
  schedule(): void;
  /** 元素挂载通知：计数 +1 并让队列再跑一轮 */
  markMounted(elementId: string): void;
  /** 元素卸载通知：计数 -1，归零才删除；不调度队列 */
  markUnmounted(elementId: string): void;
  setGate(task?: Promise<unknown> | null): void;
  /** 等待页面引用解析落定（失败 / 超时都降级继续） */
  waitGate(): Promise<void>;
  /** 强制重放：跳过 states 幂等，仍走 gate + 串行队列 */
  forceReplay(): void;
  /** 切页重置：清 gate / force / 挂载计数（不打断正在跑的那一轮） */
  reset(): void;
}

export function createAutoLoadQueue(host: () => AutoLoadHost): AutoLoadQueue {
  let scheduled = false;
  let running = false;
  let dirty = false;
  let force = false;

  /** 页面引用解析任务；settle 后只清自己等的那一个（期间可能已切页并登记了新任务） */
  let gate: Promise<unknown> | null = null;

  /** elementId → 挂载计数（不进 store / 页面 JSON）。用计数而非 Set：同一元素可能重复挂载 */
  const mountedElements = new Map<string, number>();

  /**
   * 是否该发：states 有键（含失败）则跳过，绑定组件的等挂载；force 忽略前两条。
   * gate 前后各调一次 —— 期间状态可能已变。
   */
  function shouldLoad(apiId: string, isForce: boolean): boolean {
    const { definitions, states } = host();
    const definition = definitions[apiId];
    if (!definition?.autoLoad) return false;
    if (!isForce && states[apiId]) return false;
    const elementId = definition.autoLoadElementId?.trim();
    if (!isForce && elementId && !mountedElements.has(elementId)) return false;
    return true;
  }

  /** 串行消费队列：每个接口发前等 gate（≤10s），串行保证后面的能读到前面写入的 states / vars */
  async function drain(): Promise<void> {
    if (running) {
      dirty = true;
      return;
    }
    running = true;
    try {
      do {
        dirty = false;
        // 每轮重新取顺序：拖拽排序 / 新增接口都会重建 definitions
        const isForce = force;
        force = false;
        const apiIds = Object.keys(host().definitions);
        for (const apiId of apiIds) {
          if (!shouldLoad(apiId, isForce)) continue;
          // 每个接口发送前再等一次：队列运行中切页 / 登记新 gate 时也能等到
          await waitGate();
          // gate 期间可能改绑 / 卸载 / 被事件 callApi 或 upsertApi 抢先加载，按最新状态复查
          if (!shouldLoad(apiId, isForce)) continue;
          await host().load(apiId);
        }
      } while (dirty);
    } finally {
      running = false;
    }
  }

  /** nextTick 后按接口顺序串行加载全部 autoLoad（不并发）；同 tick 只排一次，运行中只置 dirty */
  function schedule(): void {
    if (scheduled) return;
    scheduled = true;
    void nextTick()
      .then(() => {
        scheduled = false;
        return drain();
      })
      .catch((error) => console.error('[DataEngine] 自动加载队列执行失败:', error));
  }

  /** 等 gate 落定：失败 / 超时（10s）都降级继续；settle 后只清单自己等的那一个 */
  async function waitGate(): Promise<void> {
    const current = gate;
    if (!current) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        current.catch((error) => {
          console.warn('[DataEngine] 引用解析失败，自动加载按当前快照继续:', error);
        }),
        new Promise<void>((resolve) => {
          timer = setTimeout(() => {
            console.warn(`[DataEngine] 引用解析超过 ${AUTO_LOAD_GATE_TIMEOUT}ms，自动加载按当前快照继续`);
            resolve();
          }, AUTO_LOAD_GATE_TIMEOUT);
        }),
      ]);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      if (gate === current) gate = null;
    }
  }

  function markMounted(elementId: string): void {
    if (!elementId) return;
    mountedElements.set(elementId, (mountedElements.get(elementId) ?? 0) + 1);
    schedule();
  }

  function markUnmounted(elementId: string): void {
    const count = mountedElements.get(elementId);
    if (count === undefined) return;
    if (count <= 1) mountedElements.delete(elementId);
    else mountedElements.set(elementId, count - 1);
  }

  function setGate(task?: Promise<unknown> | null): void {
    gate = task ?? null;
  }

  function forceReplay(): void {
    force = true;
    schedule();
  }

  function reset(): void {
    gate = null;
    force = false;
    mountedElements.clear();
  }

  return { schedule, markMounted, markUnmounted, setGate, waitGate, forceReplay, reset };
}
