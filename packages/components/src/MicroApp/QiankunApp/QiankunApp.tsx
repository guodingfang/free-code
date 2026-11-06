import { computed, defineComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { ComponentType } from '@free-code/types';
import { ElAlert, ElEmpty } from 'element-plus';
import { loadMicroApp, type MicroApp } from 'qiankun';
import { BaseComponent } from '../../Abstract';
import { parseJsonObject } from '../shared/parseJsonObject';

type MountStatus = 'idle' | 'loading' | 'mounted' | 'error';

const DEFAULT_HEIGHT = 480;

const resolveHeight = (height: unknown): number => {
  const value = Number(height);
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_HEIGHT;
};

const stageStyle = (height: number, border: boolean): Record<string, any> => ({
  minHeight: `${height}px`,
  position: 'relative',
  overflow: 'hidden',
  border: border ? '1px solid var(--border-color-light)' : 'none',
  borderRadius: border ? '6px' : '0',
  background: 'var(--background-color)',
});

const placeholderStyle: Record<string, any> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '160px',
  border: '1px dashed var(--border-color-light)',
  borderRadius: '6px',
};

const loadingStyle: Record<string, any> = {
  position: 'absolute',
  inset: '0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'var(--background-color)',
  color: 'var(--el-text-color-secondary)',
  fontSize: '13px',
  pointerEvents: 'none',
};

/**
 * 乾坤子应用：用 loadMicroApp 直接把子应用挂到组件容器里，不走 registerMicroApps 的路由匹配。
 * 每次入口 / 沙箱配置变化都完整卸载再挂载，避免沙箱与样式隔离残留。
 */
export default defineComponent<
  ComponentType & { componentRef: any; onReady?: (...args: any[]) => any; onError?: (...args: any[]) => any }
>({
  props: { ...BaseComponent.props, onReady: Function, onError: Function },
  setup(props) {
    const stageRef = ref<HTMLElement | null>(null);
    const status = ref<MountStatus>('idle');
    const errorMessage = ref('');
    let instance: MicroApp | null = null;
    // 配置连续变更时旧的一次挂载可能晚于新的完成，用序号丢弃过期结果
    let sequence = 0;

    const settings = computed(() => (props.config?.props || {}) as Record<string, any>);

    const signature = computed(() =>
      JSON.stringify({
        entry: String(settings.value.entry ?? '').trim(),
        name: String(settings.value.name ?? '').trim(),
        appProps: settings.value.props ?? '',
        sandbox: settings.value.sandbox !== false,
        styleIsolation: !!settings.value.experimentalStyleIsolation,
      }),
    );

    const unmountInstance = async () => {
      const current = instance;
      instance = null;
      if (!current) return;
      try {
        await current.unmount();
      } catch (error) {
        console.warn('[QiankunApp] 子应用卸载失败', error);
      }
    };

    const start = async () => {
      sequence += 1;
      const currentSequence = sequence;
      await unmountInstance();
      if (currentSequence !== sequence) return;

      const container = stageRef.value;
      if (!container) return;
      const current = settings.value;
      const entry = String(current.entry ?? '').trim();
      const appName = String(current.name ?? '').trim() || `micro-app-${props.id}`;
      if (!entry) {
        status.value = 'idle';
        errorMessage.value = '';
        return;
      }

      const { value: appProps, invalid } = parseJsonObject(current.props);
      if (invalid) {
        status.value = 'error';
        errorMessage.value = 'props 不是合法的 JSON 对象，已跳过挂载。';
        props.onError?.({ name: appName, entry, message: errorMessage.value });
        return;
      }

      status.value = 'loading';
      errorMessage.value = '';
      // 上次卸载异常时容器里可能残留旧节点
      container.innerHTML = '';
      try {
        const app = loadMicroApp(
          { name: appName, entry, container, props: appProps },
          {
            sandbox:
              current.sandbox === false ? false : { experimentalStyleIsolation: !!current.experimentalStyleIsolation },
            singular: false,
          },
        );
        instance = app;
        await app.mountPromise;
        // 过期挂载自己卸掉，否则会和新的实例同时留在页面上
        if (currentSequence !== sequence) {
          await app.unmount().catch(() => undefined);
          return;
        }
        status.value = 'mounted';
        props.onReady?.({ name: appName, entry });
      } catch (error) {
        if (currentSequence !== sequence) return;
        status.value = 'error';
        errorMessage.value = error instanceof Error ? error.message : String(error);
        props.onError?.({ name: appName, entry, message: errorMessage.value });
      }
    };

    const stop = async () => {
      sequence += 1;
      await unmountInstance();
    };

    onMounted(() => {
      void start();
    });
    onBeforeUnmount(() => {
      void stop();
    });
    watch(signature, () => void nextTick(start), { flush: 'post' });

    return () => {
      const { id, type, componentRef, config } = props;
      const current = settings.value;
      const entry = String(current.entry ?? '').trim();
      const height = resolveHeight(current.height);
      const bordered = current.border !== false;

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          {status.value === 'error' && (
            <ElAlert
              type="error"
              title="子应用加载失败"
              description={errorMessage.value}
              showIcon={false}
              closable={false}
              style={{ marginBottom: '8px' }}
            />
          )}
          {entry ? (
            <div style={{ position: 'relative' }}>
              <div ref={stageRef} data-micro-app-container style={stageStyle(height, bordered)} />
              {status.value === 'loading' && <div style={loadingStyle}>子应用加载中…</div>}
            </div>
          ) : (
            <div style={placeholderStyle}>
              <ElEmpty description="请配置子应用入口地址" imageSize={60} />
            </div>
          )}
        </div>
      );
    };
  },
});
