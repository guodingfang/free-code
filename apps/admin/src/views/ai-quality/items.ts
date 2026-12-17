import type { Item, ItemLayer, ItemSource, ItemStatus, ItemType, ItemVerdict } from '../../api/modules/aiItems';

/**
 * 记忆台账的展示口径：枚举文案、效果判定、表单校验。
 *
 * 纯模块（不 import `@/api`），单测可以直接引。
 * 三条必须按这里的口径渲染的规则（见后端对接文档 §3.1）：
 * 1. `effectDelta` 负数才是变好（它是「错误率差」，不是「改善幅度」）；
 * 2. `verdict=unmeasurable` 要显示「不可度量」+ `effectNote`，不能写成「观察中」；
 * 3. `injectionCount` 是累计注入，`effectSamples` 是当前窗口样本数，两者不能互相解释。
 *
 * 第二轮（2026-12-01）后：注入段落由 `kind` 决定（缺陷段 / 额外要求段），
 * `type` 只随正文长度自动推导，**不再让人选**，提交也不再传。
 */

/** 效果判定最少样本数：低于它就只是「观察中」 */
export const ITEM_VERDICT_MIN_SAMPLES = 30;

/** 正文上限：后端 `type` 由长度推导（≤200 → RULE，>200 → VARIANT），两者共用 2000 这条硬上限 */
export const ITEM_TEXT_MAX = 2000;
/** 单句档的分界：超过它后端会自动存成 VARIANT，只影响长度上限与默认投递层 */
export const ITEM_TEXT_SINGLE_MAX = 200;

/** 长度档只做展示：`RULE` / `VARIANT` 是后端按长度算出来的，不是人选的 */
export const ITEM_TEXT_LIMIT: Record<ItemType, number> = {
  RULE: ITEM_TEXT_SINGLE_MAX,
  VARIANT: ITEM_TEXT_MAX,
  // 范例不落库（由知识域实时检索），这里只是枚举值
  EXEMPLAR: ITEM_TEXT_MAX,
};

/**
 * 默认投递层按「这条在说什么」给：
 * 缺陷约束是写代码时要绕开的坑，生成/修复阶段就要在；额外要求要在规划阶段就参与组合。
 */
export const ITEM_DEFAULT_LAYERS_BY_INTENT: Record<'defect' | 'requirement', ItemLayer[]> = {
  defect: ['act'],
  requirement: ['plan', 'act'],
};

/** 缺陷段 kind：注入时挂 `[本平台已知缺陷]` 标题；其余挂 `[额外要求]` */
export const DEFECT_KINDS = [
  'PROP_TYPE',
  'UNKNOWN_PROP',
  'UNKNOWN_DICT',
  'CHILD_TYPE',
  'SCHEMA_SHAPE',
  'ELEMENT_ID',
  'DATA_BINDING',
] as const;

export const ITEM_STATUS_LABEL: Record<ItemStatus, string> = {
  pending: '待处理',
  active: '生效中',
  retired: '已停用',
};

export const ITEM_STATUS_DESC: Record<ItemStatus, string> = {
  pending: '可能是自动挖到的候选，也可能是「还没有正文」的待办；都不会注入',
  active: '会进入后续生成的注入上下文',
  retired: '不再注入；可以恢复（唯一例外是已固化进系统提示的项）',
};

export const ITEM_SOURCE_LABEL: Record<ItemSource, string> = {
  'auto-metric': '自动挖掘',
  'auto-eval': '评测挖掘',
  'auto-sample': '页面差异',
  'auto-suggestion': '建议采纳',
  manual: '人工',
};

export const ITEM_SOURCE_HINT: Record<ItemSource, string> = {
  'auto-metric': '线上失败签名挖的：证据够会自动启用，效果变差会自动停用',
  'auto-eval': '评测失败断言挖的：一律待处理，需要人确认',
  'auto-sample': '人改 AI 初稿产生的页面差异挖的：一律待处理，需要人确认',
  'auto-suggestion': '历史遗留：从已下线的「改进建议」采纳转来的，采纳时即生效',
  manual: '人工写的：永不被机器改动',
};

