import { computed, defineComponent, ref, useId, watch } from 'vue';
import type { PropType } from 'vue';
import { ElInput } from 'element-plus';
import { Check } from '@free-code/icons';
import type { PageEnv, PageVersionValue } from '@free-code/types';
import { PAGE_ENVS, PAGE_ENV_LABELS } from '@free-code/types';
import {
  PAGE_VERSION_BUMPS,
  cleanPageVersionInput,
  comparePageVersion,
  formatPageVersion,
  isValidPageVersion,
  normalizePageVersion,
  planPageVersion,
} from '@free-code/utils';
import type { PageVersionBump } from '@free-code/utils';
import { cn } from '@/utils/cn';
import { Button } from '@free-code/ui/src/General';
import { Dialog } from '@free-code/ui/src/Dialog';
import type { PublishEnvPointer } from '../usePageActions';

type VersionMode = PageVersionBump | 'custom';

/** 环境卡：把「当前部署 + 发布到」合成一份信息，省掉一次心算 */
const envCardClass = 'relative block cursor-pointer';
const envCardBodyClass =
  'box-border flex h-full flex-col justify-center gap-1 rounded-base border border-border-light bg-background-subtle/40 px-3 py-2.5 transition-colors peer-checked:border-primary peer-checked:bg-primary/10 peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40';

/**
 * 发布弹窗：发布 = 生成新版本并把**一个**环境指针指过去，所以这里必须先选目标环境。
 * 服务端 `publish(env=x)` 不会同步其它环境，弹窗要把「其它环境保持当前版本」写清楚。
 * 版本号按语义化规范走：修复升末位、功能升中间位、不兼容升首位，也允许手填（含回退）。
 *
 * 版式与 admin 的发布弹窗保持一致（两边是同一个流程，样式分叉会让人以为行为也不同）；
 * 分段按钮的标记与 admin 的 `Segment` inline 一致，只是编辑器侧不引 admin 的组件。
 */
