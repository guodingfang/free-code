<script setup lang="ts">
import {
  ref,
  unref,
  watch,
  reactive,
  computed,
  nextTick,
  onUnmounted,
  onBeforeMount
} from "vue";
import { emitter } from "@/utils/mitt";
import LayPanel from "../lay-panel/index.vue";
import { useNav } from "@/layout/hooks/useNav";
import { useAppStoreHook } from "@/store/modules/app";
import { useMultiTagsStoreHook } from "@/store/modules/multiTags";
import Segmented, { type OptionsType } from "@/components/ReSegmented";
import { useDataThemeChange } from "@/layout/hooks/useDataThemeChange";
import { useDark, useGlobal, debounce, isNumber } from "@pureadmin/utils";
import {
  PRESET_COLORS,
  darkTokens,
  lightTokens,
  normalizeHex,
  useTheme
} from "@free-code/ui/src/Themes";

import LeftArrow from "~icons/lucide/chevron-left?width=20&height=20";
import RightArrow from "~icons/lucide/chevron-right?width=20&height=20";
import CheckIcon from "~icons/lucide/check";
import ResetIcon from "~icons/lucide/rotate-ccw";
import DayIcon from "@/assets/svg/day.svg?component";
import DarkIcon from "@/assets/svg/dark.svg?component";
import SystemIcon from "@/assets/svg/system.svg?component";

const { device } = useNav();
const { isDark } = useDark();
const { $storage } = useGlobal<GlobalPropertiesApi>();

/**
 * 主题色：与编辑器端主题气泡共用同一套色板和持久化（themeState 的 --primary-color）。
 * 主色一旦是语义 token，Element Plus 色阶、Tailwind token、业务组件会一起变，
 * 不再是 pure-admin 原来那套只改侧栏的独立皮肤。
 */
const {
  isDark: themeDark,
  light: lightTheme,
  dark: darkTheme,
  setToken: setThemeToken,
  reset: resetThemeTokens
} = useTheme();

const currentPrimary = computed(
  () =>
    (themeDark.value ? darkTheme : lightTheme)["--primary-color"] || "#409eff"
);
const normalizedPrimary = computed(() => normalizeHex(currentPrimary.value));
const customColorValue = computed(() => normalizedPrimary.value || "#409eff");
const defaultPrimary = computed(
  () => (themeDark.value ? darkTokens : lightTokens)["--primary-color"]
);
const themeColorOptions = computed(() => [
  defaultPrimary.value,
  ...PRESET_COLORS
]);

function setPrimaryColor(color: string) {
  setThemeToken("--primary-color", color);
}

function onCustomColorInput(event: Event) {
  const value = (event.target as HTMLInputElement)?.value;
  if (value) setPrimaryColor(value);
}

/** 与编辑器主题气泡一致：恢复内置默认值（浅深两套一起回到 catalog 默认） */
function resetPrimaryColor() {
  resetThemeTokens();
}

const mixRef = ref();
const verticalRef = ref();
const horizontalRef = ref();

const {
  dataTheme,
  overallStyle,
  layoutTheme,
  toggleClass,
  dataThemeChange
} = useDataThemeChange();

/* body添加layout属性，作用于src/style/sidebar.scss */
if (unref(layoutTheme)) {
  const layout = unref(layoutTheme).layout;
  const theme = unref(layoutTheme).theme;
  document.documentElement.setAttribute("data-theme", theme);
  setLayoutModel(layout);
}

/** 默认灵动模式 */
const markValue = ref($storage.configure?.showModel ?? "smart");

const logoVal = ref($storage.configure?.showLogo ?? true);

const settings = reactive({
  greyVal: $storage.configure.grey,
  weakVal: $storage.configure.weak,
  tabsVal: $storage.configure.hideTabs,
  showLogo: $storage.configure.showLogo,
  showModel: $storage.configure.showModel,
  hideFooter: $storage.configure.hideFooter,
  multiTagsCache: $storage.configure.multiTagsCache,
  stretch: $storage.configure.stretch
});

function storageConfigureChange<T>(key: string, val: T): void {
  const storageConfigure = $storage.configure;
  storageConfigure[key] = val;
  $storage.configure = storageConfigure;
}

