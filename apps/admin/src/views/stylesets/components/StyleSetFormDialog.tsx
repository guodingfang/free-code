import { computed, defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElInput, ElMessage, ElRadioButton, ElRadioGroup, ElSwitch } from 'element-plus';
import { css } from '@emotion/css';
import {
  readStyleSetMode,
  sanitizeStyleSetTokens,
  normalizeStyleSetTokens,
  STYLE_SET_MODE_LABELS,
  STYLE_SET_MODES,
  STYLE_SET_TOKEN_KEYS,
  type StyleSet,
  type StyleSetMode,
  type StyleSetStatus,
  type StyleSetTokenKey,
} from '@free-code/types';
import { getBaseTokens, Dialog } from '@free-code/ui';
import { createStyleSetApi, updateStyleSetApi } from '@/api';
import TokenEditor from './TokenEditor';
import { getModeInitialValue, isTokenOverridden } from '../tokenDefaults';

interface StyleSetForm {
  code: string;
  name: string;
  status: StyleSetStatus;
  description: string;
  mode: StyleSetMode;
  [key: string]: any;
}

const createEmptyForm = (): StyleSetForm => ({
  code: '',
  name: '',
  status: 'enabled',
  description: '',
  mode: 'both',
});

const bodyClass = css({
  display: 'flex',
  flexDirection: 'column',
  height: '68vh',
  minHeight: '420px',
  maxHeight: '820px',
});

const basicGridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  gap: '12px 16px',
  paddingBottom: '14px',
  borderBottom: '1px solid var(--el-border-color-lighter)',
  '@media (max-width: 960px)': {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
});

const fieldClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  minWidth: 0,
});

const fieldLabelClass = css({
  display: 'flex',
  gap: '3px',
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--el-text-color-secondary)',
});

const requiredClass = css({ color: 'var(--el-color-danger)' });

const fullRowClass = css({ gridColumn: '1 / -1' });

const statusRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  height: '32px',
});

const statusTextClass = css({
  fontSize: '13px',
  color: 'var(--el-text-color-regular)',
});

const tokenSectionClass = css({
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minHeight: 0,
  paddingTop: '14px',
});

const footerClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '16px',
});

const footerSummaryClass = css({
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
});