/**
 * 列表主标签要显示**这条在说什么**，不是长度档：同一句话放错段落，
 * 模型读法完全不同（缺陷段是「绕开坑」，额外要求段是「多做这件事」）。
 */
export const ITEM_INTENT_LABEL: Record<string, string> = {
  PROP_TYPE: '平台缺陷',
  UNKNOWN_PROP: '平台缺陷',
  UNKNOWN_DICT: '平台缺陷',
  CHILD_TYPE: '平台缺陷',
  SCHEMA_SHAPE: '平台缺陷',
  ELEMENT_ID: '平台缺陷',
  DATA_BINDING: '平台缺陷',
  REQUIREMENT: '额外要求',
};

export function itemIntentGroup(kind: string): 'defect' | 'requirement' {
  return (DEFECT_KINDS as readonly string[]).includes(kind) ? 'defect' : 'requirement';
}

/** 列表主标签：认不出的 kind 按「额外要求」处理（缺省段就是它） */
export function itemIntentLabel(kind: string): string {
  return ITEM_INTENT_LABEL[kind] ?? '额外要求';
}

/** 表单里「这条在说什么」的补充说明；缺陷类说的是「模型会绕开什么」 */
export const ITEM_KIND_DESC: Record<string, string> = {
  REQUIREMENT: '这次生成要多做的事，注入时挂「额外要求」段',
  UNKNOWN_PROP: '组件契约里没有这个属性，模型写了就是 warning',
  PROP_TYPE: '属性类型写错（如把 boolean 写成字符串）',
  UNKNOWN_DICT: '引用了不存在的字典',
  DATA_BINDING: '数据组件没绑来源，用户打开是空壳',
  CHILD_TYPE: '子组件类型不合法（容器里放了不允许的组件）',
  SCHEMA_SHAPE: 'Schema 顶层结构 / 字段层级不对',
  ELEMENT_ID: '元素 id 引用错了（指向不存在的元素）',
};

/** 表单里让人选「这条在说什么」——它决定注入时挂哪个段落标题 */
export const KIND_INTENT_OPTIONS = [
  { value: 'REQUIREMENT', label: '额外要求（这次要多做什么）', group: 'requirement' as const },
  { value: 'UNKNOWN_PROP', label: '平台缺陷（这个属性不存在，别写）', group: 'defect' as const },
  { value: 'PROP_TYPE', label: '平台缺陷（属性类型写错了）', group: 'defect' as const },
  { value: 'UNKNOWN_DICT', label: '平台缺陷（这个字典不存在）', group: 'defect' as const },
  { value: 'DATA_BINDING', label: '平台缺陷（数据组件必须绑来源）', group: 'defect' as const },
  { value: 'CHILD_TYPE', label: '平台缺陷（父子结构要放对）', group: 'defect' as const },
  { value: 'SCHEMA_SHAPE', label: '平台缺陷（Schema 形状不对）', group: 'defect' as const },
  { value: 'ELEMENT_ID', label: '平台缺陷（元素 id 引用错了）', group: 'defect' as const },
];

/** 列表筛选：按语义分组，不用改接口 */
export const INTENT_FILTER_OPTIONS = [
  { value: 'defect', label: '平台缺陷' },
  { value: 'requirement', label: '额外要求' },
] as const;

/** 详情里才需要展示长度档，文案只说长度，不说语义 */
export const ITEM_TYPE_LABEL: Record<ItemType, string> = {
  RULE: '单句',
  VARIANT: '整段',
  EXEMPLAR: '范例',
};