/** 灰色模式设置 */
const greyChange = (value): void => {
  const htmlEl = document.querySelector("html");
  toggleClass(settings.greyVal, "html-grey", htmlEl);
  storageConfigureChange("grey", value);
};

/** 色弱模式设置 */
const weekChange = (value): void => {
  const htmlEl = document.querySelector("html");
  toggleClass(settings.weakVal, "html-weakness", htmlEl);
  storageConfigureChange("weak", value);
};

/** 隐藏标签页设置 */
const tagsChange = () => {
  const showVal = settings.tabsVal;
  storageConfigureChange("hideTabs", showVal);
  emitter.emit("tagViewsChange", showVal as unknown as string);
};

/** 隐藏页脚设置 */
const hideFooterChange = () => {
  const hideFooter = settings.hideFooter;
  storageConfigureChange("hideFooter", hideFooter);
};

/** 标签页持久化设置 */
const multiTagsCacheChange = () => {
  const multiTagsCache = settings.multiTagsCache;
  storageConfigureChange("multiTagsCache", multiTagsCache);
  useMultiTagsStoreHook().multiTagsCacheChange(multiTagsCache);
};

function onChange({ option }) {
  const { value } = option;
  markValue.value = value;
  storageConfigureChange("showModel", value);
  emitter.emit("tagViewsShowModel", value);
}

/** 侧边栏Logo */
function logoChange() {
  unref(logoVal)
    ? storageConfigureChange("showLogo", true)
    : storageConfigureChange("showLogo", false);
  emitter.emit("logoChange", unref(logoVal));
}

function setFalse(Doms): any {
  Doms.forEach(v => {
    toggleClass(false, "is-select", unref(v));
  });
}

/** 页宽 */
const stretchTypeOptions = computed<Array<OptionsType>>(() => {
  return [
    {
      label: "固定",
      tip: "紧凑页面，轻松找到所需信息",
      value: "fixed"
    },
    {
      label: "自定义",
      tip: "最小1280、最大1600",
      value: "custom"
    }
  ];
});

const setStretch = value => {
  settings.stretch = value;
  storageConfigureChange("stretch", value);
};

const stretchTypeChange = ({ option }) => {
  const { value } = option;
  value === "custom" ? setStretch(1440) : setStretch(false);
};

const themeOptions = computed<Array<OptionsType>>(() => {
  return [
    {
      label: "浅色",
      icon: DayIcon,
      theme: "light",
      tip: "清新启航，点亮舒适的工作界面",
      iconAttrs: { fill: isDark.value ? "#fff" : "#000" }
    },
    {
      label: "深色",
      icon: DarkIcon,
      theme: "dark",
      tip: "月光序曲，沉醉于夜的静谧雅致",
      iconAttrs: { fill: isDark.value ? "#fff" : "#000" }
    },
    {
      label: "自动",
      icon: SystemIcon,
      theme: "system",
      tip: "同步时光，界面随晨昏自然呼应",
      iconAttrs: { fill: isDark.value ? "#fff" : "#000" }
    }
  ];
});

const markOptions = computed<Array<OptionsType>>(() => {
  return [
    {
      label: "灵动",
      tip: "灵动标签，添趣生辉",
      value: "smart"
    },
    {
      label: "卡片",
      tip: "卡片标签，高效浏览",
      value: "card"
    },
    {
      label: "谷歌",
      tip: "谷歌风格，经典美观",
      value: "chrome"
    }
  ];
});

/** 设置导航模式 */
function setLayoutModel(layout: string) {
  layoutTheme.value.layout = layout;
  window.document.body.setAttribute("layout", layout);
  $storage.layout = {
    layout,
    theme: layoutTheme.value.theme,
    darkMode: $storage.layout?.darkMode,
    sidebarStatus: $storage.layout?.sidebarStatus,
    epThemeColor: $storage.layout?.epThemeColor,
    themeColor: $storage.layout?.themeColor,
    overallStyle: $storage.layout?.overallStyle
  };
  useAppStoreHook().setLayout(layout);
}

watch($storage, ({ layout }) => {
  switch (layout["layout"]) {
    case "vertical":
      toggleClass(true, "is-select", unref(verticalRef));
      debounce(setFalse([horizontalRef]), 50);
      debounce(setFalse([mixRef]), 50);
      break;
    case "horizontal":
      toggleClass(true, "is-select", unref(horizontalRef));
      debounce(setFalse([verticalRef]), 50);
      debounce(setFalse([mixRef]), 50);
      break;
    case "mix":
      toggleClass(true, "is-select", unref(mixRef));
      debounce(setFalse([verticalRef]), 50);
      debounce(setFalse([horizontalRef]), 50);
      break;
  }
});

