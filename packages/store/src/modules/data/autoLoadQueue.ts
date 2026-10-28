import type { ApiDefinition, ApiState } from '@free-code/types';
import { nextTick } from 'vue';

/**
 * autoLoad 队列（页面数据引擎的调度器，store 级单例）。
 *
 * 它只决定「哪些自动加载数据源、按什么顺序、什么时候发」，不关心数据长什么样：
 * 定义与接口状态每次都从宿主（data store）现读，真正的加载仍走宿主的 `load`。
 *
 * - `scheduled`：本次 flush 已经排过一次「挂载后执行」。同一 tick 里 setPageData / upsertApi /
 *   reorderApi 可能连着调 syncApis，没有它就会叠出多条队列。
 * - `running`：队列正在按顺序 await 接口。此时又同步来新定义 / 新顺序时只置 `dirty`，
 *   由当前这轮循环收尾时再补跑一轮，避免两轮队列并发发请求。
 */

/**
 * autoLoad 等待页面引用解析的上限（ms）。
 * 页面含引用变量 / 引用数据源时，队列必须等它们落定再发，否则参数与接口地址都可能是旧快照；
 * 超时按当前快照降级发出，避免网络问题卡住首屏。
 */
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
  /** 登记页面引用解析任务 */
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

  /**
   * 页面引用解析任务（`pageStore.setPageData` 登记，渲染器不登记 → 队列立即执行）。
   * 等待方 settle 后清空，且只清自己等待的那个任务：等待期间可能已切页并登记了新任务。
   */
  let gate: Promise<unknown> | null = null;

  /**
   * elementId → 挂载引用计数（只记录，不进 store state / 页面 JSON）。
   *
   * 挂载型自动加载（definition.autoLoadElementId）要等对应组件挂载后才能请求；计数而不是 Set，
   * 是因为同一元素可能同时出现在画布与预览、或被 KeepAlive 重复挂载 —— 卸载其中一个不能让
   * 「另一个还挂着」的元素被当成已卸载。计数只影响队列的过滤条件，是否已加载仍看 states。
   */
  const mountedElements = new Map<string, number>();

  /**
   * 某个 autoLoad 定义此刻是否该由队列发出。
   *
   * - states 有键 = 本页面会话已加载过（失败也算），不再重复请求；
   * - 绑定组件的定义要等该组件挂载；悬空 / 尚未挂载都跳过（不回退成页面级加载）；
   * - force 由编辑器「应用页面 JSON」使用，忽略上面两条，全量重放。
   *
   * `drain` 在等 gate 前后各调一次：gate 期间改绑、卸载、事件 callApi / upsertApi
   * 都可能让结果变化。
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

  /**
   * 按顺序串行消费队列（只由 schedule 调度）。
   *
   * 每个接口发送前先等页面引用解析落定（最多 10s），再由宿主的 load 统一求值接口级请求参数
   * —— 串行保证后面的接口能读到前面接口写入的 states / vars。
   */
  async function drain(): Promise<void> {
    if (running) {
      dirty = true;
      return;
    }
    running = true;
    try {
      do {
        dirty = false;
        // 每轮重新取顺序：拖拽排序 / 新增接口都会重建 definitions，队列跟着最新顺序走
        const isForce = force;
        force = false;
        const apiIds = Object.keys(host().definitions);
        for (const apiId of apiIds) {
          if (!shouldLoad(apiId, isForce)) continue;
          // 每个接口发送前再等一次：队列运行中切页 / 登记新 gate 时也能等到
          await waitGate();
          // gate 期间可能改绑 / 卸载 / 被事件 callApi 或 upsertApi 抢先加载，按最新状态复查
          if (!shouldLoad(apiId, isForce)) continue;
          // 接口级参数（requestArgs）在 load 内统一求值合并
          await host().load(apiId);
        }
      } while (dirty);
    } finally {
      running = false;
    }
  }

  /**
   * 安排一次自动加载：等当前渲染 / 挂载的 flush 结束（nextTick）后，按页面接口的排序顺序
   * **串行**加载全部 autoLoad 数据源。
   *
   * 语义上等同于 Vue 项目里在 onMounted 之后依次 `await` 每个接口，而不是在同步循环里
   * 一次性并发发出去：多个自动加载接口的发起顺序 = 页面接口面板里的排序顺序
   *（`pageStore.reorderApi` 重建 apis 对象时保持的插入顺序）。
   *
   * 队列是单例：同一 tick 内多次调用只排一次；队列跑动中又有新的同步（新增 / 排序 / 换页）时
   * 只置 dirty，等当前接口收尾后按最新顺序补跑一轮。已加载的（states 里有键）直接跳过，
   * 与 ensureLoaded 的幂等口径一致。
   */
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

  /**
   * 等待页面引用解析落定：任务失败 / 超过 10s 都降级继续，绝不阻断队列。
   * settle 后清空自己等待的任务；等待期间若已切页登记了新任务，保留新任务。
   */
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
