import type {
  DependencyGroup,
  DependencyItem,
  DependencyKind,
  PageInspectorSnapshot,
  PageInspectorStyleSet,
  ReferenceRecord,
} from './types';

const SOURCE_TYPE_LABELS: Record<string, string> = {
  api: '接口',
  database: '数据库',
  static: '静态数据',
  expression: '表达式',
};

/** 默认值预览：最多 40 字符，避免把整段 mock 数据塞进依赖行 */
function formatValuePreview(value: any): string {
  if (value === undefined) return '';
  let text: string;
  try {
    text = typeof value === 'string' ? value : JSON.stringify(value);
  } catch {
    return '';
  }
  if (text === undefined) return '';
  return text.length > 40 ? `${text.slice(0, 40)}…` : text;
}

interface DependencyDefinition {
  key: string;
  label: string;
  meta?: string;
  description?: string;
}

/**
 * 把引用记录与页面中的资产定义对齐，产出四个依赖分组：
 * 接口 / 变量 / 字典 / 样式集。
 *
 * - 定义侧存在、引用侧为 0 → `unused`
 * - 引用侧存在、定义侧为 0 → `defined: false`（悬空引用，追加在分组末尾）
 * - 样式集目录可能没传入（未加载完）：此时不做悬空判定，只展示 id
 */
export function buildDependencies(
  snapshot: PageInspectorSnapshot,
  references: ReferenceRecord[],
  styleSets?: PageInspectorStyleSet[],
): DependencyGroup[] {
  const referencesByKindKey = new Map<string, ReferenceRecord[]>();
  references.forEach((record) => {
    const groupKey = `${record.kind}|${record.key}`;
    const list = referencesByKindKey.get(groupKey) || [];
    list.push(record);
    referencesByKindKey.set(groupKey, list);
  });
  const referencesOf = (kind: DependencyKind, key: string) => referencesByKindKey.get(`${kind}|${key}`) || [];

  const buildGroup = (kind: DependencyKind, label: string, definitions: DependencyDefinition[]): DependencyGroup => {
    const items: DependencyItem[] = definitions.map((definition) => {
      const referencesOfItem = referencesOf(kind, definition.key);
      return {
        ...definition,
        defined: true,
        unused: referencesOfItem.length === 0,
        references: referencesOfItem,
      };
    });

    const knownKeys = new Set(definitions.map((definition) => definition.key));
    const danglingKeys: string[] = [];
    references
      .filter((record) => record.kind === kind)
      .forEach((record) => {
        if (knownKeys.has(record.key) || danglingKeys.includes(record.key)) return;
        danglingKeys.push(record.key);
      });
    danglingKeys.forEach((key) => {
      const referencesOfItem = referencesOf(kind, key);
      items.push({
        key,
        label: key,
        meta: '页面中不存在该定义',
        defined: false,
        unused: false,
        references: referencesOfItem,
      });
    });

    return {
      kind,
      label,
      items,
      unusedCount: items.filter((item) => item.unused).length,
    };
  };

  const apis = snapshot.apis || {};
  const apiDefinitions: DependencyDefinition[] = Object.entries(apis).map(([apiId, definition]) => {
    const metaParts = [SOURCE_TYPE_LABELS[definition?.sourceType] || definition?.sourceType];
    if (definition?.url) metaParts.push(`${definition.method || 'GET'} ${definition.url}`);
    if (definition?.autoLoad) metaParts.push('自动加载');
    // 回写变量：字段级映射按变量去重列出；存量单变量写法同样展示
    const writeVariables = Array.from(
      new Set(
        (definition?.variableWrites?.length
          ? definition.variableWrites
          : definition?.writeToVariable && definition?.variableName
            ? [{ variable: definition.variableName }]
            : []
        )
          .map((rule) => (rule.variable || '').trim())
          .filter(Boolean),
      ),
    );
    if (writeVariables.length) metaParts.push(`回写变量 ${writeVariables.join('、')}`);
    return {
      key: apiId,
      label: definition?.name || apiId,
      meta: metaParts.filter(Boolean).join(' · '),
      description: definition?.description,
    };
  });

  const variables = snapshot.variables || [];
  const variableDefinitions: DependencyDefinition[] = variables
    .filter((variable) => !!variable?.name)
    .map((variable) => {
      const typeText = variable.type ? String(variable.type) : '未声明类型';
      const preview = formatValuePreview(variable.defaultValue);
      return {
        key: variable.name,
        label: variable.name,
        meta: preview ? `${typeText} · 默认值 ${preview}` : typeText,
        description: variable.description,
      };
    });

  const dicts = snapshot.dicts || [];
  const dictDefinitions: DependencyDefinition[] = dicts
    .filter((dict) => !!dict?.dictType)
    .map((dict) => {
      const snapshotText = dict.items !== undefined ? `本地快照 ${dict.items.length} 项` : '运行时从字典接口拉取';
      return {
        key: dict.dictType,
        label: dict.dictTypeName || dict.dictType,
        meta: `${dict.dictType} · ${snapshotText}`,
        description: dict.description,
      };
    });

  // 样式集只列「被引用到的」：目录本身可能很大，全量列出来没有诊断价值
  const styleSetCatalog = styleSets ? new Map(styleSets.map((styleSet) => [String(styleSet.id), styleSet.name])) : null;
  const styleSetKeys: string[] = [];
  (snapshot.styleSetIds || []).forEach((styleSetId) => {
    const key = String(styleSetId);
    if (!styleSetKeys.includes(key)) styleSetKeys.push(key);
  });
  references
    .filter((record) => record.kind === 'styleSet')
    .forEach((record) => {
      if (!styleSetKeys.includes(record.key)) styleSetKeys.push(record.key);
    });
  const styleSetItems: DependencyItem[] = styleSetKeys.map((key) => {
    const defined = styleSetCatalog ? styleSetCatalog.has(key) : true;
    return {
      key,
      label: styleSetCatalog?.get(key) || key,
      meta: defined ? (styleSetCatalog ? '样式集' : '样式集（目录未加载）') : '页面 / 模块中不存在该样式集',
      defined,
      unused: false,
      references: referencesOf('styleSet', key),
    };
  });
  const styleSetGroup: DependencyGroup = {
    kind: 'styleSet',
    label: '样式集',
    items: styleSetItems,
    unusedCount: 0,
  };

  return [
    buildGroup('api', '接口', apiDefinitions),
    buildGroup('variable', '变量', variableDefinitions),
    buildGroup('dict', '字典', dictDefinitions),
    styleSetGroup,
  ];
}