const mediaQueryList = window.matchMedia("(prefers-color-scheme: dark)");

/** 根据操作系统主题设置平台整体风格 */
function updateTheme() {
  if (overallStyle.value !== "system") return;
  if (mediaQueryList.matches) {
    dataTheme.value = true;
  } else {
    dataTheme.value = false;
  }
  dataThemeChange(overallStyle.value);
}

function removeMatchMedia() {
  mediaQueryList.removeEventListener("change", updateTheme);
}

/** 监听操作系统主题改变 */
function watchSystemThemeChange() {
  updateTheme();
  removeMatchMedia();
  mediaQueryList.addEventListener("change", updateTheme);
}

onBeforeMount(() => {
  /* 初始化系统配置 */
  nextTick(() => {
    watchSystemThemeChange();
    settings.greyVal &&
      document.querySelector("html")?.classList.add("html-grey");
    settings.weakVal &&
      document.querySelector("html")?.classList.add("html-weakness");
    settings.tabsVal && tagsChange();
    settings.hideFooter && hideFooterChange();
  });
});

onUnmounted(() => removeMatchMedia);
</script>

<template>
  <LayPanel>
    <div class="setting-panel">
      <p class="setting-label">整体风格</p>
      <Segmented
        resize
        class="select-none"
        :modelValue="overallStyle === 'system' ? 2 : dataTheme ? 1 : 0"
        :options="themeOptions"
        @change="
          theme => {
            theme.index === 1 && theme.index !== 2
              ? (dataTheme = true)
              : (dataTheme = false);
            overallStyle = theme.option.theme;
            dataThemeChange(theme.option.theme);
            theme.index === 2 && watchSystemThemeChange();
          }
        "
      />

      <p class="setting-label">
        <span>主题色</span>
        <span class="setting-value">{{ currentPrimary.toUpperCase() }}</span>
      </p>
      <div class="theme-swatches">
        <button
          v-for="(color, index) in themeColorOptions"
          :key="color"
          type="button"
          class="theme-swatch"
          :class="{
            'is-active': normalizeHex(color) === normalizedPrimary
          }"
          :style="{ background: color, '--swatch-color': color }"
          :title="
            index === 0
              ? `默认主题色 ${color.toUpperCase()}`
              : color.toUpperCase()
          "
          :aria-label="
            index === 0
              ? `使用默认主题色 ${color.toUpperCase()}`
              : `使用主题色 ${color.toUpperCase()}`
          "
          :aria-pressed="normalizeHex(color) === normalizedPrimary"
          @click="setPrimaryColor(color)"
        >
          <CheckIcon
            v-if="normalizeHex(color) === normalizedPrimary"
            class="theme-swatch-check"
          />
        </button>
      </div>
      <div class="theme-footer">
        <label class="theme-custom" title="自定义主题色">
          <span
            class="theme-custom-dot"
            :style="{ background: currentPrimary }"
          />
          <span>自定义颜色</span>
          <input
            type="color"
            :value="customColorValue"
            aria-label="自定义主题色"
            @input="onCustomColorInput"
          />
        </label>
        <button type="button" class="theme-reset" @click="resetPrimaryColor">
          <ResetIcon class="theme-reset-icon" />
          <span>恢复默认</span>
        </button>
      </div>

      <p class="setting-label">导航模式</p>
      <ul class="pure-theme">
        <li
          ref="verticalRef"
          v-tippy="{
            content: '左侧菜单，亲切熟悉',
            zIndex: 41000
          }"
          :class="layoutTheme.layout === 'vertical' ? 'is-select' : ''"
          @click="setLayoutModel('vertical')"
        >
          <div />
          <div />
        </li>
        <li
          v-if="device !== 'mobile'"
          ref="horizontalRef"
          v-tippy="{
            content: '顶部菜单，简洁概览',
            zIndex: 41000
          }"
          :class="layoutTheme.layout === 'horizontal' ? 'is-select' : ''"
          @click="setLayoutModel('horizontal')"
        >
          <div />
          <div />
        </li>
        <li
          v-if="device !== 'mobile'"
          ref="mixRef"
          v-tippy="{
            content: '混合菜单，灵活多变',
            zIndex: 41000
          }"
          :class="layoutTheme.layout === 'mix' ? 'is-select' : ''"
          @click="setLayoutModel('mix')"
        >
          <div />
          <div />
        </li>
      </ul>

      <template v-if="useAppStoreHook().getViewportWidth > 1280">
        <p class="setting-label">页宽</p>
        <Segmented
          resize
          class="select-none"
          :modelValue="isNumber(settings.stretch) ? 1 : 0"
          :options="stretchTypeOptions"
          @change="stretchTypeChange"
        />
        <el-input-number
          v-if="isNumber(settings.stretch)"
          v-model="settings.stretch as number"
          class="stretch-input"
          :min="1280"
          :max="1600"
          controls-position="right"
          @change="value => setStretch(value)"
        />
        <button v-else type="button" class="stretch-preview" @click="setStretch(!settings.stretch)">
          <div
            class="stretch-preview-inner"
            :style="{ width: settings.stretch ? '48%' : '80%' }"
          >
            <IconifyIconOffline
              :icon="settings.stretch ? RightArrow : LeftArrow"
            />
            <span class="stretch-line" />
            <IconifyIconOffline
              :icon="settings.stretch ? LeftArrow : RightArrow"
            />
          </div>
        </button>
      </template>

      <p class="setting-label">页签风格</p>
      <Segmented
        resize
        class="select-none"
        :modelValue="markValue === 'smart' ? 0 : markValue === 'card' ? 1 : 2"
        :options="markOptions"
        @change="onChange"
      />

      <p class="setting-label">界面显示</p>
      <ul class="setting">
        <li>
          <span>灰色模式</span>
          <el-switch
            v-model="settings.greyVal"
            inline-prompt
            active-text="开"
            inactive-text="关"
            @change="greyChange"
          />
        </li>
        <li>
          <span>色弱模式</span>
          <el-switch
            v-model="settings.weakVal"
            inline-prompt
            active-text="开"
            inactive-text="关"
            @change="weekChange"
          />
        </li>
        <li>
          <span>隐藏标签页</span>
          <el-switch
            v-model="settings.tabsVal"
            inline-prompt
            active-text="开"
            inactive-text="关"
            @change="tagsChange"
          />
        </li>
        <li>
          <span>隐藏页脚</span>
          <el-switch
            v-model="settings.hideFooter"
            inline-prompt
            active-text="开"
            inactive-text="关"
            @change="hideFooterChange"
          />
        </li>
        <li>
          <span>Logo</span>
          <el-switch
            v-model="logoVal"
            inline-prompt
            :active-value="true"
            :inactive-value="false"
            active-text="开"
            inactive-text="关"
            @change="logoChange"
          />
        </li>
        <li>
          <span>页签持久化</span>
          <el-switch
            v-model="settings.multiTagsCache"
            inline-prompt
            active-text="开"
            inactive-text="关"
            @change="multiTagsCacheChange"
          />
        </li>
      </ul>
    </div>
  </LayPanel>
