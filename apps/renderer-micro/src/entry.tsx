import { createApp, defineComponent, type App } from 'vue';
import { createPinia } from 'pinia';
import { ElConfigProvider } from 'element-plus';
import localeZH from 'element-plus/es/locale/lang/zh-cn';
import { RendererRoot } from '@free-code/renderer';
import { loadPageRuntime } from '@free-code/renderer/runtime';
import { darkTokens, lightTokens } from '@free-code/ui/src/Themes/varConfig';
import { isMicroAppEnabled, pickStyleSetIdForMode, resolveMicroAppThemeMode, type StyleSet } from '@free-code/types';
import {
  configureAccessTokenProvider,
  configureAuthRefreshEnabled,
  configurePageApiBaseURL,
  configurePlatformBaseURL,
} from '@free-code/utils';
import type { MicroProps } from './types';

let app: App | null = null;
/** 防止 mount 进行中被 unmount / 再次 mount：晚到的加载结果不能落到新实例上 */
let generation = 0;

function teardown(): void {
  if (!app) return;
  app.unmount();
  app = null;
}

function resolveMountTarget(props: MicroProps): HTMLElement | null {
  if (props.container) {
    // 入口 HTML 自带 #app；取不到就退回容器本身（调用方可能自定义了入口模板）
    return (props.container.querySelector('#app') as HTMLElement | null) ?? props.container;
  }
  if (typeof document === 'undefined') return null;
  return document.querySelector('#app');
}

function renderNotice(target: HTMLElement, text: string): void {
  target.innerHTML = '';
  const notice = document.createElement('div');
  notice.style.cssText =
    'display:flex;align-items:center;justify-content:center;min-height:160px;padding:16px;font-size:13px;color:var(--foreground-secondary,#909399);';
  notice.textContent = text;
  target.appendChild(notice);
}

/** 父应用注入的请求基础设施；每个子应用实例共享模块级配置（ESM 入口本身也是共享的） */
function configureRuntime(props: MicroProps): void {
  configurePageApiBaseURL(props.apiBaseURL);
  configurePlatformBaseURL(props.apiBaseURL);
  // 令牌只走 props：不读父应用 origin 的 localStorage，也不在本端换牌
  configureAccessTokenProvider(() => props.accessToken || '');
  configureAuthRefreshEnabled(false);
}

export async function bootstrap(): Promise<void> {
  // 无全局初始化：Pinia / store 都在 mount 里创建
}

export async function mount(props: MicroProps = {}): Promise<void> {
  const current = ++generation;
  teardown();
  configureRuntime(props);

  const runtime = await loadPageRuntime({
    page: props.page,
    pageId: props.pageId,
    module: props.module,
    styleSets: props.styleSets,
    pageStyleSetIds: props.styleSetIds,
    fallbackToDemo: false,
  });
  if (current !== generation) return;

  const target = resolveMountTarget(props);
  if (!target) {
    console.warn('[micro] 找不到挂载容器，跳过渲染');
    return;
  }

  const page = runtime.page;
  if (!page) {
    renderNotice(target, '页面数据未提供或加载失败');
    return;
  }
  if (!isMicroAppEnabled(page.config)) {
    renderNotice(target, '该页面未开启子应用服务');
    return;
  }

  const mode = resolveMicroAppThemeMode(page.config, props.mode);
  const styleSetId = pickStyleSetIdForMode(runtime.styleSets, runtime.pageStyleSetIds, mode);
  const styleSetIds: string[] = styleSetId ? [styleSetId] : [];
  const baseTokens = props.baseTokens ?? (mode === 'dark' ? darkTokens : lightTokens);
  const styleSets: StyleSet[] = runtime.styleSets;

  const root = defineComponent({
    name: 'MicroRendererHost',
    setup() {
      return () => (
        <ElConfigProvider locale={localeZH}>
          <div style={{ width: '100%', height: '100%' }}>
            <RendererRoot
              elements={page.elements}
              elementsMap={page.elementsMap}
              apis={page.apis}
              variables={page.variables}
              dicts={page.dicts}
              config={page.config}
              module={runtime.module}
              styleSets={styleSets}
              styleSetIds={styleSetIds}
              mode={mode}
              baseTokens={baseTokens}
              applyThemeToRoot={false}
              effectsEnabled={props.effectsEnabled !== false}
            />
          </div>
        </ElConfigProvider>
      );
    },
  });

  app = createApp(root).use(createPinia());
  app.mount(target);
}

export async function unmount(): Promise<void> {
  generation += 1;
  teardown();
}
