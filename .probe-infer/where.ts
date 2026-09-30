import { mergeContract, scanConsumedOfApi } from '@free-code/contract';
import type { ApiContract } from '@free-code/types';

const elementsMap: Record<string, any> = {
  TablePro_1: {
    id: 'TablePro_1',
    type: 'TablePro',
    config: {
      props: { rowKey: 'id', columns: [{ field: 'name', title: '姓名' }, { field: 'deptName', title: '部门' }] },
      api: { apiId: '12', sourceField: '' },
    },
  },
};
const definition = {
  id: 12,
  name: '用户列表',
  sourceType: 'api' as const,
  url: '/users',
  method: 'GET' as const,
  result: { code: 'code', codeValue: 0, data: 'data', msg: 'msg' },
};

/* ① 先「从样例推断」：分页载荷 → 自动定位行容器 rows */
const paginated = { rows: [{ id: 1, name: '张三' }], total: 1 };
const first = mergeContract({ prev: undefined, definition, payload: paginated, consumed: [] });
console.log('① 样例推断后 responseData（顶层）:');
first.contract?.responseData.forEach((f, i) => {
  console.log(`   [${i}] ${f.name} (${f.type}) origin=${f.origin} 子字段=${f.items?.properties?.map((c: any) => c.name).join(',') ?? '-'}`);
});
console.log('   pagination =', JSON.stringify(first.contract?.pagination));

/* ② 再「从组件消费反推」：consumed = name / deptName / id */
const consumed = scanConsumedOfApi(elementsMap, definition.id);
console.log('\n② 扫描到的消费字段:', consumed.map((p) => p.field).join(', '));
const second = mergeContract({ prev: first.contract as ApiContract, definition, payload: undefined, consumed });
console.log('   反推后 responseData（顶层）:');
second.contract?.responseData.forEach((f, i) => {
  console.log(`   [${i}] ${f.name} (${f.type}) origin=${f.origin} 子字段=${f.items?.properties?.map((c: any) => `${c.name}:${c.origin}`).join(',') ?? '-'}`);
});
console.log('   changed =', second.changed);
