import { nextTick, ref, watch } from 'vue';
import { mergeContract, scanConsumedOfApi } from '@free-code/contract';

/* ============ 真实世界的输入 ============ */
// 页面构件表（扁平，条目只含自身数据）：一个 TablePro + 一个 ChartPro 绑到同一个模块数据源。
// 绑定的 apiId 一律是 string（ApiConfig 里 `api:${api.id}` 走模板串 + slice(4)），
// 而模块引用解析 `Object.assign(apiItem, remote)` 之后 definition.id 退回 number。
const elementsMap: Record<string, any> = {
  TablePro_1: {
    id: 'TablePro_1',
    type: 'TablePro',
    config: {
      props: { rowKey: 'id', columns: [{ field: 'name', title: '姓名' }, { field: 'age', title: '年龄' }] },
      api: { apiId: '12', sourceField: '' },
    },
  },
  ChartPro_1: {
    id: 'ChartPro_1',
    type: 'ChartPro',
    config: {
      props: { xField: 'month', grids: [{ title: '销售', series: [{ name: '销售额', field: 'sales' }] }] },
      api: { apiId: 12, sourceField: '' }, // 旧数据：从整数拷贝来的 apiId 是 number
    },
  },
  CardPro_1: { id: 'CardPro_1', type: 'CardPro', config: { props: { titleField: 'name' }, api: { apiId: '12' } } },
};

console.log('—— 扫描：definition.id 的两种形态 ——');
for (const apiId of [12, '12'] as const) {
  const consumed = scanConsumedOfApi(elementsMap, apiId as any);
  console.log(`  apiId=${JSON.stringify(apiId)} → ${consumed.length} 个槽位: ${consumed.map((p) => p.field).join(', ') || '(空)'}`);
}

/* ============ 复刻 ApiDialog.applyMerge + ContractEditor 的 watcher ============ */
const contractDraft = ref<any>(null); // ApiDialog 的契约草稿
let editorShows: string[] = []; // ContractEditor 实际渲染出来的字段
let lastEmit: unknown = undefined; // ContractEditor 的引用相等守卫
let fireCount = 0;
watch(
  contractDraft,
  (contract) => {
    fireCount += 1;
    console.log(`    [watcher#${fireCount}] guard=${contract === lastEmit} fields=${(contract?.responseData as any[])?.length ?? 'null'}`);
    if (contract === lastEmit) return;
    editorShows = ((contract?.responseData as any[]) ?? []).map((field) => `${field.name}(${field.origin})`);
    lastEmit = contract;
  },
  { immediate: true },
);

const applyMerge = (definition: any, payload: unknown) => {
  if (definition.sourceType !== 'api') return;
  const consumed = scanConsumedOfApi(elementsMap, definition.id);
  const { contract } = mergeContract({ prev: contractDraft.value ?? undefined, definition, payload, consumed });
  contractDraft.value = contract ?? null;
};

// reference（模块引用）解析后的定义：id 是 number
const referenceDef = {
  id: 12,
  name: '用户列表',
  sourceType: 'api',
  url: '/users',
  method: 'GET',
  result: { code: 'code', codeValue: 0, data: 'data', msg: 'msg' },
};

console.log('\n—— 点「从组件消费反推」——');
applyMerge(referenceDef, undefined);
console.log('  契约草稿 =', contractDraft.value ? JSON.stringify(contractDraft.value.responseData.map((f: any) => f.name)) : null);
console.log('  编辑器显示 =', editorShows.join(', ') || '(空)');

console.log('\n—— 再点一次（幂等）——');
applyMerge(referenceDef, undefined);
console.log('  编辑器显示 =', editorShows.join(', ') || '(空)');

console.log('\n—— 自建接口（id 是 string，未解析）——');
const localDef = { ...referenceDef, id: 'api_ab12cd' };
applyMerge({ ...localDef, id: 'api_ab12cd' }, undefined);
await nextTick();
console.log('  （换 id 后 consumed 应为空，故无变化）编辑器显示 =', editorShows.join(', ') || '(空)');
