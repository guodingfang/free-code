import { defineComponent, ref, type PropType } from 'vue';
import { ElMessage, ElSwitch } from 'element-plus';
import { Button } from '@free-code/ui';
import { RenderIcon } from '@free-code/icons';
import { parseJsonText } from '@free-code/ai/json';
import type { ApiDialogApi } from '../../types';
import {
  mockErrorClass,
  mockStatusOffClass,
  mockStatusOnClass,
  mockSwitchCardClass,
  mockSwitchTextClass,
  mockSwitchTitleClass,
  mockToolbarActionsClass,
  mockToolbarClass,
  mockToolbarTitleClass,
  panelHintClass,
} from '../../styles';
import { LazyCodeEditor } from '../../lazyCodeEditor';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import { buildMockContext, parseMockDraft } from '@free-code/ai/drafts';
import { MOCK_SCENE } from '@free-code/ai/scenes';

/**
 * Mock 数据分区：
 * - 开关决定运行时是否强制使用 mock（关闭 = 仅接口无地址 / 请求失败时兜底）
 * - JSON 草稿即数据体（已解信封的那一层），保存时由 toDef 解析成 definition.mockData
 * - 非法的 JSON 在面板内联报错，并在保存时拦截
 */
export default defineComponent({
  name: 'ApiDialogMockPanel',
  props: {
    api: { type: Object as PropType<ApiDialogApi>, required: true },
  },
  setup(props) {
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);

    const buildContext = () =>
      buildMockContext({
        name: props.api.form.name || undefined,
        description: props.api.form.description || undefined,
        method: props.api.form.method,
        url: props.api.form.url || undefined,
        requestArgs: props.api.form.requestArgs.map((row) => ({
          key: row.key,
          value: row.value,
          mode: row.mode,
        })),
        contract: props.api.contractDraft.value,
        currentMock: parseJsonText(props.api.form.mockDataText),
        sample: props.api.mockSample.value,
      });

    const applyDraft = (value: unknown) => {
      try {
        props.api.form.mockDataText = JSON.stringify(value, null, 2);
      } catch {
        ElMessage.error('Mock 数据无法序列化');
        return;
      }
      ElMessage.success('已填入 Mock 数据；开启「使用 Mock 数据」后运行时生效');
    };

    return () => {
      const api = props.api;
      return (
        <div style={{ display: api.activeTab.value === 'mock' ? 'block' : 'none' }}>
          <div class={mockSwitchCardClass}>
            <div class={mockSwitchTextClass}>
              <div class={mockSwitchTitleClass}>
                <span>使用 Mock 数据</span>
                <span class={api.form.useMock ? mockStatusOnClass : mockStatusOffClass}>
                  {api.form.useMock ? '运行时生效' : '未使用'}
                </span>
              </div>
              <div class="mt-1 text-[12px] leading-[18px] text-[var(--el-text-color-secondary)]">
                {api.form.useMock
                  ? '开启后运行时不再发送真实请求，直接用下方 JSON 作为数据；后置拦截器与变量写入照常执行，接口地址可不填。'
                  : '关闭时不使用 Mock 数据：运行时会正常发送真实请求，请求失败也不会回退到这里。'}
              </div>
            </div>
            <ElSwitch v-model={api.form.useMock} disabled={api.readonly} />
          </div>

          <div class={mockToolbarClass}>
            <div class={mockToolbarTitleClass}>Mock JSON</div>
            <div class={mockToolbarActionsClass}>
              <Button
                size="small"
                title="AI 生成 Mock 数据"
                disabled={api.readonly}
                onClick={(event: MouseEvent) => {
                  aiAnchor.value = event.currentTarget as HTMLElement;
                  aiVisible.value = true;
                }}
              >
                <RenderIcon icon="lucide:sparkles" size={13} />
              </Button>
              <Button
                size="small"
                disabled={api.readonly || !api.mockLiveAvailable.value}
                onClick={api.fillMockFromLive}
              >
                从当前数据生成
              </Button>
              <Button size="small" disabled={api.readonly || !api.form.mockDataText.trim()} onClick={api.formatMock}>
                格式化
              </Button>
              <Button
                size="small"
                text
                type="danger"
                disabled={api.readonly || !api.form.mockDataText}
                onClick={api.clearMock}
              >
                清空
              </Button>
            </div>
          </div>

          <LazyCodeEditor class="w-full" height="320px" v-model={api.form.mockDataText} readOnly={api.readonly} />
          {api.mockError.value ? <div class={mockErrorClass}>{api.mockError.value}</div> : null}

          <div class={panelHintClass}>
            开启后运行时直接使用这份数据。它是「解包后的数据体」，等价于响应信封里 <code>data</code> 字段的内容， 不要填{' '}
            <code>{'{ code, data, msg }'}</code> 外壳；契约推断也会把它当作样例。
          </div>

          <AiInlineAssistant
            modelValue={aiVisible.value}
            onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
            anchor={aiAnchor.value}
            title="AI 生成 Mock 数据"
            description="按响应契约或样例行生成「解包后的数据体」，应用后覆盖当前 Mock JSON。"
            hint="有运行时样例时会作为形状参考；条数可以在描述里指定。"
            promptPlaceholder="描述要造的数据（如：20 条设备列表，含名称、状态、创建时间）"
            applyLabel="填入 Mock"
            sceneRule={MOCK_SCENE}
            buildContext={buildContext}
            parse={parseMockDraft}
            onApply={applyDraft}
            examples={[
              '生成 20 条设备列表数据，状态在「在线/离线/告警」之间分布，创建时间在最近 30 天内',
              '按响应契约生成一页分页数据：list 10 条，total 128',
              '生成一组近 12 个月的销售额与增长率数据',
            ]}
          />
        </div>
      );
    };
  },
});
