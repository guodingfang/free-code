import { isPropBinding } from '@free-code/types';
import type { PageInspectorSnapshot, PageScanResult, ReferenceKind, ReferenceRecord } from './types';

/** 递归把值转成可扫描的文本；循环引用等异常直接返回空串 */
function collectText(value: any): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

/**
 * 扫描页面中所有「组件 / 页面 → 接口、变量、字典、样式集」的引用。
 *
 * 覆盖的引用形态与运行时 / 编辑器写入侧一一对应：
 * - 声明式绑定 `config.api = { apiId | dictType }`；
 * - 属性绑定描述符 `{ __bind: 'var' | 'api' | 'dict' }`（可嵌套，如 formWrap.options）；
 * - 表达式 `{{ vars.name }}` / `{{ vars["中文名"] }}` / `{{ apis.id }}`（点号与下标两种写法）；
 * - 表单字段 `config.props.formItem.name ↔ vars[name]`（见 useFieldValue 的约定）；
 * - 事件动作 `callApi` / `refresh` 的 `params.apiId`；
 * - 挂载型自动加载 `api.autoLoadElementId`（接口 → 组件，由该组件挂载触发）；
 * - 元素级 / 页面级样式集。
 */
export function collectReferences(snapshot: PageInspectorSnapshot, scan: PageScanResult): ReferenceRecord[] {
  const elementsMap = snapshot.elementsMap || {};
  const recordMap = new Map<string, ReferenceRecord>();

  const addReference = (
    kind: ReferenceKind,
    key: string | null | undefined,
    node: { id: string; name: string; type: string } | null,
    via: string,
  ) => {
    const normalizedKey = typeof key === 'string' ? key.trim() : '';
    if (!normalizedKey) return;
    const elementId = node?.id ?? null;
    const recordId = `${kind}|${normalizedKey}|${elementId ?? '__page__'}`;
    let record = recordMap.get(recordId);
    if (!record) {
      record = {
        kind,
        key: normalizedKey,
        elementId,
        elementName: node?.name ?? '页面',
        elementType: node?.type,
        vias: [],
      };
      recordMap.set(recordId, record);
    }
    if (!record.vias.includes(via)) record.vias.push(via);
  };

  /** 表达式引用：点号（ASCII 名）与下标（中文 / 特殊字符名）两种写法都收录 */
  const scanExpressions = (text: string, node: { id: string; name: string; type: string } | null, via: string) => {
    for (const match of text.matchAll(/vars\.([A-Za-z0-9_$]+)|vars\s*\[\s*(['"])(.*?)\2\s*\]/g)) {
      addReference('variable', match[1] || match[3], node, via);
    }
    for (const match of text.matchAll(/apis\.([A-Za-z0-9_$-]+)|apis\s*\[\s*(['"])(.*?)\2\s*\]/g)) {
      addReference('api', match[1] || match[3], node, via);
    }
  };

  scan.nodes.forEach((node) => {
    const entry = elementsMap[node.id];
    if (!entry) return;
    const config = entry.config;
    if (!config) return;

    // 1) 声明式数据绑定（apiId 优先于 dictType，与运行时一致）
    const apiRef = config.api;
    if (apiRef && typeof apiRef === 'object') {
      if (typeof apiRef.apiId === 'string' && apiRef.apiId) {
        addReference('api', apiRef.apiId, node, '数据绑定');
      } else if (typeof apiRef.dictType === 'string' && apiRef.dictType) {
        addReference('dict', apiRef.dictType, node, '字典绑定');
      }
    }

    // 2) 属性绑定描述符（可嵌套）
    const walkBindings = (value: any) => {
      if (isPropBinding(value)) {
        if (value.__bind === 'var' && value.varKey) addReference('variable', value.varKey, node, '属性绑定');
        else if (value.__bind === 'api' && value.apiId) addReference('api', value.apiId, node, '属性绑定');
        else if (value.__bind === 'dict' && value.dictType) addReference('dict', value.dictType, node, '属性绑定');
        return;
      }
      if (Array.isArray(value)) {
        value.forEach(walkBindings);
      } else if (value && typeof value === 'object') {
        Object.values(value).forEach(walkBindings);
      }
    };
    walkBindings(config.props);

    // 3) 表达式引用（props / events / api / source 里的字符串）
    const textParts = [config.props, config.events, config.api, config.source, (entry as any).api].filter(
      (part) => part !== undefined && part !== null,
    );
    scanExpressions(textParts.map(collectText).join('|'), node, '表达式');

    // 4) 表单项字段名 ↔ 页面变量（无文本标记，只能按 formItem.name 归属）
    const fieldName = config.props?.formItem?.name;
    if (typeof fieldName === 'string' && fieldName.trim()) {
      const rootName = fieldName.trim().split('.')[0];
      addReference('variable', rootName, node, '表单字段');
    }

    // 5) 事件动作里的接口调用 / 刷新 / 变量重置
    const events = Array.isArray(config.events) ? config.events : [];
    events.forEach((event) => {
      const actions = Array.isArray(event?.actions) ? event.actions : [];
      actions.forEach((action) => {
        if (action?.type === 'resetVariable') {
          const paths: unknown[] = Array.isArray(action?.params?.paths)
            ? action.params.paths
            : action?.params?.path
              ? [action.params.path]
              : [];
          paths.forEach((path) => {
            if (typeof path === 'string' && path.trim()) {
              addReference('variable', path.trim().split('.')[0], node, '重置变量');
            }
          });
          return;
        }
        if (action?.type !== 'callApi' && action?.type !== 'refresh') return;
        const apiId = action?.params?.apiId;
        if (typeof apiId !== 'string' || !apiId) return;
        addReference('api', apiId, node, action.type === 'refresh' ? '刷新接口' : '调用接口');
      });
    });

    // 6) 元素级样式集
    if (config.styleSetId) addReference('styleSet', String(config.styleSetId), node, '元素样式集');
  });

  // —— 页面级引用：页面事件、页面表达式、页面样式集 ——
  // 另：挂载型自动加载——接口绑定到某个组件，由该组件挂载触发（只靠它触发的接口不应算「未被引用」）
  Object.entries(snapshot.apis || {}).forEach(([apiId, definition]) => {
    const elementId = definition?.autoLoadElementId?.trim();
    if (!definition?.autoLoad || !elementId) return;
    const node = scan.nodeById.get(elementId);
    if (!node) return; // 悬空绑定由 issues 单独报警
    addReference('api', apiId, node, '自动加载挂载');
  });

  const pageConfig = snapshot.config;
  const pageEvents = Array.isArray(pageConfig?.events) ? pageConfig.events : [];
  pageEvents.forEach((event) => {
    const actions = Array.isArray(event?.actions) ? event.actions : [];
    actions.forEach((action) => {
      if (action?.type === 'resetVariable') {
        const paths: unknown[] = Array.isArray(action?.params?.paths)
          ? action.params.paths
          : action?.params?.path
            ? [action.params.path]
            : [];
        paths.forEach((path) => {
          if (typeof path === 'string' && path.trim()) {
            addReference('variable', path.trim().split('.')[0], null, '页面事件重置变量');
          }
        });
        return;
      }
      if (action?.type !== 'callApi' && action?.type !== 'refresh') return;
      const apiId = action?.params?.apiId;
      if (typeof apiId !== 'string' || !apiId) return;
      addReference('api', apiId, null, '页面事件');
    });
  });

  scanExpressions(
    [pageConfig?.props, pageConfig?.events, pageConfig?.api, snapshot.events].map(collectText).join('|'),
    null,
    '页面表达式',
  );

  (Array.isArray(snapshot.styleSetIds) ? snapshot.styleSetIds : []).forEach((styleSetId) => {
    addReference('styleSet', String(styleSetId), null, '页面样式集');
  });

  return Array.from(recordMap.values());
}