</template>

<style lang="scss" scoped>
:deep(.el-divider__text) {
  font-size: 16px;
  font-weight: 700;
}

:deep(.el-switch__core) {
  --el-switch-off-color: var(--pure-switch-off-color);

  min-width: 36px;
  height: 18px;
}

:deep(.el-switch__core .el-switch__action) {
  height: 14px;
}

.pure-theme {
  display: flex;
  gap: 10px;

  li {
    position: relative;
    width: 60px;
    height: 40px;
    overflow: hidden;
    cursor: pointer;
    background: var(--background-color-emphasis);
    border: 1px solid var(--border-color-light);
    border-radius: 8px;
    box-shadow: none;
    transition:
      border-color 0.15s ease,
      box-shadow 0.15s ease;

    &:hover {
      border-color: var(--border-color-strong);
    }

    &.is-select {
      border-color: var(--el-color-primary);
      box-shadow: 0 0 0 2px
        color-mix(in srgb, var(--el-color-primary) 20%, transparent);
    }

    &:nth-child(1) {
      div {
        &:nth-child(1) {
          width: 30%;
          height: 100%;
          background: var(--background-color);
          border-right: 1px solid var(--border-color-light);
        }

        &:nth-child(2) {
          position: absolute;
          top: 0;
          right: 0;
          width: 70%;
          height: 30%;
          background: var(--background-color);
          border-bottom: 1px solid var(--border-color-light);
        }
      }
    }

    &:nth-child(2) {
      div {
        &:nth-child(1) {
          width: 100%;
          height: 30%;
          background: var(--background-color);
          border-bottom: 1px solid var(--border-color-light);
        }
      }
    }

    &:nth-child(3) {
      div {
        &:nth-child(1) {
          width: 100%;
          height: 30%;
          background: var(--background-color);
          border-bottom: 1px solid var(--border-color-light);
        }

        &:nth-child(2) {
          position: absolute;
          bottom: 0;
          left: 0;
          width: 30%;
          height: 70%;
          background: var(--background-color);
          border-right: 1px solid var(--border-color-light);
        }
      }
    }
  }
}

