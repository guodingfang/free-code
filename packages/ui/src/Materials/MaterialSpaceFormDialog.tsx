import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { CSSProperties, PropType } from 'vue';
import { ElInput, ElInputNumber, ElMessage } from 'element-plus';
import type {
  MaterialApi,
  MaterialSpaceCreateInput,
  MaterialSpaceUpdateInput,
  MaterialSpaceVO,
} from '@free-code/types';
import { ApiError } from '@free-code/utils';
import Dialog from '../Dialog/Dialog';
import { Button } from '../General/Button';

const stackStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: '14px' };
const fieldStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: '6px' };
const labelStyle: CSSProperties = {
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
};
const hintStyle: CSSProperties = {
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
};
const footerStyle: CSSProperties = { display: 'flex', justifyContent: 'flex-end', gap: '8px' };

/** 空间新建 / 编辑：name 必填；code 创建时可省略，编辑时不能清空 */
export const MaterialSpaceFormDialog = defineComponent({
  name: 'MaterialSpaceFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    api: { type: Object as PropType<MaterialApi>, required: true },
    space: { type: Object as PropType<MaterialSpaceVO | null>, default: null },
  },
  emits: ['update:modelValue', 'saved', 'missing'],
  setup(props, { emit }) {
    const saving = ref(false);
    const form = reactive({
      name: '',
      code: '',
      description: '',
      sort: undefined as number | undefined,
    });

    const isEdit = computed(() => Boolean(props.space?.id));
    const title = computed(() => (isEdit.value ? '编辑空间' : '新建空间'));

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        saving.value = false;
        form.name = props.space?.name || '';
        form.code = props.space?.code || '';
        form.description = props.space?.description || '';
        form.sort = props.space?.sort;
      },
      { immediate: true },
    );

    const close = () => {
      if (!saving.value) emit('update:modelValue', false);
    };

    const submit = async () => {
      if (saving.value) return;
      const name = form.name.trim();
      if (!name) {
        ElMessage.warning('请输入空间名称');
        return;
      }
      const code = form.code.trim();
      if (isEdit.value && !code) {
        ElMessage.warning('空间编码不能为空');
        return;
      }

      saving.value = true;
      try {
        const saved = isEdit.value
          ? await props.api.updateSpace({
              id: props.space!.id,
              name,
              code,
              description: form.description.trim(),
              sort: form.sort,
            } satisfies MaterialSpaceUpdateInput)
          : await props.api.createSpace({
              name,
              code: code || undefined,
              description: form.description.trim() || undefined,
              sort: form.sort,
            } satisfies MaterialSpaceCreateInput);
        ElMessage.success(isEdit.value ? '空间已保存' : '空间已创建');
        emit('saved', saved);
        emit('update:modelValue', false);
      } catch (error) {
        if (error instanceof ApiError && error.code === 1100) {
          emit('missing');
          emit('update:modelValue', false);
        }
      } finally {
        saving.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => {
          if (!saving.value) emit('update:modelValue', value);
        }}
        title={title.value}
        width="520px"
        appendToBody
        showClose={!saving.value}
        v-slots={{
          default: () => (
            <div style={stackStyle}>
              <div style={fieldStyle}>
                <span style={labelStyle}>空间名称</span>
                <ElInput
                  modelValue={form.name}
                  onUpdate:modelValue={(value: string) => (form.name = value)}
                  maxlength={100}
                  showWordLimit
                  disabled={saving.value}
                  placeholder="如 新能源项目"
                />
              </div>
              <div style={fieldStyle}>
                <span style={labelStyle}>空间编码</span>
                <ElInput
                  modelValue={form.code}
                  onUpdate:modelValue={(value: string) => (form.code = value)}
                  maxlength={64}
                  disabled={saving.value}
                  placeholder={isEdit.value ? '不能清空' : '留空自动生成 space_xxxxxxxxxxxx'}
                />
                <span style={hintStyle}>唯一编码；创建后不能清空</span>
              </div>
              <div style={fieldStyle}>
                <span style={labelStyle}>说明</span>
                <ElInput
                  modelValue={form.description}
                  onUpdate:modelValue={(value: string) => (form.description = value)}
                  type="textarea"
                  rows={2}
                  maxlength={255}
                  showWordLimit
                  disabled={saving.value}
                  placeholder="可选"
                />
              </div>
              <div style={fieldStyle}>
                <span style={labelStyle}>排序</span>
                <ElInputNumber
                  modelValue={form.sort}
                  onUpdate:modelValue={(value: number | undefined) => (form.sort = value)}
                  controlsPosition="right"
                  disabled={saving.value}
                  placeholder="越小越靠前"
                  style={{ width: '100%' }}
                />
              </div>
            </div>
          ),
          footer: () => (
            <div style={footerStyle}>
              <Button disabled={saving.value} onClick={close}>
                取消
              </Button>
              <Button type="primary" loading={saving.value} disabled={saving.value} onClick={() => void submit()}>
                {isEdit.value ? '保存' : '创建'}
              </Button>
            </div>
          ),
        }}
      />
    );
  },
});
