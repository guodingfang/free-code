/** `/ai/config` 返回的场景条目（只取探测用到的字段） */
export interface AiSceneLike {
  code?: string;
  name?: string;
}

/**
 * 场景探测：只从 `/ai/config` 返回的 `scenes` 里挑，前端不硬编码未知 scene。
 *
 * `exact` 用于已知的正式编码；`patterns` 是后端换命名时的兜底。两者都没命中时
 * 入口保持可见但不可发送，并把当前可用场景列出来。
 */
export interface AiSceneRule {
  label: string;
  exact: string[];
  patterns: RegExp[];
}

export function findAiScene<T extends AiSceneLike>(
  scenes: readonly T[] | null | undefined,
  rule: AiSceneRule,
): T | null {
  const list = scenes || [];
  const normalized = list.map((scene) => ({ scene, code: String(scene.code || '').toLowerCase() }));
  for (const code of rule.exact) {
    const hit = normalized.find((item) => item.code === code.toLowerCase());
    if (hit) return hit.scene;
  }
  for (const pattern of rule.patterns) {
    const hit = normalized.find((item) => item.code && pattern.test(item.code));
    if (hit) return hit.scene;
  }
  return null;
}

export function describeAvailableScenes(scenes: readonly AiSceneLike[] | null | undefined): string {
  return (scenes || [])
    .map((scene) => scene.name || scene.code)
    .filter(Boolean)
    .join('、');
}

/** 接口配置生成：文档 / cURL / 样例响应 → 入参、契约、响应映射 */
export const API_DRAFT_SCENE: AiSceneRule = {
  label: '接口配置生成',
  exact: ['api_generate', 'api_draft_generate', 'api_definition_generate', 'datasource_generate', 'interface_generate'],
  patterns: [/(api|interface|datasource).*generate/i, /generate.*(api|interface|datasource)/i],
};

/** 表格列 / 图表结构生成 */
export const STRUCTURE_SCENE: AiSceneRule = {
  label: '组件结构生成',
  exact: [
    'structure_generate',
    'component_structure_generate',
    'table_columns_generate',
    'chart_grids_generate',
    'columns_generate',
  ],
  patterns: [
    /(structure|columns?|grids?|chart|series).*generate/i,
    /generate.*(structure|columns?|grids?|chart|series)/i,
  ],
};

/** Mock 数据生成 */
export const MOCK_SCENE: AiSceneRule = {
  label: 'Mock 数据生成',
  exact: ['mock_generate', 'mock_data_generate', 'fake_data_generate'],
  patterns: [/mock.*generate/i, /generate.*mock/i],
};

/** 事件动作链生成：组件事件 → 有序动作（调用接口 / 刷新 / 提示 / 重置变量） */
export const ACTION_SCENE: AiSceneRule = {
  label: '事件动作生成',
  exact: ['action_generate', 'event_action_generate', 'actions_generate', 'event_flow_generate'],
  patterns: [/(action|actions|event|workflow|flow).*generate/i, /generate.*(action|actions|event|workflow|flow)/i],
};

/** 出参契约补全：字段树 + 样例 → 中文字段含义 / 枚举 / 分页指针 */
export const CONTRACT_SCENE: AiSceneRule = {
  label: '契约补全',
  exact: ['contract_generate', 'contract_complete', 'contract_completion', 'api_contract_generate'],
  patterns: [/contract.*(generate|complete)/i, /(generate|complete).*contract/i],
};

/** 页面变量生成：已绑定字段 / 查询条件 → 变量清单 */
export const VARIABLE_SCENE: AiSceneRule = {
  label: '变量生成',
  exact: ['variable_generate', 'variables_generate', 'page_variable_generate'],
  patterns: [/(variable|variables).*generate/i, /generate.*(variable|variables)/i],
};

/** 页面字典生成：字段枚举 / 业务说明 → 字典与条目 */
export const DICT_SCENE: AiSceneRule = {
  label: '字典生成',
  exact: ['dict_generate', 'dicts_generate', 'dictionary_generate', 'dict_items_generate'],
  patterns: [/(dict|dicts|dictionary).*generate/i, /generate.*(dict|dicts|dictionary)/i],
};

/** 页面诊断：检查 / 自检结果 → 根因与修复建议 */
export const DIAGNOSE_SCENE: AiSceneRule = {
  label: '页面诊断',
  exact: ['page_diagnose', 'diagnose', 'page_check_diagnose', 'inspection_diagnose', 'health_diagnose'],
  patterns: [
    /(diagnose|diagnosis).*(page|check|inspection|health)?/i,
    /(page|check|inspection|health).*(diagnose|diagnosis)/i,
  ],
};

/** 页面文案 / 字段标签批量生成 */
export const COPY_SCENE: AiSceneRule = {
  label: '文案生成',
  exact: ['copy_generate', 'copywriting_generate', 'label_generate', 'wording_generate'],
  patterns: [/(copy|copywriting|label|wording).*generate/i, /generate.*(copy|copywriting|label|wording)/i],
};

/** 样式集 / 主题 token 生成（admin） */
export const STYLE_SCENE: AiSceneRule = {
  label: '样式集生成',
  exact: ['style_generate', 'style_set_generate', 'style-set-generate', 'styleset_generate', 'theme_generate'],
  patterns: [/style.*(set|theme|token)/i, /(set|theme|token).*generate/i],
};
