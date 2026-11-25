import { computed, defineComponent, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElOption, ElSelect, ElSwitch, ElTag } from 'element-plus';
import RefreshCw from '~icons/lucide/refresh-cw';
import Sparkles from '~icons/lucide/sparkles';
import PlugZap from '~icons/lucide/plug-zap';
import DatabaseZap from '~icons/lucide/database-zap';
import {
  getEmbeddingStatusApi,
  probeEmbeddingApi,
  rebuildEmbeddingApi,
  type EmbeddingProbeResult,
  type EmbeddingRebuildResult,
  type EmbeddingStatus,
} from '@/api';
import { Button, Page } from '@free-code/ui';
import { ListPanel, countChipClass, countChipValueClass, mutedClass } from '@/components/list';
import { useModuleOptions } from '@/composables/useModuleOptions';
import { hasAuth } from '@/router/utils/auth';
import { cn } from '@/utils/cn';
import { confirmAction, confirmDanger } from '@/utils/confirm';
import { sectionHintClass, sectionTitleClass } from '../styles';

/** 探测会真实调用一次上游并消耗额度：两次点击之间至少隔这么久 */
const PROBE_INTERVAL_MS = 3000;

const cardClass = 'flex flex-col gap-3 rounded-xl border border-border-light p-4';

const CONFIG_STATE_TAG = { ready: 'success', unconfigured: 'warning', disabled: 'info' } as const;