export const ITEM_TYPE_HINT: Record<ItemType, string> = {
  RULE: `≤${ITEM_TEXT_SINGLE_MAX} 字（超过会自动存成「整段」），以「- 」开头逐条列出，按 layers 投递`,
  VARIANT: `>${ITEM_TEXT_SINGLE_MAX} 字、≤${ITEM_TEXT_MAX} 字；同样按 layers 投递 —— 段落由 kind 决定，不由长度决定`,
  EXEMPLAR: '不落库：范例由知识域实时检索，这里只是枚举值',
};

export const ITEM_LAYER_LABEL: Record<ItemLayer, string> = {
  plan: '规划',
  act: '生成',
  reason: '决策',
};

export const ITEM_LAYER_HINT: Record<ItemLayer, string> = {
  plan: '规划（page_plan）：组件组合在这一步定死，需求类必须进',
  act: '生成 / 修改 / 修复：写 props、绑数据',
  reason: 'Agent 的 ReAct 决策：只有 256 token 输出预算，只放「选哪个动作」类约束',
};

/** 已知 kind 的中文含义；认不出时原样显示枚举值，不编造 */
export const ITEM_KIND_LABEL: Record<string, string> = {
  PROP_TYPE: '属性类型',
  UNKNOWN_PROP: '未声明属性',
  UNKNOWN_DICT: '未声明字典',
  CHILD_TYPE: '子组件类型',
  DATA_BINDING: '数据绑定',
  SCHEMA_SHAPE: '结构形状',
  ELEMENT_ID: '元素引用',
  REQUIREMENT: '需求',
  EVAL_CHECK: '评测断言',
  ACTION: '动作',
};

export const ITEM_KIND_OPTIONS = Object.keys(ITEM_KIND_LABEL);

export const ITEM_VERDICT_LABEL: Record<ItemVerdict, string> = {
  pending: '观察中',
  effective: '有效',
  no_effect: '无明显差异',
  worse: '更差',
  unmeasurable: '不可度量',
  unknown: '暂无判定',
};

/** worse 用橙色而不是红色：它是「该停用」的信号，不是页面崩了 */
export const ITEM_VERDICT_CLASS: Record<ItemVerdict, string> = {
  pending: 'bg-primary/10 text-primary',
  effective: 'bg-success/10 text-success',
  no_effect: 'bg-background-subtle text-foreground-secondary',
  worse: 'bg-warning/10 text-warning',
  unmeasurable: 'bg-background-subtle text-foreground-secondary',
  unknown: 'bg-background-subtle text-foreground-disabled',
};

export const RETIRED_REASON_LABEL: Record<string, string> = {
  manual: '人工停用',
  ignored: '已忽略',
  'effect-regression': '效果回退，系统自动停用',
  graduated: '已固化进系统提示，不可恢复（恢复会与 system.md 重复注入）',
  'rejected-on-propose': '提出时即被拒',
};

/**
 * `appliesTo` 的常用场景。留空 = 后端按 layers 推导（绝大多数情况够用），
 * 只有「这条只在某一种生成里才成立」时才需要收窄。
 */
export const ITEM_SCENE_OPTIONS = [
  {
    value: 'page_generate',
    label: 'page_generate',
    desc: '从零生成整页（用户一句话 → 全新页面）',
  },
  {
    value: 'page_modify',
    label: 'page_modify',
    desc: '在已有页面上改（基于当前页，保留原结构）',
  },
  {
    value: 'page_generate_from_plan',
    label: 'page_generate_from_plan',
    desc: '先规划再生成（组件组合在 plan 阶段就定死）',
  },
  {
    value: 'page_repair',
    label: 'page_repair',
    desc: '自动修复轮次（生成结果校验没过、系统自动重写）',
  },
];