/* ===== 面板排版：分节标题 + 控件 ===== */

.setting-panel {
  padding: 20px;
}

.setting-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 22px 0 10px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--foreground-color-emphasis);

  &:first-child {
    margin-top: 0;
  }
}

.setting-value {
  font-family: var(--font-family-mono);
  font-size: 11px;
  font-weight: 400;
  letter-spacing: 0.02em;
  color: var(--foreground-color-secondary);
}

/* ===== 主题色：与编辑器主题气泡同一套色块语言（6 列、选中打勾、自身色描边） ===== */

.theme-swatches {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}

.theme-swatch {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 28px;
  padding: 0;
  cursor: pointer;
  border: 1px solid var(--border-color-light);
  border-radius: 7px;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;

  &:hover {
    box-shadow: var(--shadow-md);
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(0);
  }

  &:focus-visible {
    outline: 2px solid var(--border-color-focus);
    outline-offset: 2px;
  }

  &.is-active {
    outline: 2px solid var(--swatch-color);
    outline-offset: 2px;
  }
}

.theme-swatch-check {
  width: 14px;
  height: 14px;
  color: #fff;
  filter: drop-shadow(0 1px 1px rgb(0 0 0 / 45%));
}

.theme-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 12px;
  margin-top: 14px;
  border-top: 1px solid var(--border-color-light);
}

.theme-custom,
.theme-reset {
  display: inline-flex;
  align-items: center;
  height: 28px;
  font-size: 12px;
  color: var(--foreground-color-secondary);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 6px;
  transition:
    background-color 0.15s,
    color 0.15s;

  &:hover {
    color: var(--foreground-color-emphasis);
    background: var(--background-color-hover);
  }
}

.theme-custom {
  position: relative;
  gap: 7px;
  padding: 0 8px 0 6px;

  &:focus-within {
    outline: 2px solid var(--border-color-focus);
    outline-offset: 1px;
  }

  /* 原生取色器铺满整行，点文字也能唤起 */
  input[type="color"] {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    padding: 0;
    cursor: pointer;
    border: none;
    opacity: 0;
  }
}

.theme-custom-dot {
  width: 12px;
  height: 12px;
  flex-shrink: 0;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px var(--border-color-light);
}

.theme-reset {
  gap: 4px;
  padding: 0 8px;
}

.theme-reset-icon {
  width: 12px;
  height: 12px;
}

/* ===== 页宽：自定义档位的虚线预览条 ===== */

.stretch-input {
  width: 100% !important;
  margin-top: 10px;
}

.stretch-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 64px;
  margin-top: 10px;
  color: var(--el-color-primary);
  cursor: pointer;
  background: transparent;
  border: 1px dashed var(--border-color);
  border-radius: 8px;
  transition:
    background-color 0.15s,
    border-color 0.15s;

  &:hover {
    background: var(--background-color-hover);
    border-color: var(--el-color-primary);
  }
}

.stretch-preview-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  transition: width 0.3s ease;
}

.stretch-line {
  flex: 1;
  height: 0;
  border-bottom: 1px dashed currentcolor;
}

/* ===== 界面显示：一行一个开关，行间用发丝线分隔 ===== */

.setting {
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 38px;
    font-size: 13px;
    color: var(--foreground-color);

    & + li {
      border-top: 1px solid var(--border-color-light);
    }
  }
}
</style>
