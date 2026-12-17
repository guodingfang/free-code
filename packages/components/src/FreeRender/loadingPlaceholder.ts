import type { Directive } from 'vue';
import { isPropBinding } from '@free-code/types';
import type {
  ApiRef,
  ComponentLoadingPlaceholderOverride,
  LoadingPlaceholderConfigSource,
  LoadingPlaceholderMode,
} from '@free-code/types';
import { resolveComponentLoadingPlaceholderConfig } from '@free-code/types';
import { usesNativeLoadingState } from '@free-code/types';
import { collectDictTypesFromProps } from './resolveConfig';

export interface LoadingPlaceholderStores {
  states: Record<string, { loading?: boolean } | undefined>;
  definitions?: Record<string, { autoLoad?: boolean } | undefined>;
  dicts: Record<string, { loading?: boolean } | undefined>;
}

export interface LoadingPlaceholderElementConfig {
  api?: Partial<ApiRef> | null;
  props?: unknown;
  loadingPlaceholder?: ComponentLoadingPlaceholderOverride;
}

export interface LoadingPlaceholderElement {
  type?: string;
  config?: LoadingPlaceholderElementConfig;
}

export interface ResolvedElementLoadingPlaceholder {
  /** 元素是否绑定了数据源（api / 字典 / 表达式 / 属性绑定） */
  bound: boolean;
  /** 数据源是否处于加载中（含未开始请求的 autoLoad） */
  dataLoading: boolean;
  /** 是否显示占位（数据加载中 && 配置开启） */
  visible: boolean;
  mode: LoadingPlaceholderMode;
  /** 是否把组件自身的 loading 置 false（通用占位接管，或占位被关闭） */
  suppressInternalLoading: boolean;
}

/** 表单输入类组件：选项加载不遮挡输入框本身，页面默认不显示占位（组件明确开启才显示） */
export const FORM_FIELD_COMPONENT_TYPES: ReadonlySet<string> = new Set([
  'Cascader',
  'CheckBox',
  'DatePicker',
  'DatePickerRange',
  'Input',
  'InputNumber',
  'Radio',
  'Segmented',
  'Select',
  'Slider',
  'Switch',
  'TextArea',
  'TimePicker',
  'TimePickerRange',
  'TreeSelect',
  'Upload',
]);

export function isFormFieldComponentType(type?: string | null): boolean {
  return !!type && FORM_FIELD_COMPONENT_TYPES.has(type);
}

