import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { qiankunWindow, renderWithQiankun } from 'vite-plugin-qiankun/dist/helper';
import 'element-plus/es/components/message/style/css';
import RootApp from './App';
import { MicroPropsKey } from '@/composables/useMicroProps';
import { configureRuntime, resolveMicroProps } from '@/config/runtime';
import { createMicroRouter } from '@/router';
import type { MicroProps } from '@/types';
import { applyGlobalTheme } from '@/composables/microTheme';
import './style/message.css';

interface MicroAppHandle {
  dispose(): void;
}

let handle: MicroAppHandle | null = null;
let generation = 0;

/** 父应用全局状态的退订句柄：重挂 / 卸载都要先退订，否则回调会随每次 mount 叠一层 */
let unsubscribeGlobalState: (() => void) | null = null;

/**
 * 订阅父应用全局状态，把主题同步给子应用。
 *
 * `fireImmediately` 必须为 true：父应用只在主题**变化**时广播，子应用晚挂载就收不到当前值，
 * 表现是刷新后子应用回到默认配色、再点一次父应用主题才跟上。
 */
function bindGlobalState(props: MicroProps): void {
  unsubscribeGlobalState?.();
  unsubscribeGlobalState = null;

  const subscribe = props.onGlobalStateChange;
  if (typeof subscribe !== 'function') return;

  try {
    subscribe((state) => applyGlobalTheme(state), true);
  } catch (error) {
    console.warn('[micro] 订阅父应用全局状态失败', error);
    return;
  }
  unsubscribeGlobalState = () => {
    try {
      props.offGlobalStateChange?.();
    } catch {
      /* 父应用已卸载时退订可能抛，忽略 */
    }
  };
}

function teardown(): void {
  unsubscribeGlobalState?.();
  unsubscribeGlobalState = null;
  if (!handle) return;
  handle.dispose();
  handle = null;
}

function resolveMountTarget(props: MicroProps): HTMLElement | null {
  if (props.container) {
    return (props.container.querySelector('#app') as HTMLElement | null) ?? props.container;
  }
  if (typeof document === 'undefined') return null;
  return document.querySelector('#app');
}

async function createMicroApp(props: MicroProps): Promise<MicroAppHandle | null> {
  const target = resolveMountTarget(props);
  if (!target) {
    console.warn('[micro] 找不到挂载容器，跳过渲染');
    return null;
  }

  const router = createMicroRouter(props.routerBase || '/');
  const app = createApp(RootApp).use(createPinia()).use(router);
  app.provide(MicroPropsKey, props);
  app.mount(target);
  await router.isReady();

  return {
    dispose() {
      app.unmount();
      // history 的 popstate 监听挂在 window 上，app.unmount() 不会摘；不销毁就会随每次
      // 重挂载叠一层，用户点一次后退触发多次导航
      router.options.history.destroy();
    },
  };
}

async function mountApp(rawProps: MicroProps): Promise<void> {
  const current = ++generation;
  teardown();

  const props = resolveMicroProps(rawProps);
  configureRuntime(props);
  bindGlobalState(props);

  const mounted = await createMicroApp(props);
  if (current !== generation) {
    mounted?.dispose();
    return;
  }
  handle = mounted;
}

renderWithQiankun({
  bootstrap() {},
  mount(props) {
    return mountApp(props as MicroProps);
  },
  unmount() {
    generation += 1;
    teardown();
  },
  // 宿主换页 / 续期令牌时通过 update 下发新 props：重新挂一次，路由基址与运行时配置
  // （apiBaseURL / accessToken）都按新值重建，否则微应用会一直用首次 mount 的上下文
  update(props) {
    return mountApp(props as MicroProps);
  },
});

if (!qiankunWindow.__POWERED_BY_QIANKUN__) {
  void mountApp({});
}
