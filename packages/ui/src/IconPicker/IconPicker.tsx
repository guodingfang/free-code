import { computed, defineComponent, ref, watch, type PropType } from 'vue';
import { ElEmpty, ElInput, ElPagination, ElPopover } from 'element-plus';
import { css, cx } from '@emotion/css';
import { refDebounced } from '@vueuse/core';
import { Grip, Grid3x3, RenderIcon, isIconifyName } from '@free-code/icons';
import { fetchIconsData } from './iconCollections';

const rootClass = css({ width: '100%' });
/** 输入框左侧的当前图标预览：与文本同高，不抢输入区宽度 */
const previewClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  color: 'var(--foreground-color-emphasis)',
});
const pickerBtnClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '18px',
  height: '18px',
  padding: 0,
  border: 'none',
  borderRadius: '4px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'color .15s',
  '&:hover': { color: 'var(--primary-color)' },
  '&:disabled': { cursor: 'not-allowed', opacity: 0.5 },
});
const panelClass = css({ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' });
const searchClass = css({ width: '100%' });
const gridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(6, 1fr)',
  gap: '2px',
  maxHeight: '252px',
  overflowY: 'auto',
  padding: '2px 0',
});
const cellClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  height: '40px',
  padding: 0,
  border: '1px solid transparent',
  borderRadius: '6px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s, border-color .15s',
  '&:hover': { background: 'var(--background-color-hover)', color: 'var(--primary-color)' },
});
const cellActiveClass = css({
  color: 'var(--primary-color)',
  borderColor: 'var(--primary-color)',
  background: 'color-mix(in srgb, var(--primary-color) 10%, transparent)',
});
const emptyWrapClass = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '2px',
  padding: '4px 0 8px',
});
const emptyHintClass = css({ fontSize: '12px', lineHeight: 1.6, color: 'var(--foreground-color-secondary)' });
const footerClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  paddingTop: '6px',
  borderTop: '1px solid var(--border-color-light)',
});
const countClass = css({ fontSize: '12px', color: 'var(--foreground-color-secondary)' });

/**
 * IconPicker —— 图标选择器（输入框 + 可选图标网格弹层）。
 *
 * 参考 invest-pro 的 icon-picker：`@iconify/vue` 只能按名渲染、没有本地清单，所以候选列表
 * 按 `prefix` 从 iconify collection 接口拉取（缓存 / 在途去重 / 超时见 iconCollections.ts），
 * 宿主还可以用 `icons` 传一份**本地兜底清单**（离线可用，且排在前面，方便优先选到本地注册过的图标）。
 *
 * 输入框本身始终可编辑：iconify 集合里没有的图标（iconfont、私有集）仍能直接手填。
 * 取值统一 iconify 标准名 `prefix:name`；后端存别的写法（如菜单的 `ep/document`）由宿主在边界转换。
 */
