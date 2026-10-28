import { CONTENT_CONTAINER_TYPES, DATA_BOUND_TYPES, labelOfType } from './taxonomy';
import type {
  DependencyGroup,
  ElementNode,
  IssueCategory,
  IssueSeverity,
  PageInspectorSnapshot,
  PageInspectorStyleSet,
  PageIssue,
  PageScanResult,
  ReferenceRecord,
} from './types';

const SEVERITY_ORDER: Record<IssueSeverity, number> = { error: 0, warning: 1, info: 2 };
const CATEGORY_ORDER: Record<IssueCategory, number> = { structure: 0, reference: 1, binding: 2, config: 3, runtime: 4 };

const KIND_LABELS: Record<ReferenceRecord['kind'], string> = {
  api: '接口',
  variable: '变量',
  dict: '字典',
  styleSet: '样式集',
};

/** 数据是否有内容：运行时自检判断「接口成功但数据为空」也用它 */
export function hasDataContent(value: any): boolean {
  if (value == null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return true;
}

function elementIssueFields(node: { id: string; name: string; type: string } | null) {
  return node ? { elementId: node.id, elementName: node.name, elementType: node.type } : {};
}

/**
 * 页面检查规则集。
 *
 * 设计原则：
 * - 只报「从当前页面数据能确定」的问题，不做猜测（例如不因为表单字段没填 name 报警 —— 新拖入的表单项默认就没有 name）；
 * - 每条问题尽量带 elementId，让用户能一键定位到画布；
 * - 同一组件对同一资产的重复引用已在 references 阶段合并，这里不会再刷屏。
 */
export function collectIssues(
  snapshot: PageInspectorSnapshot,
  scan: PageScanResult,
  references: ReferenceRecord[],
  dependencies: DependencyGroup[],
  styleSets?: PageInspectorStyleSet[],
): PageIssue[] {
  const elementsMap = snapshot.elementsMap || {};
  const apis = snapshot.apis || {};
  const variableNames = new Set(
    (snapshot.variables || []).map((variable) => variable?.name).filter((name): name is string => !!name),
  );
  const dictTypes = new Set(
    (snapshot.dicts || []).map((dict) => dict?.dictType).filter((dictType): dictType is string => !!dictType),
  );
  const apiIds = new Set(Object.keys(apis));
  const styleSetCatalogKeys = styleSets ? new Set(styleSets.map((styleSet) => String(styleSet.id))) : null;

  const issues: PageIssue[] = [];
  const addIssue = (issue: PageIssue) => issues.push(issue);

  // —— 结构：组件树 / elementsMap 的一致性 ——
  if (scan.nodes.length === 0) {
    addIssue({
      id: 'empty-page',
      severity: 'info',
      category: 'structure',
      title: '页面还没有组件',
      detail: '从左侧组件库拖入组件开始搭建，保存后页面才会产生可渲染的内容。',
    });
  }

  scan.nodes
    .filter((node) => !node.registered)
    .forEach((node) => {
      addIssue({
        id: `missing-map:${node.id}`,
        severity: 'error',
        category: 'structure',
        title: '组件缺少配置条目',
        detail: `组件「${node.name}」在 elementsMap 中找不到对应配置，画布与运行时都不会渲染它。`,
        ...elementIssueFields(node),
      });
    });

  scan.duplicateIds.forEach((elementId) => {
    const node = scan.nodeById.get(elementId) || null;
    addIssue({
      id: `duplicate-id:${elementId}`,
      severity: 'error',
      category: 'structure',
      title: '组件 ID 重复',
      detail: `ID「${elementId}」在组件树中出现多次，只有第一次出现的节点会被渲染，其余会被忽略。`,
      ...elementIssueFields(node),
    });
  });

  scan.orphanMapIds.forEach((elementId) => {
    const entry = elementsMap[elementId];
    addIssue({
      id: `orphan-map:${elementId}`,
      severity: 'warning',
      category: 'structure',
      title: '存在游离的配置条目',
      detail: `配置条目「${entry?.name || labelOfType(entry?.type) || elementId}」不在组件树中，不会渲染，但会随页面一起保存。`,
    });
  });

  scan.nodes
    .filter((node) => CONTENT_CONTAINER_TYPES.has(node.type) && node.childIds.length === 0)
    .forEach((node) => {
      addIssue({
        id: `empty-container:${node.id}`,
        severity: 'info',
        category: 'structure',
        title: '容器内没有子组件',
        detail: `容器「${node.name}」（${labelOfType(node.type)}）目前没有任何子组件，可能尚未完成搭建。`,
        ...elementIssueFields(node),
      });
    });

  // —— 引用：悬空引用 / 未使用资产 ——
  references.forEach((record) => {
    let defined = true;
    if (record.kind === 'api') defined = apiIds.has(record.key);
    else if (record.kind === 'variable') defined = variableNames.has(record.key);
    else if (record.kind === 'dict') defined = dictTypes.has(record.key);
    else if (styleSetCatalogKeys) defined = styleSetCatalogKeys.has(record.key);
    if (defined) return;

    const onlyFormField = record.kind === 'variable' && record.vias.every((via) => via === '表单字段');
    const owner = record.elementId ? `组件「${record.elementName}」` : '页面';
    const target = scan.nodeById.get(record.elementId || '') || null;
    addIssue({
      id: `dangling-${record.kind}:${record.key}:${record.elementId ?? '__page__'}`,
      severity: onlyFormField ? 'info' : 'warning',
      category: 'reference',
      title: onlyFormField ? '表单字段未绑定页面变量' : `引用了不存在的${KIND_LABELS[record.kind]}`,
      detail: onlyFormField
        ? `${owner}的表单字段绑定了未声明的变量「${record.key}」，运行时取不到默认值。`
        : `${owner}通过「${record.vias.join('、')}」引用了未定义的${KIND_LABELS[record.kind]}「${record.key}」。`,
      ...elementIssueFields(target),
    });
  });

  dependencies.forEach((group) => {
    if (group.kind === 'styleSet') return;
    group.items
      .filter((item) => item.unused)
      .forEach((item) => {
        const autoLoadNote =
          group.kind === 'api' && apis[item.key]?.autoLoad
            ? apis[item.key]?.autoLoadElementId
              ? '；它开启了自动加载，但挂载组件已不存在，接口不会自动请求'
              : '，且它开启了自动加载，页面打开时仍会发起请求'
            : '';
        const what = group.kind === 'api' ? '接口' : group.kind === 'variable' ? '变量' : '字典';
        addIssue({
          id: `unused-${group.kind}:${item.key}`,
          severity: 'info',
          category: 'reference',
          title: `${what}未被引用`,
          detail: `${what}「${item.label}」（${item.key}）已定义，但页面中没有组件或页面事件引用它${autoLoadNote}。`,
        });
      });
  });

  // —— 接口配置 ——
  Object.entries(apis).forEach(([apiId, definition]) => {
    // 使用 Mock 数据时运行时不发请求，缺地址不是问题；但 mock 内容不能为空
    const usesMock = definition?.useMock === true;
    if (definition?.sourceType === 'api' && !definition.url && !usesMock) {
      addIssue({
        id: `api-missing-url:${apiId}`,
        severity: 'warning',
        category: 'config',
        title: '接口未配置地址',
        detail: `接口「${definition.name || apiId}」（${apiId}）的源类型是接口，但没有填写请求地址，调用时会失败。`,
      });
    }
    if (definition?.sourceType === 'api' && usesMock && definition.mockData === undefined) {
      addIssue({
        id: `api-mock-missing:${apiId}`,
        severity: 'warning',
        category: 'config',
        title: '已开启 Mock 数据但内容为空',
        detail: `接口「${definition.name || apiId}」（${apiId}）开启了「使用 Mock 数据」，但未配置 Mock 内容，加载时会报错。`,
      });
    }
    // 回写变量：字段级映射（variableWrites）逐条校验；存量单变量写法等价于一条「整体写入」
    const writeRules = definition?.variableWrites?.length
      ? definition.variableWrites
      : definition?.writeToVariable
        ? [{ variable: definition.variableName || '' }]
        : [];
    if (writeRules.some((rule) => !(rule.variable || '').trim())) {
      addIssue({
        id: `api-write-variable-missing:${apiId}`,
        severity: 'warning',
        category: 'config',
        title: '接口回写变量未指定目标',
        detail: `接口「${definition?.name || apiId}」有映射规则没有选择目标变量，这条规则不会写入任何变量。`,
      });
    }
    Array.from(new Set(writeRules.map((rule) => (rule.variable || '').trim()).filter(Boolean)))
      .filter((variable) => !variableNames.has(variable))
      .forEach((variable) => {
        addIssue({
          id: `api-write-variable-unknown:${apiId}:${variable}`,
          severity: 'warning',
          category: 'config',
          title: '接口回写的变量不存在',
          detail: `接口「${definition?.name || apiId}」配置回写到变量「${variable}」，但页面中没有这个变量。`,
        });
      });
    // 挂载型自动加载：绑定的组件必须在组件树里，否则运行时会跳过，接口永远不会自动请求
    const autoLoadElementId = definition?.autoLoadElementId?.trim();
    if (definition?.autoLoad && autoLoadElementId && !scan.nodeById.get(autoLoadElementId)) {
      addIssue({
        id: `api-auto-load-element-missing:${apiId}`,
        severity: 'warning',
        category: 'config',
        title: '自动加载挂载组件不存在',
        detail: `接口「${definition.name || apiId}」（${apiId}）配置为挂载到组件 ${autoLoadElementId}，但组件树里没有这个组件，自动加载会被跳过；请改回「页面加载（默认）」或重新选择组件。`,
      });
    }
  });

  // —— 配置：数据组件未绑定数据 ——
  scan.nodes.forEach((node) => {
    if (!DATA_BOUND_TYPES.has(node.type)) return;
    const entry = elementsMap[node.id];
    const apiRef = entry?.config?.api;
    if (apiRef?.apiId || apiRef?.dictType) return;
    if (hasDataContent(entry?.config?.props?.data)) return;
    const wiredByReference = references.some(
      (record) => record.elementId === node.id && (record.kind === 'api' || record.kind === 'variable'),
    );
    if (wiredByReference) return;
    addIssue({
      id: `unbound-data:${node.id}`,
      severity: 'warning',
      category: 'binding',
      title: '数据组件未绑定数据',
      detail: `组件「${node.name}」（${labelOfType(node.type)}）既没有绑定接口 / 字典，也没有静态数据，运行时会是空状态。`,
      ...elementIssueFields(node),
    });
  });

  // —— 配置：表单项字段名重复 ——
  const fieldNameGroups = new Map<string, ElementNode[]>();
  scan.nodes.forEach((node) => {
    const fieldName = elementsMap[node.id]?.config?.props?.formItem?.name;
    if (typeof fieldName !== 'string' || !fieldName.trim()) return;
    const normalizedName = fieldName.trim();
    const group = fieldNameGroups.get(normalizedName) || [];
    group.push(node);
    fieldNameGroups.set(normalizedName, group);
  });
  fieldNameGroups.forEach((nodes, fieldName) => {
    if (nodes.length < 2) return;
    const names = nodes.map((node) => `「${node.name}」`).join('、');
    addIssue({
      id: `duplicate-field:${fieldName}`,
      severity: 'warning',
      category: 'binding',
      title: '表单项字段名重复',
      detail: `字段名「${fieldName}」被 ${nodes.length} 个表单项共用（${names}），它们会读写同一个变量，可能互相覆盖。`,
      ...elementIssueFields(nodes[0]),
    });
  });

  // —— 配置：事件与动作 ——
  const inspectEvents = (
    events: unknown,
    ownerName: string,
    node: { id: string; name: string; type: string } | null,
  ) => {
    if (!Array.isArray(events) || !events.length) return;
    const emptyEventLabels: string[] = [];
    events.forEach((event: any, eventIndex: number) => {
      const actions = Array.isArray(event?.actions) ? event.actions : [];
      const eventLabel = event?.nickName || event?.eventName || `事件 ${eventIndex + 1}`;
      if (!actions.length) {
        emptyEventLabels.push(eventLabel);
        return;
      }
      actions.forEach((action: any, actionIndex: number) => {
        if (action?.type !== 'callApi' && action?.type !== 'refresh') return;
        if (typeof action?.params?.apiId === 'string' && action.params.apiId) return;
        addIssue({
          id: `event-action-missing-api:${node?.id ?? '__page__'}:${event?.eventName || eventIndex}:${actionIndex}`,
          severity: 'warning',
          category: 'config',
          title: '事件动作缺少接口',
          detail: `${ownerName}的事件「${eventLabel}」中有一个「${action.type === 'refresh' ? '刷新接口' : '调用接口'}」动作没有选择接口，执行时会被跳过。`,
          ...elementIssueFields(node),
        });
      });
    });
    if (emptyEventLabels.length) {
      addIssue({
        id: `empty-event:${node?.id ?? '__page__'}`,
        severity: 'info',
        category: 'config',
        title: '事件未配置动作',
        detail: `${ownerName}的事件「${emptyEventLabels.join('」「')}」还没有配置任何动作，触发后不会有任何效果。`,
        ...elementIssueFields(node),
      });
    }
  };

  scan.nodes.forEach((node) => {
    inspectEvents(elementsMap[node.id]?.config?.events, `组件「${node.name}」`, node);
  });
  inspectEvents(snapshot.config?.events, '页面', null);

  issues.sort(
    (left, right) =>
      SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity] ||
      CATEGORY_ORDER[left.category] - CATEGORY_ORDER[right.category] ||
      left.title.localeCompare(right.title, 'zh-Hans-CN'),
  );

  return issues;
}