export default defineComponent({
  name: 'KnowledgeEmbedding',
  setup() {
    const { options: moduleOptions } = useModuleOptions();

    const status = ref<EmbeddingStatus | null>(null);
    const statusLoading = ref(false);
    const statusError = ref('');

    const probe = ref<EmbeddingProbeResult | null>(null);
    const probing = ref(false);
    let lastProbeAt = 0;

    /** 重建会真实调用上游、消耗额度：后端按 knowledge:ops:manage 收口 */
    const canOperate = hasAuth('knowledge:ops:manage');

    const rebuildForm = reactive({ moduleId: '', force: false });
    const rebuilding = ref(false);
    const lastRebuild = ref<EmbeddingRebuildResult | null>(null);

    const loadStatus = async () => {
      statusLoading.value = true;
      try {
        status.value = await getEmbeddingStatusApi();
        statusError.value = '';
      } catch (error) {
        statusError.value = error instanceof Error ? error.message : '状态获取失败';
      } finally {
        statusLoading.value = false;
      }
    };

    onMounted(loadStatus);

    /** 开关与配置决定能力边界，界面上必须先说清楚，再让管理员去点重建 */
    const configState = computed(() => {
      if (!status.value) return { key: 'disabled' as const, label: '状态未知' };
      if (!status.value.enabled) return { key: 'disabled' as const, label: '总开关关闭' };
      if (!status.value.configured) return { key: 'unconfigured' as const, label: '未配置服务' };
      return { key: 'ready' as const, label: '运行就绪' };
    });

    const coveragePercent = computed(() => {
      const total = status.value?.chunkTotal ?? 0;
      if (!total) return 0;
      return Math.min(100, Math.round(((status.value?.embedded ?? 0) / total) * 100));
    });

    const handleProbe = async () => {
      if (probing.value) return;
      const now = Date.now();
      if (now - lastProbeAt < PROBE_INTERVAL_MS) return;
      lastProbeAt = now;
      probing.value = true;
      try {
        probe.value = await probeEmbeddingApi();
      } catch {
        /* 业务失败已由 errorMessageResponseInterceptor 提示，保留上次探测结果 */
      } finally {
        probing.value = false;
      }
    };

    const handleRebuild = async () => {
      if (rebuilding.value) return;
      if (status.value?.configured === false) {
        ElMessage.warning('尚未配置向量化服务，无法重建');
        return;
      }
      const confirmed = rebuildForm.force
        ? await confirmDanger(
            '强制重建会覆盖已向量化的切块并重新调用上游，消耗额度且不可撤销；重建期间不要重复点击。',
            { title: '强制重建向量', confirmText: '重建', type: 'warning' },
          )
        : await confirmAction('重建会为未向量化 / 失败的切块生成向量，已完成的切块跳过。继续？', {
            title: '重建向量',
            confirmText: '重建',
          });
      if (!confirmed) return;

      rebuilding.value = true;
      lastRebuild.value = null;
      try {
        const result = await rebuildEmbeddingApi({
          ...(rebuildForm.moduleId ? { moduleId: rebuildForm.moduleId } : {}),
          force: rebuildForm.force,
        });
        lastRebuild.value = result;
        if (result.failed > 0) ElMessage.warning(`重建完成，但有 ${result.failed} 个切块失败`);
        else ElMessage.success(`重建完成：新向量化 ${result.embedded} 个切块`);
      } catch {
        // 超时 / 上游不可用时状态可能已被部分写入，刷新一次让页面回到真实值
      } finally {
        rebuilding.value = false;
        loadStatus();
      }
    };

    const renderStatTile = (label: string, value: any, tone?: string) => (
      <div class="flex flex-col gap-0.5 rounded-base bg-background-subtle/60 px-3.5 py-3">
        <span class="text-[11px] leading-4 text-foreground-secondary">{label}</span>
        <span class={cn('text-[18px] font-semibold leading-6 tabular-nums', tone || 'text-foreground-emphasis')}>
          {value}
        </span>
      </div>
    );

    const renderStatus = () => {
      if (!status.value) {
        return (
          <section class={cardClass}>
            <div class="flex flex-wrap items-center justify-between gap-3">
              <span class="text-[13px] text-foreground-secondary">
                {statusError.value ? `状态获取失败：${statusError.value}` : '正在读取向量化状态…'}
              </span>
              <Button loading={statusLoading.value} onClick={loadStatus}>
                <RefreshCw />
                重试
              </Button>
            </div>
          </section>
        );
      }

      const current = status.value;
      return (
        <section class={cardClass}>
          <div class="flex flex-wrap items-center gap-2">
            <span class={sectionTitleClass}>向量化状态</span>
            <ElTag size="small" type={CONFIG_STATE_TAG[configState.value.key]}>
              {configState.value.label}
            </ElTag>
            <span class={mutedClass}>
              模型 {current.model || '—'} · 维度 {current.dimension || '—'}
            </span>
            <span class="flex-1" />
            <Button size="small" loading={statusLoading.value} onClick={loadStatus}>
              <RefreshCw />
              刷新
            </Button>
          </div>

          <div class="grid grid-cols-2 gap-2.5 md:grid-cols-5">
            {renderStatTile('切块总数', current.chunkTotal?.toLocaleString() ?? 0)}
            {renderStatTile('已向量化', current.embedded?.toLocaleString() ?? 0, 'text-success')}
            {renderStatTile('未向量化', current.pending?.toLocaleString() ?? 0, 'text-warning')}
            {renderStatTile('向量化失败', current.failed?.toLocaleString() ?? 0, 'text-danger')}
            {renderStatTile('未纳入', current.none?.toLocaleString() ?? 0, 'text-foreground-secondary')}
          </div>

          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between text-[12px] leading-5 text-foreground-secondary">
              <span>向量覆盖率</span>
              <span class="tabular-nums">
                <span class="font-semibold text-foreground-emphasis">{current.embedded?.toLocaleString() ?? 0}</span>
                {' / '}
                {current.chunkTotal?.toLocaleString() ?? 0}（{coveragePercent.value}%）
              </span>
            </div>
            <div class="h-2 overflow-hidden rounded-full bg-background-active">
              <div class="h-full rounded-full bg-primary" style={{ width: `${coveragePercent.value}%` }} />
            </div>
            <span class={sectionHintClass}>
              「未纳入」是当前不参与向量化的切块，不是失败；失败与未向量化的切块可用重建补齐。
            </span>
          </div>
        </section>
      );
    };

    const renderProbe = () => (
      <section class={cardClass}>
        <div class="flex flex-wrap items-center gap-2">
          <span class={sectionTitleClass}>连接测试</span>
          {probe.value ? (
            <ElTag size="small" type={probe.value.available ? 'success' : 'danger'}>
              {probe.value.available ? '连接正常' : '不可用'}
            </ElTag>
          ) : null}
          <span class="flex-1" />
          <Button type="primary" loading={probing.value} disabled={probing.value} onClick={handleProbe}>
            <PlugZap />
            测试连接
          </Button>
        </div>
        <p class={sectionHintClass}>
          会真实调用一次上游 embedding 服务并消耗额度，只在排查「语义检索不生效」时使用；两次测试至少间隔 3 秒。
        </p>
        {probe.value ? (
          <div class="flex flex-col gap-1.5 rounded-base bg-background-subtle/60 px-3 py-2.5 text-[12px] leading-5">
            <div class="flex flex-wrap gap-x-5 gap-y-1 text-foreground-secondary">
              <span>
                模型 <span class="font-medium text-foreground-emphasis">{probe.value.model || '—'}</span>
              </span>
              <span>
                维度 <span class="font-medium text-foreground-emphasis">{probe.value.dimension || '—'}</span>
              </span>
              <span>
                耗时 <span class="font-medium text-foreground-emphasis">{probe.value.latencyMs ?? '—'} ms</span>
              </span>
            </div>
            {probe.value.message ? (
              <div class="whitespace-pre-wrap wrap-break-word text-foreground">返回：{probe.value.message}</div>
            ) : null}
            {probe.value.dimension && status.value?.dimension && probe.value.dimension !== status.value.dimension ? (
              <div class="text-warning">
                探测维度 {probe.value.dimension} 与状态维度 {status.value.dimension} 不一致，检索前需要重建向量。
              </div>
            ) : null}
          </div>
        ) : (
          <div class={mutedClass}>尚未测试。</div>
        )}
      </section>
    );

    const renderRebuildResult = () => {
      const result = lastRebuild.value;
      if (!result) return null;
      return (
        <div class="flex flex-col gap-1.5 rounded-base bg-background-subtle/60 px-3 py-2.5 text-[12px] leading-5">
          <div class="flex flex-wrap gap-x-5 gap-y-1 text-foreground-secondary">
            <span>
              任务 <span class="font-mono text-[11px] text-foreground-emphasis">{result.jobId || '—'}</span>
            </span>
            <span>
              扫描 <span class="font-medium text-foreground-emphasis">{result.scanned}</span>
            </span>
            <span>
              新向量化 <span class="font-medium text-success">{result.embedded}</span>
            </span>
            <span>
              失败{' '}
              <span class={cn('font-medium', result.failed > 0 ? 'text-danger' : 'text-foreground-emphasis')}>
                {result.failed}
              </span>
            </span>
            <span>
              耗时 <span class="font-medium text-foreground-emphasis">{result.latencyMs ?? '—'} ms</span>
            </span>
          </div>
          {result.message ? (
            <div class="whitespace-pre-wrap wrap-break-word text-foreground">返回：{result.message}</div>
          ) : null}
        </div>
      );
    };

    const renderRebuild = () => (
      <section class={cardClass}>
        <div class="flex flex-wrap items-center gap-2">
          <span class={sectionTitleClass}>重建向量</span>
          <span class="flex-1" />
          <Button
            type="primary"
            loading={rebuilding.value}
            disabled={rebuilding.value || status.value?.configured === false}
            onClick={handleRebuild}
          >
            <Sparkles />
            开始重建
          </Button>
        </div>
        <div class="flex flex-wrap items-center gap-x-6 gap-y-2.5">
          <label class="flex items-center gap-2 text-[12px] text-foreground-secondary">
            范围
            <ElSelect v-model={rebuildForm.moduleId} class="w-44!" filterable>
              <ElOption label="全部模块" value="" />
              {moduleOptions.value.map((option) => (
                <ElOption key={option.value} label={option.label} value={option.value} />
              ))}
            </ElSelect>
          </label>
          <label class="flex items-center gap-2 text-[12px] text-foreground-secondary">
            <ElSwitch v-model={rebuildForm.force} />
            强制重嵌（覆盖已向量化的切块）
          </label>
        </div>
        <p class={sectionHintClass}>
          同步接口且单次有上限，耗时可能几十秒（超时上限 180 秒）；超出上限会返回 1001，请按模块分批重建。
          超时后不要重复点击，先刷新状态确认真实结果。
        </p>
        {renderRebuildResult()}
      </section>
    );

    return () => (
      <Page>
        <ListPanel
          title="向量运维"
          description="查看向量化覆盖率、测试上游连通性、按模块补齐或强制重建切块向量"
          icon={DatabaseZap}
        >
          {{
            badge: () =>
              status.value ? (
                <span class={countChipClass}>
                  已向量化 <span class={countChipValueClass}>{status.value.embedded?.toLocaleString() ?? 0}</span>
                  {' / '}
                  {status.value.chunkTotal?.toLocaleString() ?? 0}
                </span>
              ) : null,
            default: () => (
              <div class="min-h-0 flex-1 overflow-auto px-5 py-4">
                <div class="flex flex-col gap-4">
                  {renderStatus()}
                  <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {renderProbe()}
                    {canOperate ? renderRebuild() : null}
                  </div>
                </div>
              </div>
            ),
          }}
        </ListPanel>
      </Page>
    );
  },
});
