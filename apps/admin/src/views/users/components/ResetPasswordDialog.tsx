import { defineComponent, ref, watch } from 'vue';
import { ElButton, ElForm, ElFormItem, ElInput, ElMessage } from 'element-plus';
import { css } from '@emotion/css';
import { resetUserPasswordApi } from '@/api';
import { Dialog } from '@free-code/ui';

const hintClass = css({
  marginBottom: '12px',
  fontSize: '12px',
  lineHeight: '18px',
  color: 'var(--el-text-color-secondary)',
});

/** 重置用户密码弹窗：确认后调用 resetUserPassword，成功后 emit saved */
export default defineComponent({
  name: 'ResetPasswordDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    user: { type: Object as () => { id: string; name: string } | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const password = ref('');
    const submitting = ref(false);

    // 每次打开清空密码输入
    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) password.value = '';
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleReset = async () => {
      if (!props.user) return;
      if (!password.value) {
        ElMessage.warning('请输入新密码');
        return;
      }
      submitting.value = true;
      try {
        await resetUserPasswordApi(props.user.id, password.value);
        ElMessage.success('密码已重置');
        emit('saved');
        handleClose();
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={`重置密码 · ${props.user?.name || ''}`}
        width="440px"
        autoHeight
        contentHeight="60vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div>
              <div class={hintClass}>重置后该用户的旧密码立即失效，需要使用新密码重新登录。</div>
              <ElForm labelWidth="90px">
                <ElFormItem label="新密码" required>
                  <ElInput
                    v-model={password.value}
                    type="password"
                    placeholder="请输入新密码"
                    show-password
                    onKeydown={(event: Event | KeyboardEvent) =>
                      (event as KeyboardEvent).key === 'Enter' && handleReset()
                    }
                  />
                </ElFormItem>
              </ElForm>
            </div>
          ),
          footer: () => (
            <div>
              <ElButton onClick={handleClose}>取消</ElButton>
              <ElButton type="primary" loading={submitting.value} onClick={handleReset}>
                确认重置
              </ElButton>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
