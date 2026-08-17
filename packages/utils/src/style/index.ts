import * as _ from 'lodash-es';
import { Size } from './size';
import { flexLayoutStyle } from './layoutStyle';
import { otherStyle } from './otherStyle';
import { scale } from './scale';
import { Color } from './colors';

type Position = 'static' | 'relative' | 'absolute' | 'sticky' | 'fixed';

export const Line = {
  pt0: 0,
  pt1: 1,
  pt2: 2,
  pt3: 3,
  pt4: 4,
  pt5: 5,
} as const;

// ====== 运行时样式对象 ======

const style: Record<string, Record<string, any>> = {};

/** 遍历 scale 对象，按 prefix + cssProp 生成原子样式 */
function mapScale<V extends string | number>(
  source: Record<string, V>,
  prefix: string,
  cssProps: string | string[],
  transform?: (v: V) => string | number,
  extra?: Record<string, any>,
) {
  const props = Array.isArray(cssProps) ? cssProps : [cssProps];
  _.forEach(source, (value, key) => {
    const val = transform ? transform(value) : value;
    const rule: Record<string, any> = { ...extra };
    props.forEach((p) => {
      rule[p] = val;
    });
    style[`${prefix}_${key}`] = rule;
  });
}

// ====== 配置常量 ======

/** 间距方向 { whatShort: whatLong } */
const WHAT = { m: 'margin', p: 'padding' } as const;

/** 间距位置 { whereShort: whereLong } */
const WHERE = { a: '', t: 'Top', r: 'Right', b: 'Bottom', l: 'Left' } as const;

/** 圆角垂直方向 */
const RADIUS_VER = { t: 'Top', b: 'Bottom' } as const;

/** 圆角水平方向 */
const RADIUS_HOR = { l: 'Left', r: 'Right', s: 'Start', e: 'End' } as const;

/** 边框方向 (空串 = 四边) */
const BORDER_DIRS = { '': '', l: 'Left', r: 'Right', t: 'Top', b: 'Bottom', s: 'Start', e: 'End' } as const;

/** 绝对定位方向 */
const ABS_DIRS = { t: 'top', b: 'bottom', l: 'left', r: 'right' } as const;

/** 字号列表 */
const fontSize = [8, 10, 11, 12, 14, 15, 16, 18, 20, 22, 24, 26, 28, 30] as const;

// ====== 运行时样式生成 ======

// 字号
_.forEach(fontSize, (n: number) => {
  style[`fs_${n}`] = { fontSize: n };
});

// 颜色 & 背景色
mapScale(Color, 'co', 'color');
mapScale(Color, 'bgc', 'backgroundColor');

// 尺寸属性（走 scale → px 字符串）
mapScale(Size, 'h', 'height', scale);
mapScale(Size, 'w', 'width', scale);
mapScale(Size, 'wh', ['width', 'height'], scale);
mapScale(Size, 'lh', 'lineHeight', scale);

// gap 属性（统一 gap + 分别控制 row-gap / column-gap）
mapScale(Size, 'gap', 'gap', scale);
mapScale(Size, 'rg', 'rowGap', scale);
mapScale(Size, 'cg', 'columnGap', scale);

// 圆角（raw number，不经过 scale）
mapScale(Size, 'br', 'borderRadius');

// 间距 = WHAT × WHERE × Size
_.forEach(WHAT, (whatLong, whatShort) => {
  _.forEach(WHERE, (whereLong, whereShort) => {
    mapScale(Size, `${whatShort}${whereShort}`, `${whatLong}${whereLong}`, scale);
  });
});

// 水平/垂直方向间距快捷方式
mapScale(Size, 'px', ['paddingLeft', 'paddingRight'], scale);
mapScale(Size, 'py', ['paddingTop', 'paddingBottom'], scale);
mapScale(Size, 'mx', ['marginLeft', 'marginRight'], scale);
mapScale(Size, 'my', ['marginTop', 'marginBottom'], scale);

// 圆角角 = RADIUS_VER × RADIUS_HOR × Size
_.forEach(RADIUS_VER, (verLong, verShort) => {
  _.forEach(RADIUS_HOR, (horLong, horShort) => {
    _.forEach(Size, (value, key) => {
      style[`b${verShort}${horShort}r_${key}`] = {
        [`border${verLong}${horLong}Radius`]: value,
      };
    });
  });
});

// 边框宽度 = BORDER_DIRS × Line (含 borderStyle: solid)
_.forEach(BORDER_DIRS, (dirLong, dirShort) => {
  mapScale(Line, `b${dirShort}w`, `border${dirLong}Width`, scale, {
    [`border${dirLong}Style`]: 'solid',
  });
});

// 边框颜色 = BORDER_DIRS × Color
_.forEach(BORDER_DIRS, (dirLong, dirShort) => {
  mapScale(Color, `b${dirShort}c`, `border${dirLong}Color`);
});

// 绝对定位 = ABS_DIRS × Size
_.forEach(ABS_DIRS, (dirLong, dirShort) => {
  mapScale(Size, dirShort, dirLong, scale);
});

// ====== 静态样式 ======

const basicStyle = {
  ta_c: { textAlign: 'center' as const },
  ta_l: { textAlign: 'left' as const },
  of_v: { overflow: 'visible' as const },
  of_h: { overflow: 'hidden' as const },
  wid_100: { width: '100%' as const },
  wid_80: { width: '80%' as const },
  wid_60: { width: '60%' as const },
  hei_100: { height: '100%' as const },
  hei_80: { height: '80%' as const },
  po_a: { position: 'absolute' as Position },
  po_r: { position: 'relative' as Position },
  fw_wr: { flexWrap: 'wrap-reverse' as const },
};

