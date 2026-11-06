import { computed, defineComponent, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElRadioButton, ElRadioGroup } from 'element-plus';
import type { PageEnv } from '@free-code/types';
import { PAGE_ENVS, PAGE_ENV_LABELS } from '@free-code/types';
import { Button, Dialog } from '@free-code/ui';
import type { PublishEnvPointer } from '../usePageActions';

/**
 * 发布弹窗：发布 = 生成新版本并把**一个**环境指针指过去，所以必须先选目标环境。
 * 服务端 `publish(env=x)` 不会同步其它环境，弹窗要把「其它环境保持当前版本」写清楚。
 */
export default defineComponent({
  name: 'EditorPublishDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    /** 最近一次发布的版本号，仅用于提示下一版；发布后以服务端返回为准 */
    version: { type: Number as PropType<number | null>, default: null },
    envPointers: { type: Array as PropType<PublishEnvPointer[]>, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'confirm'],
  setup(props, { emit }) {
    const targetEnv = ref<PageEnv>('prod');

    // 每次打开都回到默认的生产环境，避免上一次选择被误当成本次意图
    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) targetEnv.value = 'prod';
      },
    );

    const pointerVersion = (env: PageEnv): number | undefined =>
      props.envPointers.find((pointer) => pointer.env === env)?.version;

    const nextVersion = computed(() => (props.version == null ? null : props.version + 1));

    const summary = computed(() => {
      const versionText = nextVersion.value === null ? '新版本' : `v${nextVersion.value} `;
      // 发布快照读的是服务端工作副本，不是画布内存：未保存的改动不会进快照
      return `将基于最近一次保存的工作副本生成${versionText}快照，并部署到「${PAGE_ENV_LABELS[targetEnv.value]}」环境；其它环境保持当前版本。`;
    });

    const close = () => emit('update:modelValue', false);

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="发布页面"
        width="540px"
        autoHeight
        contentHeight="70vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class="flex flex-col gap-4">
              <div class="flex flex-col gap-2">
                <span class="text-[13px] font-medium text-foreground-emphasis">当前部署</span>
                <div class="grid grid-cols-3 gap-2">
                  {PAGE_ENVS.map((env) => (
                    <div key={env} class="rounded-lg border border-border-light bg-background-subtle px-3 py-2">
                      <div class="text-xs text-foreground-secondary">{PAGE_ENV_LABELS[env]}环境</div>
                      <div class="mt-0.5 text-[13px] font-medium tabular-nums text-foreground-emphasis">
                        {pointerVersion(env) === undefined ? '未部署' : `v${pointerVersion(env)}`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div class="flex flex-col gap-2">
                <span class="text-[13px] font-medium text-foreground-emphasis">发布到</span>
                <ElRadioGroup v-model={targetEnv.value}>
                  {PAGE_ENVS.map((env) => (
                    <ElRadioButton key={env} value={env}>
                      {PAGE_ENV_LABELS[env]}
                    </ElRadioButton>
                  ))}
                </ElRadioGroup>
              </div>

              <div class="rounded-lg bg-background-subtle px-3.5 py-3 text-xs leading-5 text-foreground-secondary">
                <div>{summary.value}</div>
                <div class="mt-1">画布上还没保存的改动不会进入快照，需要先保存再发布。</div>
                {targetEnv.value === 'prod' ? (
                  <div class="mt-1 text-warning">生产环境匿名可访问，发布后访客会立即看到新内容。</div>
                ) : (
                  <div class="mt-1">该环境需要登录后才能预览，不会影响生产环境。</div>
                )}
              </div>
            </div>
          ),
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={close}>取消</Button>
              <Button type="primary" loading={props.loading} onClick={() => emit('confirm', targetEnv.value)}>
                发布到{PAGE_ENV_LABELS[targetEnv.value]}环境
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
