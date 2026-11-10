import type { App, ComponentPublicInstance } from 'vue';
import type { RuntimeSelfCheckCollectedError } from '@free-code/page-inspector';

/**
 * 自检期间要抓的 console 错误前缀；`[DataEngine]` 除外，数据层探针已精确记录。
 */
const CAPTURED_CONSOLE_PREFIXES = ['[FreeRender]', '[structure-script]', '[applyTransforms]'];

/** 与自检无关、只会污染报告的噪声 */
const IGNORED_MESSAGE_PATTERNS = [/^ResizeObserver loop/i, /^\[vite\]/i];

const MAX_COLLECTED_ERRORS = 100;

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

function stackOf(error: unknown): string | undefined {
  return error instanceof Error ? error.stack : undefined;
}

/**
 * 从组件实例反查画布元素；errorHandler 给的是公开实例，只读 `$el / $props / $attrs`。
 */
function resolveElementId(instance: ComponentPublicInstance | null | undefined): string | undefined {
  const raw = instance as any;
  const roots = [raw?.$el, raw?.vnode?.el];
  for (const root of roots) {
    if (!(root instanceof Element)) continue;
    const elementId = root.closest('[data-id]')?.getAttribute('data-id');
    if (elementId) return elementId;
  }
  const candidates = [
    raw?.$props?.element?.id,
    raw?.props?.element?.id,
    raw?.$props?.id,
    raw?.props?.id,
    raw?.$attrs?.['data-id'],
    raw?.attrs?.['data-id'],
  ];
  const matched = candidates.find((value) => typeof value === 'string' && value);
  return matched || undefined;
}

/**
 * 一次性运行时错误采集器：接管 Vue errorHandler 与 window 错误；`dispose()` 完整还原。
 */
export function createRuntimeErrorCollector(app: App): {
  errors: RuntimeSelfCheckCollectedError[];
  dispose: () => void;
} {
  const errors: RuntimeSelfCheckCollectedError[] = [];
  const seen = new Set<string>();

  const record = (error: RuntimeSelfCheckCollectedError) => {
    if (!error.message) return;
    if (IGNORED_MESSAGE_PATTERNS.some((pattern) => pattern.test(error.message))) return;
    const key = `${error.source}|${error.message}|${error.elementId || ''}`;
    if (seen.has(key)) return;
    if (errors.length >= MAX_COLLECTED_ERRORS) return;
    seen.add(key);
    errors.push(error);
  };

  const previousErrorHandler = app.config.errorHandler;
  app.config.errorHandler = (error, instance, info) => {
    record({
      message: messageOf(error),
      stack: stackOf(error),
      source: 'vue',
      elementId: resolveElementId(instance),
      componentName: instance?.$options?.name || info,
      timestamp: Date.now(),
    });
    // 保留原本的控制台可见性（设置了 errorHandler 之后 Vue 不再自己打印）
    console.error(`[RuntimeSelfCheck] 组件运行异常（${info}）:`, error);
    previousErrorHandler?.(error, instance, info);
  };

  const handleWindowError = (event: ErrorEvent) => {
    record({
      message: event.message || messageOf(event.error),
      stack: stackOf(event.error),
      source: 'window',
      timestamp: Date.now(),
    });
  };

  const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    record({
      message: messageOf(event.reason),
      stack: stackOf(event.reason),
      source: 'unhandledrejection',
      timestamp: Date.now(),
    });
  };

  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);

  const originalWarn = console.warn;
  const originalError = console.error;

  const captureConsole = (args: unknown[]) => {
    const head = args[0];
    if (typeof head !== 'string') return;
    const message = head.trim();
    if (!CAPTURED_CONSOLE_PREFIXES.some((prefix) => message.startsWith(prefix))) return;
    const detail = args
      .slice(1)
      .map((item) => (item instanceof Error ? item.message : typeof item === 'string' ? item : ''))
      .filter(Boolean)
      .join(' ');
    record({
      message: detail ? `${message} ${detail}` : message,
      source: 'console',
      timestamp: Date.now(),
    });
  };

  console.warn = (...args: unknown[]) => {
    captureConsole(args);
    originalWarn.apply(console, args);
  };
  console.error = (...args: unknown[]) => {
    captureConsole(args);
    originalError.apply(console, args);
  };

  const dispose = () => {
    app.config.errorHandler = previousErrorHandler;
    window.removeEventListener('error', handleWindowError);
    window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    console.warn = originalWarn;
    console.error = originalError;
  };

  return { errors, dispose };
}
