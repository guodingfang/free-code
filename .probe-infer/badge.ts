import { mergeContract, scanConsumedOfApi } from '@free-code/contract';
import type { ApiContract } from '@free-code/types';

// 页面：表格列的 field 正好是接口样例里已有的字段（非常常见）
const elementsMap: Record<string, any> = {
  TablePro_1: {
    id: 'TablePro_1',
    type: 'TablePro',
    config: {
      props: { rowKey: 'id', columns: [{ field: 'id', title: 'ID' }, { field: 'name', title: '姓名' }] },
      api: { apiId: '12', sourceField: '' },
    },
  },
};
const definition = {
  id: 12, name: '用户列表', sourceType: 'api' as const, url: '/users', method: 'GET' as const,
  result: { code: 'code', codeValue: 0, data: 'data', msg: 'msg' },
};

/* ① 从样例推断：拿到 rows + total（全 sample） */
const sample = mergeContract({ prev: undefined, definition, payload: { rows: [{ id: 1, name: '张三' }], total: 1 }, consumed: [] });
const show = (label: string, contract?: ApiContract) => {
  console.log(label);
  contract?.responseData.forEach((f, i) => {
    const kids = f.items?.properties?.map((c: any) => `${c.name}:${c.origin}`);
    console.log(`   [${i}] ${f.name} (${f.type}) origin=${f.origin}${kids ? ` 子=${kids.join(',')}` : ''}`);
  });
};
show('① 样例推断后:', sample.contract);

/* ② 从组件消费反推：消费字段 id/name 样例里都有 → 期望它们被标成「消费」 */
const consumed = scanConsumedOfApi(elementsMap, definition.id);
console.log(`\n② 扫描到消费字段: ${consumed.map((p) => p.field).join(', ')}`);
const inferred = mergeContract({ prev: sample.contract as ApiContract, definition, payload: undefined, consumed });
show('   反推后:', inferred.contract);
console.log('   changed =', inferred.changed, '（false = 弹框里什么都不会发生）');

/* ============ 复刻 ContractEditor.consumedOpenKeys（与源码同逻辑，校验 key 与渲染同制） ============ */
type Field = { name: string; type: string; origin: string; properties?: Field[]; items?: Field };
const childListOf = (field: Field): Field[] | null => {
  if (field.type === 'object') return field.properties ?? null;
  if (field.type === 'array' && field.items?.type === 'object') return field.items.properties ?? null;
  return null;
};
function consumedOpenKeys(list: Field[], prefix: string, out: Set<string>): boolean {
  let hasConsumed = false;
  list.forEach((field, index) => {
    const key = `${prefix}/${index}`;
    const children = childListOf(field);
    if (children) {
      const childHasConsumed = consumedOpenKeys(children, key, out);
      if (childHasConsumed) out.add(key);
      if (childHasConsumed || field.origin === 'consumed') hasConsumed = true;
    } else if (field.origin === 'consumed') hasConsumed = true;
  });
  return hasConsumed;
}
const openKeys = new Set<string>();
consumedOpenKeys((inferred.contract?.responseData as Field[]) ?? [], '', openKeys);
console.log('  默认展开的容器 key =', [...openKeys].join(', ') || '(无)');
// 渲染器 renderList(fields, '') → renderRow 的 key 就是 `${prefix}/${index}`：rows 是第 0 项 → '/0'
console.log('  渲染器给 rows 这一行算出的 key = "/0" → 展开命中 =', openKeys.has('/0'));