const fontWeight = {
  fw_n: { fontWeight: 'normal' as const },
  fw_r: { fontWeight: 'normal' as const },
  fw_m: { fontWeight: '500' as const },
  fw_b: { fontWeight: 'bold' as const },
};

// ====== TypeScript 类型推导 ======

type Values<T> = T[keyof T];
type UnionToIntersection<U> = (U extends any ? (k: U) => void : never) extends (k: infer I) => void ? I : never;

// 工具：从 { prefix, cssProp, source, hasTransform } 推导单属性样式类型
type ScaleStyle<Prefix extends string, CssProps extends string, Source, IsString extends boolean> = {
  [K in keyof Source & string as `${Prefix}_${K}`]: { [P in CssProps]: IsString extends true ? string : number };
};

// 字号
type FontSizeProps = { [K in (typeof fontSize)[number] as `fs_${K}`]: { fontSize: number } };

// 尺寸属性（走 scale → string）
type HeightProps = ScaleStyle<'h', 'height', typeof Size, true>;
type WidthProps = ScaleStyle<'w', 'width', typeof Size, true>;
type WidthHeightProps = ScaleStyle<'wh', 'width' | 'height', typeof Size, true>;
type LineHeightProps = ScaleStyle<'lh', 'lineHeight', typeof Size, true>;

// gap 属性
type GapProps = ScaleStyle<'gap', 'gap', typeof Size, true>;
type RowGapProps = ScaleStyle<'rg', 'rowGap', typeof Size, true>;
type ColumnGapProps = ScaleStyle<'cg', 'columnGap', typeof Size, true>;

// 圆角（raw → number）
type BorderRadiusProps = ScaleStyle<'br', 'borderRadius', typeof Size, false>;

// 颜色
type ColorProps = { [K in keyof typeof Color & string as `co_${K}`]: { color: string } };
type BackgroundColorProps = { [K in keyof typeof Color & string as `bgc_${K}`]: { backgroundColor: string } };

// 间距 = WHAT × WHERE × Size
type SpacingMap = {
  [W in keyof typeof WHAT & string]: {
    [H in keyof typeof WHERE & string]: {
      [S in keyof typeof Size & string as `${W}${H}_${S}`]: {
        [_ in `${(typeof WHAT)[W]}${(typeof WHERE)[H]}`]: string;
      };
    };
  };
};
type SpacingStyle = UnionToIntersection<Values<Values<SpacingMap>>>;

// 水平/垂直方向间距快捷方式
type PxProps = ScaleStyle<'px', 'paddingLeft' | 'paddingRight', typeof Size, true>;
type PyProps = ScaleStyle<'py', 'paddingTop' | 'paddingBottom', typeof Size, true>;
type MxProps = ScaleStyle<'mx', 'marginLeft' | 'marginRight', typeof Size, true>;
type MyProps = ScaleStyle<'my', 'marginTop' | 'marginBottom', typeof Size, true>;

// 圆角角 = RADIUS_VER × RADIUS_HOR × Size（raw number）
type BorderRadiusCornerMap = {
  [V in keyof typeof RADIUS_VER & string]: {
    [H in keyof typeof RADIUS_HOR & string]: {
      [S in keyof typeof Size & string as `b${V}${H}r_${S}`]: {
        [_ in `border${(typeof RADIUS_VER)[V]}${(typeof RADIUS_HOR)[H]}Radius`]: number;
      };
    };
  };
};
type BorderCornerRadiusStyle = UnionToIntersection<Values<Values<BorderRadiusCornerMap>>>;

// 边框宽度 = BORDER_DIRS × Line（含 borderStyle）
type BorderWidthMap = {
  [D in keyof typeof BORDER_DIRS & string]: {
    [L in keyof typeof Line & string as `b${D}w_${L}`]: {
      [_ in `border${(typeof BORDER_DIRS)[D]}Width`]: string;
    } & {
      [_ in `border${(typeof BORDER_DIRS)[D]}Style`]: 'solid';
    };
  };
};
type BorderWidthStyle = UnionToIntersection<Values<BorderWidthMap>>;

// 边框颜色 = BORDER_DIRS × Color
type BorderColorMap = {
  [D in keyof typeof BORDER_DIRS & string]: {
    [C in keyof typeof Color & string as `b${D}c_${C}`]: {
      [_ in `border${(typeof BORDER_DIRS)[D]}Color`]: string;
    };
  };
};
type BorderColorStyle = UnionToIntersection<Values<BorderColorMap>>;

// 绝对定位 = ABS_DIRS × Size
type AbsoluteMap = {
  [D in keyof typeof ABS_DIRS & string]: {
    [S in keyof typeof Size & string as `${D}_${S}`]: {
      [_ in (typeof ABS_DIRS)[D]]: string;
    };
  };
};
type AbsoluteStyle = UnionToIntersection<Values<AbsoluteMap>>;

// ====== 最终类型 & 导出 ======

type CSType = FontSizeProps &
  SpacingStyle &
  ColorProps &
  BackgroundColorProps &
  LineHeightProps &
  BorderRadiusProps &
  HeightProps &
  WidthProps &
  WidthHeightProps &
  BorderCornerRadiusStyle &
  BorderWidthStyle &
  BorderColorStyle &
  GapProps &
  RowGapProps &
  ColumnGapProps &
  PxProps &
  PyProps &
  MxProps &
  MyProps &
  AbsoluteStyle;

const csb = style as CSType;
const cs = {
  ...csb,
  ...basicStyle,
  ...flexLayoutStyle,
  ...otherStyle,
  ...fontWeight,
};

export { cs };
