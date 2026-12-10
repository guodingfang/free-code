import { computed, defineComponent, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox, ElCheckboxGroup } from 'element-plus';
import type { PageEnv, PageVersionRecord, PageVersionValue } from '@free-code/types';
import { PAGE_ENVS, PAGE_ENV_LABELS } from '@free-code/types';
import { formatPageVersion, isSamePageVersion } from '@free-code/utils';
import { Button, Dialog } from '@free-code/ui';
import type { PageEnvPointerRow } from '../types';

/**
 * 部署已有版本：一个动作可以同时挪多个环境指针（后端按环境逐个部署）。
 * 已经指向该版本的环境置灰，避免用户以为「再部署一次」会生成新版本。
 */
export default defineComponent({
  name: 'PageDeployVersionDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    record: { type: Object as PropType<PageVersionRecord | null>, default: null },
    envPointers: { type: Array as PropType<PageEnvPointerRow[]>, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'confirm'],
  setup(props, { emit }) {
    const selected = ref<PageEnv[]>([]);

    watch([() => props.modelValue, () => props.record?.version], ([visible]) => {
      if (visible) selected.value = [];
    });

    const pointerVersion = (env: PageEnv): PageVersionValue | undefined =>
      props.envPointers.find((pointer) => pointer.env === env)?.version;

    // 指针与版本记录可能一边是整数一边是字符串，比较走归一
    const isCurrent = (env: PageEnv): boolean =>
      props.record !== null && isSamePageVersion(pointerVersion(env), props.record.version);

    // 部署成功后会重拉 versions：已指向该版本的环境从选择里移除，避免部分失败后整批重试
    watch(
      () => props.envPointers,
      () => {
        selected.value = selected.value.filter((env) => !isCurrent(env));
      },
    );

    const allCurrent = computed(() => PAGE_ENVS.every((env) => isCurrent(env)));

    const confirmLabel = computed(() => {
      if (!selected.value.length) return '部署';
      if (selected.value.length === 1) return `部署到${PAGE_ENV_LABELS[selected.value[0]]}环境`;
      return `部署到 ${selected.value.length} 个环境`;
    });

    const close = () => emit('update:modelValue', false);

    return () => {
      const version = props.record?.version;
      return (
        <Dialog
          modelValue={props.modelValue}
          title={version === undefined ? '部署版本' : `部署 ${formatPageVersion(version)}`}
          width="540px"
          autoHeight
          contentHeight="70vh"
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        >
          {{
            default: () => (
              <div class="flex flex-col gap-4">
                <div class="rounded-lg bg-background-subtle px-3.5 py-3 text-xs leading-5 text-foreground-secondary">
                  部署只移动环境指针，不会生成新版本，也不会修改当前工作副本。
                </div>

                <div class="flex flex-col gap-2">
                  <span class="text-[13px] font-medium text-foreground-emphasis">部署到</span>
                  <ElCheckboxGroup v-model={selected.value} class="flex flex-col gap-2">
                    {PAGE_ENVS.map((env) => {
                      const current = pointerVersion(env);
                      const currentEnv = isCurrent(env);
                      return (
                        <div
                          key={env}
                          class="flex items-center justify-between gap-3 rounded-lg border border-border-light px-3.5 py-2.5"
                        >
                          <ElCheckbox value={env} disabled={currentEnv}>
                            {PAGE_ENV_LABELS[env]}环境
                          </ElCheckbox>
                          <span class="text-xs tabular-nums text-foreground-secondary">
                            {currentEnv
                              ? '已指向该版本'
                              : current === undefined
                                ? '未部署'
                                : `当前 ${formatPageVersion(current)}，将切换到 ${formatPageVersion(version)}`}
                          </span>
                        </div>
                      );
                    })}
                  </ElCheckboxGroup>
                </div>

                {allCurrent.value ? (
                  <div class="text-xs text-foreground-secondary">该版本已部署到全部环境，无需重复部署。</div>
                ) : selected.value.includes('prod') ? (
                  <div class="text-xs text-warning">
                    生产环境匿名可访问，部署后访客会立即看到 {formatPageVersion(version)}。
                  </div>
                ) : null}
              </div>
            ),
            footer: () => (
              <div class="flex justify-end gap-2">
                <Button onClick={close}>取消</Button>
                <Button
                  type="primary"
                  loading={props.loading}
                  disabled={!selected.value.length}
                  onClick={() => emit('confirm', [...selected.value])}
                >
                  {confirmLabel.value}
                </Button>
              </div>
            ),
          }}
        </Dialog>
      );
    };
  },
});