/** 目标错误码：它决定「这条到底管不管用」——效果回写只统计这些码 */
export const ITEM_CODE_OPTIONS = [
  { value: 'PROP_TYPE', label: 'PROP_TYPE', desc: '属性类型写错（如把 boolean 写成字符串）' },
  { value: 'UNKNOWN_PROP', label: 'UNKNOWN_PROP', desc: '写了组件契约里没有声明的属性' },
  { value: 'UNKNOWN_DICT', label: 'UNKNOWN_DICT', desc: '引用了不存在的字典' },
  { value: 'CHILD_TYPE', label: 'CHILD_TYPE', desc: '子组件类型不合法（容器里放了不允许的组件）' },
  { value: 'DATA_BINDING', label: 'DATA_BINDING', desc: '数据组件没有绑定数据来源，打开是空壳' },
  { value: 'REQUIREMENT', label: 'REQUIREMENT', desc: '需求没被满足（评测里的需求类断言）' },
  { value: 'EVAL_CHECK', label: 'EVAL_CHECK', desc: '评测断言失败（黄金集用例没过）' },
  { value: 'ACTION', label: 'ACTION', desc: '事件动作配置错误（调接口 / 设变量这类）' },
  { value: 'SCHEMA_SHAPE', label: 'SCHEMA_SHAPE', desc: 'Schema 形状不对（顶层结构 / 字段层级）' },
  { value: 'ELEMENT_ID', label: 'ELEMENT_ID', desc: '元素 id 引用错了（指向不存在的元素）' },
];

/**
 * 效果差值：**负数 = 变好**。
 * 直接显示成 `-50.0pt`，不要写成「改善 -50%」——那是把符号读反的常见来源。
 */
export function formatItemDelta(delta: number | null): string {
  if (delta == null || !Number.isFinite(delta)) return '—';
  const points = Math.round(delta * 1000) / 10;
  return `${points > 0 ? '+' : ''}${points.toFixed(1)}pt`;
}

/** verdict 徽标文案：pending 要说「观察中（N/30 样本）」，别给没意义的百分比 */
export function itemVerdictText(item: Item): string {
  const delta = item.effectDelta == null ? '' : ` Δ${formatItemDelta(item.effectDelta)}`;
  if (item.verdict === 'effective') return `有效${delta}`;
  if (item.verdict === 'worse') return `更差${delta}`;
  if (item.verdict === 'pending') {
    return item.effectSamples > 0 ? `观察中（${item.effectSamples}/${ITEM_VERDICT_MIN_SAMPLES} 样本）` : '观察中';
  }
  return ITEM_VERDICT_LABEL[item.verdict];
}

/** 不可度量时必须把后端给的原因摊开：它不是「还没观察够」 */
export function itemVerdictDetail(item: Item): string {
  if (item.verdict === 'unmeasurable') return item.effectNote || '这类约束在线上没有对应错误码，永远等不到结论';
  if (item.verdict === 'pending' && item.effectSamples > 0) {
    return `当前回写窗口内 ${item.effectSamples} 个样本；累计注入 ${item.injectionCount} 次（两者不是同一个数）`;
  }
  return '';
}

/** 只有 manual 项与任意 pending 项可编辑；其余后端返回 1200 */
export function isItemEditable(item: Item): boolean {
  return item.source === 'manual' || item.status === 'pending';
}

/** pending 且正文为空：启用前必须补一句，否则后端 1001 */
export function isItemTextMissing(item: Item): boolean {
  return item.text.trim().length === 0;
}

/**
 * 注入情况徽标：`已注入` 是**生效项的子集**（生效 = 已启用；已注入 = 生成时真的读过它）。
 * 单独抽出来，是为了让这三态在行里、漏斗里、筛选里用同一口径。
 */
export function itemInjectionState(item: Item): 'injected' | 'idle' | 'dormant' {
  if (item.injectionCount > 0) return 'injected';
  return item.status === 'active' ? 'idle' : 'dormant';
}

export function itemInjectionText(item: Item): string {
  const state = itemInjectionState(item);
  if (state === 'injected') {
    return item.status === 'retired' ? `曾注入 ${item.injectionCount} 次` : `已注入 ${item.injectionCount} 次`;
  }
  if (state === 'idle') return '生效但没被读过';
  return '还没注入';
}

