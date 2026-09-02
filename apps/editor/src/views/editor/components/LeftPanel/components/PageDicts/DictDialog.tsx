import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElButton } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Dialog } from '@free-code/ui';
import { FormList } from '@free-code/ui/Form';
import type { FormSchemaItem } from '@free-code/ui/Form';
import { usePageStore } from '@free-code/store';
import type { PageDictRef } from '@free-code/types';

const createEmpty = (): PageDictRef => ({ dictType: '', dictTypeName: '', description: '' });

/**
 * 页面字典新增/编辑弹框。
 * - data 为 null 时「新增」，否则「编辑」
 * - dictType 必填，dictTypeName 自动带出或手动输入
 */
export default defineComponent({
  name: 'DictDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    data: { type: Object as PropType<PageDictRef | null>, default: null },
    readonly: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const formRef = ref<{ validate: () => Promise<any> }>();
    const draft = reactive<PageDictRef>(createEmpty());
    const editingType = ref<string | null>(null);

    const schema = computed<FormSchemaItem[]>(() => [
      {
        value: 'dictType',
        label: '字典编码',
        type: 'input',
        required: true,
        placeholder: '如 energy_type',
        props: { disabled: props.readonly },
      },
      {
        value: 'dictTypeName',
        label: '字典名称',
        type: 'input',
        required: true,
        placeholder: '如 能源类型',
        props: { disabled: props.readonly },
      },
      {
        value: 'description',
        label: '描述',
        type: 'input',
        placeholder: '描述信息（可选）',
        props: { disabled: props.readonly },
      },
    ]);

    const title = computed(() => {
      if (props.readonly) return '查看字典';
      return editingType.value ? '编辑字典' : '新增字典';
    });

    const init = () => {
      if (props.data) {
        Object.assign(draft, {
          dictType: props.data.dictType,
          dictTypeName: props.data.dictTypeName,
          description: props.data.description || '',
        });
        editingType.value = props.data.dictType;
      } else {
        Object.assign(draft, createEmpty());
        editingType.value = null;
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) init();
      },
    );

    const close = () => emit('update:modelValue', false);

    const save = async () => {
      try {
        await formRef.value?.validate();
      } catch {
        return;
      }
      const dict: PageDictRef = {
        dictType: draft.dictType.trim(),
        dictTypeName: draft.dictTypeName.trim(),
        description: draft.description?.trim() || undefined,
      };
      // 编辑时如果 dictType 变了，先移除旧的
      if (editingType.value && editingType.value !== dict.dictType) pageStore.removeDict(editingType.value);
      pageStore.upsertDict(dict);
      close();
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
        title={title.value}
        width="420px"
        align-center
        v-slots={{
          footer: () =>
            props.readonly ? undefined : (
              <div class={css(cs.flex, cs.jc_fe, cs.gap_x2)}>
                <ElButton onClick={close}>取消</ElButton>
                <ElButton type="primary" onClick={save}>
                  保存
                </ElButton>
              </div>
            ),
        }}
      >
        <FormList ref={formRef} modelValue={draft} schema={schema.value} />
      </Dialog>
    );
  },
});
