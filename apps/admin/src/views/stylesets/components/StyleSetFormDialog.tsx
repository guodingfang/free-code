import { defineComponent, reactive, ref, watch } from 'vue';
import {
  ElButton,
  ElColorPicker,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElSelect,
  ElScrollbar,
} from 'element-plus';
import { css } from '@emotion/css';
import type { StyleSet, StyleSetStatus } from '@free-code/types';
import { lightTokens } from '@free-code/ui';
import type { CoreTokens } from '@free-code/ui';
import { createStyleSet, updateStyleSet } from '@/api/styleSet';
import { Dialog } from '@free-code/ui';

type TokenItem = { key: keyof CoreTokens; label: string; type: 'color' | 'text' };

/** 主题 token 分组（镜像 PageSetting.tsx 的 TOKEN_GROUPS，覆盖全部 15 个 CoreTokens key） */
const TOKEN_GROUPS: { title: string; keys: TokenItem[] }[] = [
  {
    title: '前景色',
    keys: [
      { key: '--foreground-color', label: '默认文本', type: 'color' },
      { key: '--foreground-color-secondary', label: '次要文本', type: 'color' },
      { key: '--foreground-color-emphasis', label: '强调/标题', type: 'color' },
      { key: '--foreground-color-active', label: '激活/高亮', type: 'color' },
    ],
  },
  {
    title: '背景色',
    keys: [
      { key: '--background-color', label: '主背景', type: 'color' },
      { key: '--background-color-subtle', label: '浅背景', type: 'color' },
      { key: '--background-color-emphasis', label: '深背景', type: 'color' },
      { key: '--background-color-glass', label: '毛玻璃', type: 'color' },
      { key: '--background-color-white', label: '卡片白底', type: 'color' },
    ],
  },
  {
    title: '遮罩',
    keys: [{ key: '--overlay-color', label: '弹层遮罩', type: 'color' }],
  },
  {
    title: '品牌色',
    keys: [
      { key: '--primary-color', label: '主题色', type: 'color' },
      { key: '--primary-color-foreground', label: '主题色文字', type: 'color' },
    ],
  },
  {
    title: '边框 & 圆角',
    keys: [
      { key: '--border-color', label: '边框色', type: 'color' },
      { key: '--border-radius', label: '圆角', type: 'text' },
    ],
  },
];

interface StyleSetForm {
  code: string;
  name: string;
  status: StyleSetStatus;
  description: string;
}

/** 新建/编辑样式集弹窗：styleSet 为 null 时新建，否则编辑；含主题 token 编辑器 */
export default defineComponent({
  name: 'StyleSetFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    styleSet: { type: Object as () => StyleSet | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive<StyleSetForm>({ code: '', name: '', status: 'enabled', description: '' });
    const tokens = reactive<Record<string, string>>({});
    const submitting = ref(false);

    // 每次打开按 styleSet 初始化表单（编辑填充 / 新建清空）
    watch(
      () => props.modelValue,
      (v) => {
        if (!v) return;
        const s = props.styleSet;
        form.code = s?.code || '';
        form.name = s?.name || '';
        form.status = s?.status || 'enabled';
        form.description = s?.description || '';
        Object.keys(tokens).forEach((k) => delete tokens[k]);
        if (s?.tokens) Object.assign(tokens, s.tokens);
      },
    );

    const isEdit = () => !!props.styleSet;

    const setToken = (key: keyof CoreTokens, value: string | null) => {
      if (value) tokens[key] = value;
      else delete tokens[key];
    };

    const restoreDefault = () => {
      Object.keys(tokens).forEach((k) => delete tokens[k]);
      Object.assign(tokens, lightTokens);
    };

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      if (!form.code.trim() || !form.name.trim()) {
        ElMessage.warning('请填写样式集编码和名称');
        return;
      }
      const payload = {
        code: form.code.trim(),
        name: form.name.trim(),
        status: form.status,
        description: form.description.trim(),
        tokens: { ...tokens },
      };
      submitting.value = true;
      try {
        if (isEdit()) {
          const res = await updateStyleSet(props.styleSet!.id, payload);
          if (res.code !== 0) {
            ElMessage.error(res.message);
            return;
          }
          ElMessage.success('已保存');
        } else {
          const res = await createStyleSet(payload);
          if (res.code !== 0) {
            ElMessage.error(res.message);
            return;
          }
          ElMessage.success('样式集创建成功');
        }
        emit('saved');
        handleClose();
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={isEdit() ? '编辑样式集' : '新建样式集'}
        width="640px"
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
      >
        {{
          default: () => (
            <ElForm labelWidth="90px">
              <ElFormItem label="样式集编码" required>
                <ElInput v-model={form.code} placeholder="唯一编码，如 shanxi_green" maxlength={50} disabled={isEdit()} />
              </ElFormItem>
              <ElFormItem label="样式集名称" required>
                <ElInput v-model={form.name} placeholder="如 山西绿主题" maxlength={50} />
              </ElFormItem>
              <ElFormItem label="状态">
                <ElSelect v-model={form.status} style={{ width: '100%' }}>
                  <ElOption label="启用" value="enabled" />
                  <ElOption label="停用" value="disabled" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="描述">
                <ElInput v-model={form.description} type="textarea" rows={2} placeholder="样式集说明" maxlength={200} />
              </ElFormItem>
              <ElFormItem label="主题色">
                <ElScrollbar maxHeight="320px">
                  <div style={{ width: '100%' }}>
                    {TOKEN_GROUPS.map((g) => (
                      <div key={g.title} class={css({ marginBottom: '8px' })}>
                        <div class={css({ fontSize: '13px', color: 'var(--el-text-color-secondary)', marginBottom: '4px' })}>
                          {g.title}
                        </div>
                        {g.keys.map((item) => (
                          <div
                            key={item.key}
                            class={css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' })}
                          >
                            <span class={css({ fontSize: '13px' })}>{item.label}</span>
                            {item.type === 'color' ? (
                              <ElColorPicker
                                modelValue={tokens[item.key] || null}
                                onUpdate:modelValue={(v: string | null) => setToken(item.key, v)}
                                show-alpha
                                color-format="rgb"
                              />
                            ) : (
                              <ElInput
                                modelValue={tokens[item.key] || ''}
                                onUpdate:modelValue={(v: string) => setToken(item.key, v)}
                                style={{ width: '120px' }}
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                    <ElButton size="small" onClick={restoreDefault}>
                      恢复默认
                    </ElButton>
                  </div>
                </ElScrollbar>
              </ElFormItem>
            </ElForm>
          ),
          footer: () => (
            <div>
              <ElButton onClick={handleClose}>取消</ElButton>
              <ElButton type="primary" loading={submitting.value} onClick={handleSubmit}>
                保存
              </ElButton>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