export default defineComponent({
  name: 'IconPicker',
  props: {
    /** 当前图标名，形如 `ep:box` */
    modelValue: { type: String, default: '' },
    /** 在线拉取的 iconify 集合前缀 */
    prefix: { type: String, default: 'ep' },
    /** 本地兜底候选（完整名，如 `ep:document`），永远排在在线结果之前 */
    icons: { type: Array as PropType<string[]>, default: () => [] },
    /** 是否请求 iconify 集合接口（离线场景可关掉，只留 `icons` 与手输） */
    autoFetch: { type: Boolean, default: true },
    /** 每页图标数（6 列） */
    pageSize: { type: Number, default: 40 },
    placeholder: { type: String, default: '选择或输入图标名，如 ep:box' },
    disabled: { type: Boolean, default: false },
    clearable: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'change'],
  setup(props, { emit }) {
    const visible = ref(false);
    const keyword = ref('');
    /** 300ms 防抖：集合可能有上千个图标，逐字符重算过滤没必要 */
    const keywordDebounced = refDebounced(keyword, 300);
    const remoteIcons = ref<string[]>([]);
    const loading = ref(false);
    const currentPage = ref(1);

    /** 兼容后端常见的 `ep/document` 写法，只用于预览与高亮比对，不改写 modelValue */
    const normalize = (icon: string) => (icon || '').trim().replace('/', ':');
    const selectedName = computed(() => normalize(props.modelValue));
    /** 冒号两侧都要有名字才渲染预览：打字过程中的 `ep:` 不该去请求一个空图标 */
    const hasPreview = computed(() => isIconifyName(selectedName.value) && /^[^:]+:[^:]+$/.test(selectedName.value));

    const candidates = computed(() => Array.from(new Set([...props.icons, ...remoteIcons.value])));
    const filtered = computed(() => {
      const query = keywordDebounced.value.trim().toLowerCase();
      if (!query) return candidates.value;
      return candidates.value.filter((name) => name.toLowerCase().includes(query));
    });
    const pagedIcons = computed(() => {
      const start = (currentPage.value - 1) * props.pageSize;
      return filtered.value.slice(start, start + props.pageSize);
    });

    const load = async (prefix: string) => {
      if (!props.autoFetch || !prefix) {
        remoteIcons.value = [];
        return;
      }
      loading.value = true;
      remoteIcons.value = await fetchIconsData(prefix);
      loading.value = false;
    };

    watch(
      () => props.prefix,
      (prefix) => {
        currentPage.value = 1;
        void load(prefix);
      },
      { immediate: true },
    );
    watch(keywordDebounced, () => {
      currentPage.value = 1;
    });

    const setValue = (value: string) => emit('update:modelValue', value);
    const choose = (icon: string) => {
      emit('update:modelValue', icon);
      emit('change', icon);
      visible.value = false;
    };

    const renderPanel = () => (
      <div class={panelClass}>
        <ElInput
          class={searchClass}
          size="small"
          clearable
          modelValue={keyword.value}
          placeholder="搜索图标"
          onUpdate:modelValue={(value: string) => (keyword.value = value)}
        />
        {pagedIcons.value.length ? (
          <div class={gridClass}>
            {pagedIcons.value.map((icon) => (
              <button
                key={icon}
                type="button"
                title={icon}
                aria-label={icon}
                class={cx(cellClass, icon === selectedName.value ? cellActiveClass : '')}
                onClick={() => choose(icon)}
              >
                <RenderIcon icon={icon} size={16} />
              </button>
            ))}
          </div>
        ) : (
          <div class={emptyWrapClass}>
            <ElEmpty description={loading.value ? '正在加载图标…' : '没有匹配的图标'} imageSize={48} />
            <span class={emptyHintClass}>也可以直接在输入框里填写图标名</span>
          </div>
        )}
        {filtered.value.length ? (
          <div class={footerClass}>
            <span class={countClass}>
              共 {filtered.value.length} 个{loading.value ? '（加载中…）' : ''}
            </span>
            {filtered.value.length > props.pageSize ? (
              <ElPagination
                small
                background
                layout="prev, pager, next"
                total={filtered.value.length}
                pageSize={props.pageSize}
                currentPage={currentPage.value}
                // Element Plus 的 emit 名是 update:current-page，JSX 属性只能按 kebab 写
                {...{ 'onUpdate:current-page': (page: number) => (currentPage.value = page) }}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    );

    return () => (
      <div class={rootClass}>
        <ElInput
          modelValue={props.modelValue}
          disabled={props.disabled}
          clearable={props.clearable}
          placeholder={props.placeholder}
          onUpdate:modelValue={setValue}
          v-slots={{
            prefix: () => (
              <span class={previewClass}>
                <RenderIcon icon={hasPreview.value ? selectedName.value : Grip} size={14} />
              </span>
            ),
            suffix: () => (
              // 触发器只包后缀按钮，不包整个输入框：包整框时打字会反复开合弹层
              <ElPopover
                trigger="click"
                width={360}
                placement="bottom-end"
                popperClass="icon-picker-popper"
                visible={visible.value}
                onUpdate:visible={(value: boolean) => (visible.value = value)}
                v-slots={{
                  reference: () => (
                    <button
                      type="button"
                      title="选择图标"
                      aria-label="选择图标"
                      class={pickerBtnClass}
                      disabled={props.disabled}
                    >
                      <Grid3x3 size={14} />
                    </button>
                  ),
                  default: renderPanel,
                }}
              />
            ),
          }}
        />
      </div>
    );
  },
});