export default defineComponent({
  name: 'EditorPublishDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    /** 最近一次发布的版本号，用于推荐下一版；发布后以服务端返回为准（编辑器侧可能是 null） */
    version: { type: [Number, String] as PropType<PageVersionValue | null>, default: null },
    envPointers: { type: Array as PropType<PublishEnvPointer[]>, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: boolean) => true,
    confirm: (_env: PageEnv, _version: string) => true,
  },
  setup(props, { emit }) {
    const envGroupName = `publish-env-${useId()}`;
    const targetEnv = ref<PageEnv>('prod');
    const versionMode = ref<VersionMode>('patch');
    const customVersion = ref('');

    // 每次打开都回到默认的生产环境与本轮推荐版本，避免上一次选择被误当成本次意图
    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        targetEnv.value = 'prod';
        versionMode.value = 'patch';
        customVersion.value = planPageVersion(props.version, 'patch');
      },
    );

    const pointerVersion = (env: PageEnv): PageVersionValue | undefined =>
      props.envPointers.find((pointer) => pointer.env === env)?.version;

    const currentVersion = computed(() => formatPageVersion(props.version, '首次发布'));
    const targetEnvLabel = computed(() => PAGE_ENV_LABELS[targetEnv.value]);

    /** 选「自定义」时直接用输入值，其余按三档推算（首次发布一律 1.0.0 起步） */
    const resolvedVersion = computed(() =>
      versionMode.value === 'custom'
        ? cleanPageVersionInput(customVersion.value)
        : planPageVersion(props.version, versionMode.value),
    );

    const versionInvalid = computed(() => !isValidPageVersion(resolvedVersion.value));

    /** 手填低于当前版本不算错误（允许人为回退），但必须提示会出现重复版本号 */
    const rolledBack = computed(
      () => !versionInvalid.value && comparePageVersion(resolvedVersion.value, props.version) === -1,
    );

    const activeBump = computed(() => PAGE_VERSION_BUMPS.find((bump) => bump.value === versionMode.value));
    const modeChip = computed(() => (versionMode.value === 'custom' ? '自定义' : (activeBump.value?.chip ?? '新版本')));
    const modeHint = computed(() =>
      versionMode.value === 'custom'
        ? '手填完整版本号，可升可降；回退时版本历史里会出现相同版本号。'
        : (activeBump.value?.hint ?? ''),
    );

    const segmentItems = computed(() => [
      ...PAGE_VERSION_BUMPS.map((bump) => ({ label: bump.label, value: bump.value })),
      { label: '自定义', value: 'custom' },
    ]);

    const confirm = () => emit('confirm', targetEnv.value, normalizePageVersion(resolvedVersion.value) ?? '');

    const close = () => emit('update:modelValue', false);

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="发布页面"
        width="560px"
        autoHeight
        contentHeight="70vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class="flex flex-col gap-5">
              <section class="flex flex-col gap-2">
                <span class="text-[13px] font-medium text-foreground-emphasis">发布到</span>
                <div class="grid grid-cols-3 gap-2" role="radiogroup" aria-label="发布到">
                  {PAGE_ENVS.map((env) => {
                    const current = pointerVersion(env);
                    const active = targetEnv.value === env;
                    return (
                      <label key={env} class={envCardClass}>
                        <input
                          type="radio"
                          class="peer sr-only"
                          name={envGroupName}
                          checked={active}
                          onChange={() => (targetEnv.value = env)}
                        />
                        <span class={envCardBodyClass}>
                          <span class="flex items-center justify-between gap-1">
                            <span class="text-[13px] font-medium text-foreground-emphasis">
                              {PAGE_ENV_LABELS[env]}环境
                            </span>
                            {active ? <Check class="size-3.5 shrink-0 text-primary" /> : null}
                          </span>
                          <span class="text-[11px] leading-4 tabular-nums text-foreground-secondary">
                            {current === undefined ? '未部署' : `当前 ${formatPageVersion(current)}`}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <span class="text-[11px] leading-4 text-foreground-secondary">
                  只移动所选环境的指针，其它环境保持当前版本。
                </span>
              </section>

              <section class="flex flex-col gap-2">
                <div class="flex items-baseline gap-1.5">
                  <span class="text-[13px] font-medium text-foreground-emphasis">版本号</span>
                  <span class="text-[11px] tabular-nums text-foreground-secondary">当前 {currentVersion.value}</span>
                </div>
                <div class="flex items-center gap-2">
                  <span class="text-xs text-foreground-secondary">将发布</span>
                  <span
                    class={cn(
                      'text-[20px] font-semibold leading-7 tabular-nums',
                      versionInvalid.value ? 'text-foreground-secondary' : 'text-primary',
                    )}
                  >
                    {versionInvalid.value ? '—' : formatPageVersion(resolvedVersion.value)}
                  </span>
                  <span class="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] leading-4 text-primary">
                    {modeChip.value}
                  </span>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <div class="inline-flex items-center gap-0.5 rounded-lg bg-background-subtle p-0.5">
                    {segmentItems.value.map((item) => {
                      const active = versionMode.value === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          // 选中态走 data 变体：同属性 utility 的胜负由生成顺序决定，不能只叠 class
                          data-active={active}
                          class={cn(
                            'inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-[7px] border-0 bg-transparent px-3 py-1 font-[inherit] text-[12px] leading-5',
                            'text-foreground-secondary transition-colors hover:text-foreground',
                            'data-[active=true]:bg-background-white data-[active=true]:font-medium data-[active=true]:text-primary',
                            'data-[active=true]:shadow-[0_1px_2px_rgba(0,0,0,0.08)]',
                          )}
                          onClick={() => (versionMode.value = item.value as VersionMode)}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                  {versionMode.value === 'custom' ? (
                    <span class="w-36">
                      <ElInput v-model={customVersion.value} placeholder="如 1.0.0" maxlength={20} />
                    </span>
                  ) : null}
                </div>
                <span
                  class={cn(
                    'text-[11px] leading-4',
                    versionInvalid.value ? 'text-danger' : 'text-foreground-secondary',
                  )}
                >
                  {versionInvalid.value ? '版本号要写成 主.次.修 三段数字，例如 1.0.0' : modeHint.value}
                </span>
              </section>

              <div class="flex flex-col gap-1 rounded-lg bg-background-subtle px-3.5 py-3 text-xs leading-5 text-foreground-secondary">
                {rolledBack.value ? (
                  <span class="text-warning">
                    {`低于当前 ${currentVersion.value}，版本历史里会出现重复版本号，确认是有意回退再继续。`}
                  </span>
                ) : null}
                <span>
                  {targetEnv.value === 'prod'
                    ? '生产环境匿名可访问，发布后访客会立即看到新内容。'
                    : `${targetEnvLabel.value}环境需要登录后才能预览，不会影响生产环境。`}
                </span>
                <span>未保存的画布改动不会进入快照，需要先保存再发布。</span>
              </div>
            </div>
          ),
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={close}>取消</Button>
              <Button type="primary" loading={props.loading} disabled={versionInvalid.value} onClick={confirm}>
                {versionInvalid.value
                  ? `发布到${targetEnvLabel.value}环境`
                  : `发布 ${formatPageVersion(resolvedVersion.value)} 到${targetEnvLabel.value}环境`}
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