export function itemEvidenceText(item: Item): string {
  const evidence = item.evidence;
  // evidence 里不一定有 days（实测四种形状），必须回退到 item 级的 evidenceDays
  const count = evidence?.count || item.evidenceCount;
  const days = evidence?.days ?? item.evidenceDays;
  const range = evidence?.firstSeen && evidence?.lastSeen ? `（${evidence.firstSeen} → ${evidence.lastSeen}）` : '';
  if (!count) return range ? `证据${range}` : '';
  return `证据 ${count} 次${days ? ` / ${days} 天` : ''}${range}`;
}

export function itemRetiredText(item: Item): string {
  // 迁移前的老数据 retiredReason 可能是 null，不能编一个原因出来
  if (!item.retiredReason) return '未记录原因';
  return RETIRED_REASON_LABEL[item.retiredReason] ?? item.retiredReason;
}

export interface ItemFormValue {
  /** 这条在说什么：决定注入段（缺陷段 / 额外要求段），提交时传 `kind` */
  kind: string;
  title: string;
  text: string;
  layers: ItemLayer[];
  appliesTo: string[];
  whenKeywords: string[];
  component: string;
  targetCodes: string[];
  note: string;
}

export function blankItemForm(kind = 'REQUIREMENT'): ItemFormValue {
  return {
    kind,
    title: '',
    text: '',
    layers: [...ITEM_DEFAULT_LAYERS_BY_INTENT[itemIntentGroup(kind)]],
    appliesTo: [],
    whenKeywords: [],
    component: '',
    targetCodes: [],
    note: '',
  };
}

export function itemFormOf(item: Item): ItemFormValue {
  return {
    kind: item.kind || 'REQUIREMENT',
    title: item.title,
    text: item.text,
    layers: item.layers.length ? [...item.layers] : [...ITEM_DEFAULT_LAYERS_BY_INTENT[itemIntentGroup(item.kind)]],
    appliesTo: [...item.appliesTo],
    whenKeywords: [...item.whenKeywords],
    component: item.component ?? '',
    targetCodes: [...item.targetCodes],
    note: item.note,
  };
}

/**
 * 提交体：空值一律**省略**而不是发空数组/空串。
 * 后端把「可选字段」缺省按 layers 推导 / 不做限定，显式发 `appliesTo: []`
 * 等于告诉它「没有任何适用场景」，条目会永远不注入。
 */
export interface ItemFormPayload {
  /** 语义（缺陷 / 要求）——不传 `type`，长度档由后端按正文推导 */
  kind: string;
  title?: string;
  text: string;
  layers: ItemLayer[];
  appliesTo?: string[];
  whenKeywords?: string[];
  component?: string;
  targetCodes?: string[];
  note?: string;
}

/** 校验返回错误文案；null = 通过。标题可空（后端取正文前 40 字） */
export function validateItemForm(form: ItemFormValue): string | null {
  const text = form.text.trim();
  if (!text) return '正文不能为空';
  if (text.length > ITEM_TEXT_MAX) return `正文超长：上限 ${ITEM_TEXT_MAX} 字，当前 ${text.length} 字`;
  if (!form.layers.length) return '至少选择一个注入层';
  return null;
}

export function buildItemPayload(form: ItemFormValue): ItemFormPayload {
  const title = form.title.trim();
  const component = form.component.trim();
  const note = form.note.trim();
  const whenKeywords = form.whenKeywords.map((item) => item.trim()).filter(Boolean);
  return {
    kind: form.kind,
    ...(title ? { title } : {}),
    text: form.text.trim(),
    layers: [...form.layers],
    ...(form.appliesTo.length ? { appliesTo: [...form.appliesTo] } : {}),
    ...(whenKeywords.length ? { whenKeywords } : {}),
    ...(component ? { component } : {}),
    ...(form.targetCodes.length ? { targetCodes: [...form.targetCodes] } : {}),
    ...(note ? { note } : {}),
  };
}
