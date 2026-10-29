import { computed, defineComponent, ref, type PropType } from 'vue';
import { ElMessage } from 'element-plus';
import { Button, ContractEditor } from '@free-code/ui';
import { RenderIcon } from '@free-code/icons';
import { usePageStore } from '@free-code/store';
import type { ApiContract } from '@free-code/types';
import type { AiStreamDone } from '@free-code/ai/stream';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import {
  applyContractNotes,
  buildContractContext,
  formatContractNotesPreview,
  parseContractNotes,
} from '@free-code/ai/drafts';
import type { ContractNoteDraft } from '@free-code/ai/drafts';
import { CONTRACT_SCENE } from '@free-code/ai/scenes';
import type { ApiDialogApi } from '../../types';

/** VO/DTO 契约（作用于信封 data 解包后的那一层）；AI 只补空白描述 */
export default defineComponent({
  name: 'ApiDialogContractPanel',
  props: {
    api: { type: Object as PropType<ApiDialogApi>, required: true },
  },
  setup(props) {
    const pageStore = usePageStore();
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);
    // 发送时的契约快照：解析时按同一份字段树校验路径
    let sentContract: ApiContract | null = null;

    const fieldCount = computed(() => props.api.contractDraft.value?.responseData?.length || 0);
    const aiDisabled = computed(() => props.api.contractReadonly.value || !fieldCount.value);

    const buildContext = () => {
      const api = props.api;
      sentContract = api.contractDraft.value;
      return buildContractContext({
        pageName: pageStore.pageName,
        api: { name: api.form.name, method: api.form.method, url: api.form.url, description: api.form.description },
        contract: sentContract,
        sample: api.responseSample.value,
      });
    };
    const parse = (done: AiStreamDone) => parseContractNotes(done, sentContract);

    const applyDraft = (value: unknown) => {
      const result = applyContractNotes(props.api.contractDraft.value, value as ContractNoteDraft);
      if (!result.applied || !result.contract) {
        ElMessage.info('没有可补充的字段');
        return;
      }
      props.api.setContract(result.contract);
      ElMessage.success(`已补全 ${result.applied} 处字段描述`);
    };

    return () => {
      const api = props.api;
      return (
        <div style={{ display: api.activeTab.value === 'contract' ? 'block' : 'none' }}>
          <div class="mb-2 flex items-center justify-between gap-2">
            <span class="text-xs leading-5 text-foreground-secondary">
              AI 只补空白描述 / 枚举，不改字段结构与已有描述
            </span>
            <Button
              size="small"
              text
              type="primary"
              title={aiDisabled.value ? '请先添加字段，或在契约工具栏点「从样例推断」' : 'AI 补全契约描述'}
              disabled={aiDisabled.value}
              onClick={(event: MouseEvent) => {
                aiAnchor.value = event.currentTarget as HTMLElement;
                aiVisible.value = true;
              }}
            >
              <RenderIcon icon="lucide:sparkles" size={13} />
            </Button>
          </div>
          <ContractEditor
            modelValue={api.contractDraft.value}
            readonly={api.contractReadonly.value}
            showBody={api.isBodyMethod()}
            onUpdate:modelValue={(value: ApiContract | null) => api.setContract(value)}
          />
          <AiInlineAssistant
            modelValue={aiVisible.value}
            onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
            anchor={aiAnchor.value}
            blockedReason={aiDisabled.value ? '请先添加字段，或在契约工具栏点「从样例推断」' : ''}
            title="AI 补全契约描述"
            description="按字段名与响应样例补中文含义和枚举，已有描述不会覆盖；应用后写回契约草稿，保存接口才落库。"
            applyLabel="写入描述"
            sceneRule={CONTRACT_SCENE}
            buildContext={buildContext}
            parse={parse}
            formatPreview={formatContractNotesPreview}
            examples={['按样例补全字段中文名', '识别分页字段与枚举值']}
            promptPlaceholder="可补充业务背景，如「deviceName 是设备编号，status 用英文枚举」"
            onApply={applyDraft}
          />
        </div>
      );
    };
  },
});
