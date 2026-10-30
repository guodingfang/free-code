import { defineComponent, ref } from 'vue';
import { ElCard, ElRow, ElCol, ElSwitch, ElRadioGroup, ElRadioButton } from 'element-plus';
import { css } from '@emotion/css';
import { JsonViewer } from '@free-code/ui';

const demoData = {
  name: '低代码平台',
  version: '1.0.0',
  count: 12345678901234567890,
  published: true,
  empty: null,
  tags: ['Vue3', 'TSX', 'Vite', 'Turbo'],
  author: { name: 'guodingfang', email: 'dev@example.com', isAdmin: false },
  nested: {
    'list': [1, 2, 3, { ok: true, score: 99.5 }],
    'score': 88.6,
  },
};

const bigIntJson = '{"id": 9007199254740993, "total": 123456789012345678901234567890, "items": [100000000000000001, 2]}';

export default defineComponent({
  setup() {
    const expanded = ref(false);
    const showIndex = ref(false);
    const theme = ref<'auto' | 'light' | 'dark'>('auto');
    const sorted = ref(false);
    const log = ref<string[]>([]);

    return () => (
      <div class={css({ padding: '20px' })}>
        <h2>JsonViewer 组件示例</h2>
        <ElRow gutter={16}>
          <ElCol span={12}>
            <ElCard header="基础用法（默认折叠到第二层）">
              <div class={css({ height: '300px' })}>
                <JsonViewer value={demoData} />
              </div>
            </ElCard>
          </ElCol>
          <ElCol span={12}>
            <ElCard header="JSON 字符串 + 大整数保留精度">
              <div class={css({ height: '300px' })}>
                <JsonViewer value={bigIntJson} />
              </div>
            </ElCard>
          </ElCol>
        </ElRow>
        <ElRow gutter={16}>
          <ElCol span={12}>
            <ElCard
              v-slots={{
                header: () => (
                  <div class={css({ display: 'flex', alignItems: 'center', gap: '12px' })}>
                    <span>可选项</span>
                    <label>全部展开 <ElSwitch v-model={expanded.value} /></label>
                    <label>显示数组索引 <ElSwitch v-model={showIndex.value} /></label>
                    <label>排序 <ElSwitch v-model={sorted.value} /></label>
                    <span>主题</span>
                    <ElRadioGroup v-model={theme.value}>
                      <ElRadioButton value="auto">跟随系统</ElRadioButton>
                      <ElRadioButton value="light">亮色</ElRadioButton>
                      <ElRadioButton value="dark">暗色</ElRadioButton>
                    </ElRadioGroup>
                  </div>
                ),
              }}
            >
              <div class={css({ height: '300px' })}>
                <JsonViewer
                  value={demoData}
                  theme={theme.value}
                  expanded={expanded.value}
                  showArrayIndex={showIndex.value}
                  sort={sorted.value}
                  onClick={(payload) => log.value.unshift(`click: ${payload.path}`)}
                  onToggle={(payload) => log.value.unshift(`toggle: open=${payload.open}`)}
                  onAction={(payload) => log.value.unshift(`action: ${payload.action}`)}
                />
              </div>
            </ElCard>
          </ElCol>
          <ElCol span={12}>
            <ElCard header="事件日志">
              <div class={css({ height: '300px', overflow: 'auto' })}>
                {log.value.length ? (
                  log.value.map((line, index) => (
                    <div key={index} class={css({ fontSize: '12px', color: '#606266', padding: '2px 0' })}>
                      {line}
                    </div>
                  ))
                ) : (
                  <span class={css({ color: '#909399' })}>点击节点 / 折叠箭头 / 复制触发事件</span>
                )}
              </div>
            </ElCard>
          </ElCol>
        </ElRow>
      </div>
    );
  },
});