// 必须带属性访问（apis.x.data / apis.x.loading）：普通说明文本里出现 apis.x 不该被当成数据依赖
const API_REF_EXPRESSION = /\b(?:apis|states)\s*(?:\.\s*([A-Za-z_$][\w$-]*)\s*\.|\[\s*(['"])([^'"]+)\2\s*\]\s*\.)/g;

function collectApiIdsFromText(text: string, result: Set<string>): void {
  const pattern = new RegExp(API_REF_EXPRESSION.source, 'g');
  let match: RegExpExecArray | null = pattern.exec(text);
  while (match) {
    const id = match[1] || match[3];
    if (id) result.add(id);
    match = pattern.exec(text);
  }
}

function collectApiIdsFromValue(value: unknown, result: Set<string>, seen: Set<unknown>): void {
  if (typeof value === 'string') {
    collectApiIdsFromText(value, result);
    return;
  }
  if (!value || typeof value !== 'object' || seen.has(value)) return;
  seen.add(value);
  if (isPropBinding(value)) {
    if (value.__bind === 'api' && typeof value.apiId === 'string' && value.apiId) result.add(value.apiId);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => collectApiIdsFromValue(item, result, seen));
    return;
  }
  Object.values(value as Record<string, unknown>).forEach((item) => collectApiIdsFromValue(item, result, seen));
}

export function collectBoundApiIds(config: LoadingPlaceholderElementConfig | undefined): Set<string> {
  const ids = new Set<string>();
  if (!config) return ids;
  const apiId = config.api?.apiId;
  if (typeof apiId === 'string' && apiId) ids.add(apiId);
  collectApiIdsFromValue(config.props, ids, new Set());
  return ids;
}

export function collectBoundDictTypes(config: LoadingPlaceholderElementConfig | undefined): Set<string> {
  const types = new Set<string>();
  if (!config) return types;
  const dictType = config.api?.dictType;
  if (typeof dictType === 'string' && dictType) types.add(dictType);
  collectDictTypesFromProps(config.props).forEach((item) => types.add(item));
  return types;
}

export function isElementDataLoading(
  config: LoadingPlaceholderElementConfig | undefined,
  stores: LoadingPlaceholderStores,
): boolean {
  if (!config || !stores) return false;
  for (const apiId of collectBoundApiIds(config)) {
    const state = stores.states?.[apiId];
    if (state?.loading === true) return true;
    // autoLoad 在 nextTick 后才建 state：这段空窗同样是「未加载」
    if (!state && stores.definitions?.[apiId]?.autoLoad === true) return true;
  }
  for (const dictType of collectBoundDictTypes(config)) {
    if (stores.dicts?.[dictType]?.loading === true) return true;
  }
  return false;
}

export function resolveElementLoadingPlaceholder(
  entry: LoadingPlaceholderElement | undefined,
  pageProps: LoadingPlaceholderConfigSource | null | undefined,
  stores: LoadingPlaceholderStores,
): ResolvedElementLoadingPlaceholder {
  const config = entry?.config;
  const bound = collectBoundApiIds(config).size > 0 || collectBoundDictTypes(config).size > 0;
  const formControl = isFormFieldComponentType(entry?.type);
  const resolved = resolveComponentLoadingPlaceholderConfig(pageProps, config?.loadingPlaceholder, {
    nativeDefaultMode: usesNativeLoadingState(entry?.type),
    pageDefaultApplies: !formControl,
  });
  if (formControl && !resolved.enabled) {
    return { bound, dataLoading: false, visible: false, mode: resolved.mode, suppressInternalLoading: false };
  }
  const dataLoading = isElementDataLoading(config, stores);
  return {
    bound,
    dataLoading,
    visible: dataLoading && resolved.enabled,
    mode: resolved.mode,
    suppressInternalLoading: dataLoading,
  };
}

export interface LoadingPlaceholderDirectiveValue {
  loading?: boolean;
  mode?: LoadingPlaceholderMode;
}

const STYLE_ELEMENT_ID = 'data-fc-loading-placeholder-style';

const LOADING_PLACEHOLDER_STYLES = `
.fc-loading-placeholder {
  position: absolute;
  inset: 0;
  z-index: 999;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  overflow: hidden;
  border-radius: inherit;
  box-sizing: border-box;
  pointer-events: none;
  background: var(--background-color, #ffffff);
  color: var(--foreground-color-secondary, #606266);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.4;
}
.fc-loading-placeholder--skeleton {
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: 10px;
  padding: 14px;
}
.fc-loading-placeholder--loading {
  /* loading 用半透明蒙版：底下的内容仍可见，且占位层 pointer-events: none 不拦交互 */
  background: color-mix(in srgb, var(--background-color, #ffffff) 55%, transparent);
}
.fc-loading-placeholder-line {
  display: block;
  height: 12px;
  border-radius: 4px;
  background: linear-gradient(
    90deg,
    var(--background-color-subtle, #f2f3f5) 25%,
    var(--background-color-active, #e4e7ed) 37%,
    var(--background-color-subtle, #f2f3f5) 63%
  );
  background-size: 400% 100%;
  animation: fc-loading-placeholder-shimmer 1.4s ease infinite;
}
.fc-loading-placeholder-spinner {
  width: 16px;
  height: 16px;
  flex: none;
  border-radius: 50%;
  border: 2px solid var(--border-color-light, #e4e7ed);
  border-top-color: var(--primary-color, #409eff);
  box-sizing: border-box;
  animation: fc-loading-placeholder-spin 0.8s linear infinite;
}
.fc-loading-placeholder-text {
  white-space: nowrap;
}
@keyframes fc-loading-placeholder-shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}
@keyframes fc-loading-placeholder-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .fc-loading-placeholder-line,
  .fc-loading-placeholder-spinner {
    animation: none;
  }
}
`;

interface PlaceholderHostState {
  mode: LoadingPlaceholderMode;
  overlay: HTMLElement;
  restorePosition: string | null;
  restoreIsolation: string | null;
}

const hostStates = new WeakMap<HTMLElement, PlaceholderHostState>();

function ensureLoadingPlaceholderStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ELEMENT_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = LOADING_PLACEHOLDER_STYLES;
  document.head.appendChild(style);
}

function createOverlay(mode: LoadingPlaceholderMode): HTMLElement {
  const overlay = document.createElement('div');
  overlay.className = `fc-loading-placeholder fc-loading-placeholder--${mode}`;
  overlay.setAttribute('data-fc-loading-placeholder', mode);
  overlay.setAttribute('aria-hidden', 'true');
  if (mode === 'loading') {
    const spinner = document.createElement('span');
    spinner.className = 'fc-loading-placeholder-spinner';
    const text = document.createElement('span');
    text.className = 'fc-loading-placeholder-text';
    text.textContent = '加载中…';
    overlay.append(spinner, text);
  } else {
    [100, 76, 56].forEach((width) => {
      const line = document.createElement('span');
      line.className = 'fc-loading-placeholder-line';
      line.style.width = `${width}%`;
      overlay.appendChild(line);
    });
  }
  return overlay;
}

function removeOverlay(target: HTMLElement): void {
  const state = hostStates.get(target);
  if (!state) return;
  state.overlay.remove();
  if (state.restorePosition !== null) target.style.position = state.restorePosition;
  if (state.restoreIsolation !== null) target.style.isolation = state.restoreIsolation;
  hostStates.delete(target);
}

function reconcile(target: HTMLElement, value: LoadingPlaceholderDirectiveValue | undefined): void {
  if (!(target instanceof HTMLElement)) return;
  // 异步组件未解析时的空占位根节点不画骨架：否则会先在小占位块上显示一次、组件就绪后再重来一次
  if (target.hasAttribute('data-fc-async-fallback')) {
    removeOverlay(target);
    return;
  }
  const mode = value?.mode === 'loading' || value?.mode === 'skeleton' ? value.mode : null;
  if (value?.loading !== true || !mode) {
    removeOverlay(target);
    return;
  }
  const existing = hostStates.get(target);
  if (existing && existing.mode === mode) {
    if (existing.overlay.parentNode !== target) target.appendChild(existing.overlay);
    return;
  }
  if (existing) removeOverlay(target);
  ensureLoadingPlaceholderStyles();
  const computed = window.getComputedStyle(target);
  const positionChanged = computed.position === 'static';
  const isolationChanged = computed.isolation !== 'isolate';
  const restorePosition = positionChanged ? target.style.position : null;
  const restoreIsolation = isolationChanged ? target.style.isolation : null;
  if (positionChanged) target.style.position = 'relative';
  if (isolationChanged) target.style.isolation = 'isolate';
  const overlay = createOverlay(mode);
  target.appendChild(overlay);
  hostStates.set(target, { mode, overlay, restorePosition, restoreIsolation });
}

/** 将骨架屏 / loading 覆盖层挂到组件根节点；不改布局、不拦截画布拖拽与点击 */
export const vLoadingPlaceholder: Directive<HTMLElement, LoadingPlaceholderDirectiveValue | undefined> = {
  mounted(target, binding) {
    reconcile(target, binding.value);
  },
  updated(target, binding) {
    reconcile(target, binding.value);
  },
  unmounted(target) {
    removeOverlay(target);
  },
};
