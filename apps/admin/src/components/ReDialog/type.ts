import type { CSSProperties, VNode, Component } from "vue";

type DoneFn = (cancel?: boolean) => void;
type EventType =
  | "open"
  | "close"
  | "openAutoFocus"
  | "closeAutoFocus"
  | "fullscreenCallBack";
type ArgsType = {
  /** cancel=取消、sure=确定、close=关闭按钮/遮罩/ESC */
  command: "cancel" | "sure" | "close";
};
type ButtonType =
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "text";

type DialogProps = {
  visible?: boolean;
  title?: string;
  width?: string | number;
  /** fullscreen 与 fullscreenIcon 同时传时仅 fullscreen 生效 */
  fullscreen?: boolean;
  fullscreenIcon?: boolean;
  top?: string;
  modal?: boolean;
  /** 嵌套 Dialog 必须为 true */
  appendToBody?: boolean;
  lockScroll?: boolean;
  class?: string;
  style?: CSSProperties;
  openDelay?: number;
  closeDelay?: number;
  closeOnClickModal?: boolean;
  closeOnPressEscape?: boolean;
  showClose?: boolean;
  /** 需调用 done 才真正关闭 */
  beforeClose?: (done: DoneFn) => void;
  draggable?: boolean;
  center?: boolean;
  alignCenter?: boolean;
  destroyOnClose?: boolean;
};

type Popconfirm = {
  title?: string;
  confirmButtonText?: string;
  cancelButtonText?: string;
  confirmButtonType?: ButtonType;
  cancelButtonType?: ButtonType;
  icon?: string | Component;
  iconColor?: string;
  hideIcon?: boolean;
  hideAfter?: number;
  teleported?: boolean;
  persistent?: boolean;
  width?: string | number;
};

type BtnClickDialog = {
  options?: DialogOptions;
  index?: number;
};
type BtnClickButton = {
  btn?: ButtonProps;
  index?: number;
};
type ButtonProps = {
  label: string;
  size?: "large" | "default" | "small";
  type?: "primary" | "success" | "warning" | "danger" | "info";
  plain?: boolean;
  text?: boolean;
  bg?: boolean;
  link?: boolean;
  round?: boolean;
  circle?: boolean;
  popconfirm?: Popconfirm;
  loading?: boolean;
  loadingIcon?: string | Component;
  disabled?: boolean;
  icon?: string | Component;
  autofocus?: boolean;
  nativeType?: "button" | "submit" | "reset";
  autoInsertSpace?: boolean;
  color?: string;
  dark?: boolean;
  tag?: string | Component;
  btnClick?: ({
    dialog,
    button
  }: {
    dialog: BtnClickDialog;
    button: BtnClickButton;
  }) => void;
};

interface DialogOptions extends DialogProps {
  props?: any;
  hideFooter?: boolean;
  popconfirm?: Popconfirm;
  sureBtnLoading?: boolean;
  headerRenderer?: ({
    close,
    titleId,
    titleClass
  }: {
    close: Function;
    titleId: string;
    titleClass: string;
  }) => VNode | Component;
  contentRenderer?: ({
    options,
    index
  }: {
    options: DialogOptions;
    index: number;
  }) => VNode | Component;
  /** 会覆盖 footerButtons 及默认的取消/确定按钮 */
  footerRenderer?: ({
    options,
    index
  }: {
    options: DialogOptions;
    index: number;
  }) => VNode | Component;
  footerButtons?: Array<ButtonProps>;
  open?: ({
    options,
    index
  }: {
    options: DialogOptions;
    index: number;
  }) => void;
  /** 仅点击关闭按钮/遮罩/ESC 时触发 */
  close?: ({
    options,
    index
  }: {
    options: DialogOptions;
    index: number;
  }) => void;
  /** args.command: cancel=取消、sure=确定、close=关闭按钮/遮罩/ESC */
  closeCallBack?: ({
    options,
    index,
    args
  }: {
    options: DialogOptions;
    index: number;
    args: any;
  }) => void;
  fullscreenCallBack?: ({
    options,
    index
  }: {
    options: DialogOptions;
    index: number;
  }) => void;
  openAutoFocus?: ({
    options,
    index
  }: {
    options: DialogOptions;
    index: number;
  }) => void;
  closeAutoFocus?: ({
    options,
    index
  }: {
    options: DialogOptions;
    index: number;
  }) => void;
  /** 需调用 done 才真正关闭 */
  beforeCancel?: (
    done: Function,
    {
      options,
      index
    }: {
      options: DialogOptions;
      index: number;
    }
  ) => void;
  /** 需调用 done 才真正关闭 */
  beforeSure?: (
    done: Function,
    {
      options,
      index,
      closeLoading
    }: {
      options: DialogOptions;
      index: number;
      closeLoading: Function;
    }
  ) => void;
}

export type { EventType, ArgsType, DialogProps, ButtonProps, DialogOptions };