export default defineComponent({
  name: 'StyleSetFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    styleSet: { type: Object as () => StyleSet | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive<StyleSetForm>(createEmptyForm());
    const submitting = ref(false);

    /** 每次打开弹窗自增，用于重置 TokenEditor 的内部状态（搜索、分组、只看已修改） */
    const editorKey = ref(0);

    /** 打开表单时的展示值快照：切换模式时据此判断字段是否被用户改过 */
    const initialValues = ref<Record<string, string>>({});

    const resetTokenFields = (overrideTokens: Record<string, string>, mode: StyleSetMode) => {
      const snapshot: Record<string, string> = {};
      STYLE_SET_TOKEN_KEYS.forEach((key) => {
        const value = overrideTokens[key] ?? getModeInitialValue(key, mode);
        form[key] = value;
        snapshot[key] = value;
      });
      initialValues.value = snapshot;
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const styleSet = props.styleSet;
        form.code = styleSet?.code || '';
        form.name = styleSet?.name || '';
        form.status = styleSet?.status || 'enabled';
        form.description = styleSet?.description || '';
        form.mode = readStyleSetMode(styleSet?.tokens);
        resetTokenFields(sanitizeStyleSetTokens(styleSet?.tokens), form.mode);
        editorKey.value += 1;
      },
    );

    const isEdit = () => !!props.styleSet;

    const handleModeChange = () => {
      const previousDefaults = initialValues.value;
      const nextInitialValues: Record<string, string> = {};
      STYLE_SET_TOKEN_KEYS.forEach((key) => {
        // 用户改过的值保留；仍是上一模式初始值的字段切到新模式默认值
        const currentValue = form[key];
        const untouched = !currentValue || currentValue === previousDefaults[key];
        form[key] = untouched ? getModeInitialValue(key, form.mode) : currentValue;
        nextInitialValues[key] = form[key];
      });
      initialValues.value = nextInitialValues;
    };

    /** TokenEditor 的重置事件：把恢复到默认值的字段同步进基线，避免切换模式时被当成用户改动 */
    const handleTokenReset = (keys?: StyleSetTokenKey[]) => {
      (keys || STYLE_SET_TOKEN_KEYS).forEach((key) => {
        form[key] = getModeInitialValue(key, form.mode);
        initialValues.value[key] = form[key];
      });
    };

    const modifiedCount = computed(
      () => STYLE_SET_TOKEN_KEYS.filter((key) => isTokenOverridden(key, form.mode, form[key])).length,
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      if (!form.code.trim() || !form.name.trim()) {
        ElMessage.warning('请填写样式集编码和名称');
        return;
      }
      // 只落库显式覆盖值：等于当前模式默认值的 token 不写入，后续基础默认值调整可继续生效
      const modeTokens: Record<string, string> = {};
      STYLE_SET_TOKEN_KEYS.forEach((key) => {
        const value = String(form[key] ?? '').trim();
        if (!value) return;
        if (form.mode !== 'both' && value === getBaseTokens(form.mode)[key]) return;
        modeTokens[key] = value;
      });
      const payload = {
        code: form.code.trim(),
        name: form.name.trim(),
        status: form.status,
        description: form.description.trim(),
        tokens: normalizeStyleSetTokens(modeTokens, form.mode),
      };
      submitting.value = true;
      try {
        if (isEdit()) {
          await updateStyleSetApi(props.styleSet!.id, payload);
          ElMessage.success('已保存');
        } else {
          await createStyleSetApi(payload);
          ElMessage.success('样式集创建成功');
        }
        emit('saved');
        handleClose();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={isEdit() ? '编辑样式集' : '新建样式集'}
        width="min(1120px, 94vw)"
        contentPadding="12px 0 8px 0"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class={bodyClass}>
              <div class={basicGridClass}>
                <label class={fieldClass} title={isEdit() ? '样式集编码创建后不可修改' : undefined}>
                  <span class={fieldLabelClass}>
                    样式集编码 <span class={requiredClass}>*</span>
                  </span>
                  <ElInput
                    v-model_trim={form.code}
                    placeholder="唯一编码，如 shanxi_green"
                    maxlength={50}
                    disabled={isEdit()}
                  />
                </label>
                <label class={fieldClass}>
                  <span class={fieldLabelClass}>
                    样式集名称 <span class={requiredClass}>*</span>
                  </span>
                  <ElInput v-model_trim={form.name} placeholder="如 山西绿主题" maxlength={50} />
                </label>
                <div class={fieldClass}>
                  <span class={fieldLabelClass}>适用模式</span>
                  <ElRadioGroup v-model={form.mode} onChange={handleModeChange}>
                    {STYLE_SET_MODES.map((mode) => (
                      <ElRadioButton key={mode} value={mode}>
                        {STYLE_SET_MODE_LABELS[mode]}
                      </ElRadioButton>
                    ))}
                  </ElRadioGroup>
                </div>
                <div class={fieldClass}>
                  <span class={fieldLabelClass}>状态</span>
                  <div class={statusRowClass}>
                    <ElSwitch v-model={form.status} active-value="enabled" inactive-value="disabled" />
                    <span class={statusTextClass}>{form.status === 'enabled' ? '启用' : '停用'}</span>
                  </div>
                </div>
                <label class={[fieldClass, fullRowClass]}>
                  <span class={fieldLabelClass}>描述</span>
                  <ElInput
                    v-model={form.description}
                    type="textarea"
                    rows={2}
                    maxlength={200}
                    placeholder="样式集说明（可选）"
                  />
                </label>
              </div>
              <div class={tokenSectionClass}>
                <TokenEditor key={editorKey.value} model={form} mode={form.mode} onReset={handleTokenReset} />
              </div>
            </div>
          ),
          footer: () => (
            <div class={footerClass}>
              <span class={footerSummaryClass}>
                {modifiedCount.value > 0
                  ? `已修改 ${modifiedCount.value} 项，未修改的 Token 继续跟随默认值`
                  : '未修改任何 Token，保存后全部跟随默认值'}
              </span>
              <div>
                <ElButton onClick={handleClose}>取消</ElButton>
                <ElButton type="primary" loading={submitting.value} onClick={handleSubmit}>
                  保存
                </ElButton>
              </div>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
