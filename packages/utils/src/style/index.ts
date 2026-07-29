import _ from 'lodash';
import { Size } from './size';
import { flexLayoutStyle } from './layoutStyle';
import { otherStyle } from './otherStyle';
import { scale } from './scale';
import { Color } from './colors';

type position = 'static' | 'relative' | 'absolute' | 'sticky' | 'fixed';

type boxSizing = 'border-box' | 'content-box';

export const Line = {
  pt0: 0,
  pt1: 1,
  pt2: 2,
  pt3: 3,
  pt4: 4,
  pt5: 5,
} as const;

const style: any = {};

const fontSize = [8, 10, 11, 12, 14, 15, 16, 18, 20, 22, 24, 26, 28, 30] as const;
_.forEach(fontSize, (n: number) => {
  style[`fs_${n}`] = {
    fontSize: n,
  };
});

_.forEach(Color, (value: string, key: string) => {
  style[`co_${key}`] = {
    color: value,
  };
  style[`bgc_${key}`] = {
    backgroundColor: value,
  };
});

const height = { ...Size } as const;
_.forEach(height, (value: number, key: string) => {
  style[`h_${key}`] = {
    height: scale(value),
  };
  style[`lh_${key}`] = {
    lineHeight: scale(value),
  };
});

const width = { ...Size } as const;
_.forEach(width, (value: number, key: string) => {
  style[`w_${key}`] = {
    width: scale(value),
  };
});

_.forEach(width, (value: number, key: string) => {
  style[`wh_${key}`] = {
    width: scale(value),
    height: scale(value),
  };
});

const radius = { ...Size } as const;
_.forEach(radius, (value: number, key: string) => {
  style[`br_${key}`] = {
    borderRadius: value,
  };
});

const whatFrom = {
  m: 'margin',
  p: 'padding',
} as const;

const whereFrom = {
  a: '',
  t: 'Top',
  r: 'Right',
  b: 'Bottom',
  l: 'Left',
} as const;

const WhatWhereKeyAndValues = {
  ma: 'margin',
  mt: 'marginTop',
  mr: 'marginRight',
  mb: 'marginBottom',
  ml: 'marginLeft',
  pa: 'padding',
  pt: 'paddingTop',
  pr: 'paddingRight',
  pb: 'paddingBottom',
  pl: 'paddingLeft',
} as const;

const what = _.toPairs(whatFrom);
const where = _.toPairs(whereFrom);

_.forEach(what, ([whatShort, whatLong]: [string, string]) => {
  _.forEach(where, ([whereShort, whereLong]: [string, string]) => {
    _.forEach(Size, (_scale: number, key: string) => {
      style[`${whatShort}${whereShort}_${key}`] = {
        [`${whatLong}${whereLong}`]: scale(_scale),
      };
    });
  });
});

const radiusVerFrom = {
  t: 'Top',
  b: 'Bottom',
} as const;
const ver = _.toPairs(radiusVerFrom);

const radiusHorFrom = {
  l: 'Left',
  r: 'Right',
  s: 'Start',
  e: 'End',
} as const;
const radiusVerHorFrom = {
  tl: 'TopLeft',
  tr: 'TopRight',
  ts: 'TopStart',
  te: 'TopEnd',
  bl: 'BottomLeft',
  br: 'BottomRight',
  bs: 'BottomStart',
  be: 'BottomEnd',
} as const;

const hor = _.toPairs(radiusHorFrom);

_.forEach(ver, ([whatShort, whatLong]: [string, string]) => {
  _.forEach(hor, ([whereShort, whereLong]: [string, string]) => {
    _.forEach(Size, (_scale: number, key: string) => {
      style[`b${whatShort}${whereShort}r_${key}`] = {
        [`border${whatLong}${whereLong}Radius`]: _scale,
      };
    });
  });
});

const borderWidthFrom = {
  '': '',
  l: 'Left',
  r: 'Right',
  s: 'Start',
  e: 'End',
  t: 'Top',
  b: 'Bottom',
} as const;
const borderWidthArr = _.toPairs(borderWidthFrom);

_.forEach(borderWidthArr, ([whereShort, whereLong]: [string, string]) => {
  _.forEach(Line, (_scale: number, key: string) => {
    style[`b${whereShort}w_${key}`] = {
      [`border${whereLong}Width`]: scale(_scale),
      [`border${whereLong}Style`]: 'solid',
    };
  });
});

_.forEach(borderWidthArr, ([whereShort, whereLong]: [string, string]) => {
  _.forEach(Color, (color: string, key: string) => {
    style[`b${whereShort}c_${key}`] = {
      [`border${whereLong}Color`]: color,
    };
  });
});

const basicStyle = {
  ta_c: {
    textAlign: 'center',
  },
  ta_l: {
    textAlign: 'left',
  },
  of_v: {
    overflow: 'visible',
  },
  of_h: {
    overflow: 'hidden',
  },
  wid_100: {
    width: '100%',
  },
  wid_80: {
    width: '80%',
  },
  wid_60: {
    width: '60%',
  },
  hei_100: {
    height: '100%',
  },
  hei_80: {
    height: '80%',
  },
  po_a: {
    position: 'absolute' as position,
  },
  po_r: {
    position: 'relative' as position,
  },
  fw_w: {
    flexWrap: 'wrap',
  },
  fw_wr: {
    flexWrap: 'wrap-reverse',
  },
  b_sz: {
    boxSizing: 'border-box' as boxSizing,
  },
};

const absoluteFrom = {
  t: 'top',
  b: 'bottom',
  r: 'right',
  l: 'left',
} as const;

const absoluteFromArr = _.toPairs(absoluteFrom);

_.forEach(absoluteFromArr, ([whereShort, whereLong]: [string, string]) => {
  _.forEach(Size, (_scale: number, key: string) => {
    style[`${whereShort}_${key}`] = {
      [`${whereLong}`]: scale(_scale),
    };
  });
});

const fontWeight = {
  fw_n: {
    fontWeight: 'normal',
  },
  fw_r: {
    fontWeight: 'normal',
  },
  fw_m: {
    fontWeight: '500',
  },
  fw_b: {
    fontWeight: 'bold',
  },
};

/**
 * height
 */
type HeightEnum = keyof typeof Size;
type HeightKeyType<T extends string> = `h_${T}`;
type HeightType = HeightKeyType<HeightEnum>;
type HeightProps = { [key in HeightType]: { height: number } };

/**
 * width
 */
type WidthEnum = keyof typeof Size;
type WidthKeyType<T extends string> = `w_${T}`;
type WidthType = WidthKeyType<WidthEnum>;
type WidthProps = { [key in WidthType]: { width: number } };

/**
 * width and height
 */
type WidthHeightEnum = keyof typeof Size;
type WidthHeightKeyType<T extends string> = `wh_${T}`;
type WidthHeightType = WidthHeightKeyType<WidthHeightEnum>;
type WidthHeightProps = {
  [key in WidthHeightType]: { width: number; height: number };
};

/**
 * lineHeight
 */
type LineHeightEnum = keyof typeof Size;
type LineHeightKeyType<T extends string> = `lh_${T}`;
type LineHeightType = LineHeightKeyType<LineHeightEnum>;
type LineHeightProps = { [key in LineHeightType]: { lineHeight: number } };

/**
 * color
 */
type ColorEnum = keyof typeof Color;
type ColorKeyType<T extends string> = `co_${T}`;
type ColorType = ColorKeyType<ColorEnum>;
type ColorProps = { [key in ColorType]: { color: string } };

/**
 * backgroundColor
 */
type BackgroundColorEnum = keyof typeof Color;
type BackgroundColorKeyType<T extends string> = `bgc_${T}`;
type BackgroundColorType = BackgroundColorKeyType<BackgroundColorEnum>;
type BackgroundColorProps = {
  [key in BackgroundColorType]: { backgroundColor: string };
};

/**
 * borderRadius
 */
type BorderRadiusEnum = keyof typeof Size;
type BorderRadiusKeyType<T extends string> = `br_${T}`;
type BorderRadiusType = BorderRadiusKeyType<BorderRadiusEnum>;
type BorderRadiusProps = {
  [key in BorderRadiusType]: { borderRadius: number };
};

//borderRadius
type UnionBorderRadiusToValues<
  K extends keyof typeof radiusVerFrom = keyof typeof radiusVerFrom,
  P extends keyof typeof radiusHorFrom = keyof typeof radiusHorFrom,
  S extends SizeKey = SizeKey,
> = {
  [KEY in `${K}${P}`]: {
    [K in `b${KEY}r_${S}`]: {
      [A in `border${(typeof radiusVerHorFrom)[KEY]}Radius`]: number;
    };
  };
};

type BorderRadiusValues = Values<UnionBorderRadiusToValues>;
type BorderCornerRadiusProps = UnionToIntersection<BorderRadiusValues>;

//borderWidth

type UnionBorderWidth<
  K extends keyof typeof borderWidthFrom = keyof typeof borderWidthFrom,
  S extends keyof typeof Line = keyof typeof Line,
> = {
  [KEY in K]: {
    [key in `b${KEY}w_${S}`]: {
      [A in `border${(typeof borderWidthFrom)[KEY]}Width`]: number;
    };
  };
};
type BorderWidthValues = Values<UnionBorderWidth>;
type BorderWidthProps = UnionToIntersection<BorderWidthValues>;

/**
 * borderColor
 */
type UnionBorderColor<
  K extends keyof typeof borderWidthFrom = keyof typeof borderWidthFrom,
  S extends ColorEnum = ColorEnum,
> = {
  [KEY in K]: {
    [key in `b${KEY}c_${S}`]: {
      [A in `border${(typeof borderWidthFrom)[KEY]}Color`]: string;
    };
  };
};
type BorderColorValues = Values<UnionBorderColor>;
type BorderColorProps = UnionToIntersection<BorderColorValues>;

/**
 * absolute
 */
type UnionAbsolute<K extends keyof typeof absoluteFrom = keyof typeof absoluteFrom, S extends SizeKey = SizeKey> = {
  [KEY in K]: {
    [key in `${KEY}_${S}`]: {
      [A in (typeof absoluteFrom)[KEY]]: string;
    };
  };
};
type AbsoluteValues = Values<UnionAbsolute>;
type AbsoluteProps = UnionToIntersection<AbsoluteValues>;

/**
 * fs10 = {fontSize:10}
 * fontSize type
 */
type FontSizeEnum = (typeof fontSize)[number];
type FontSizeKeyType<T extends number> = `fs_${T}`;
type FontSizeType = FontSizeKeyType<FontSizeEnum>;
type FontSizeProps = { [key in FontSizeType]: { fontSize: number } };

type SizeKey = keyof typeof Size;
type WhatKey = keyof typeof whatFrom;
type WhereKey = keyof typeof whereFrom;

type WhatWhereKeyAndValuesType = typeof WhatWhereKeyAndValues;

type UnionKeyToValues<K extends WhatKey = WhatKey, P extends WhereKey = WhereKey, S extends SizeKey = SizeKey> = {
  [KEY in `${K}${P}`]: {
    [K in `${KEY}_${S}`]: { [A in WhatWhereKeyAndValuesType[KEY]]: number };
  };
};

type UnionToIntersection<U> = (U extends any ? (k: U) => void : never) extends (k: infer I) => void ? I : never;

type Values<T> = T[keyof T];
type SpaceProps = Values<UnionKeyToValues>;
type UnionSpaceProps = UnionToIntersection<SpaceProps>;

type CSType = FontSizeProps &
  UnionSpaceProps &
  ColorProps &
  BackgroundColorProps &
  LineHeightProps &
  BorderRadiusProps &
  HeightProps &
  WidthProps &
  WidthHeightProps &
  BorderCornerRadiusProps &
  BorderWidthProps &
  BorderColorProps &
  AbsoluteProps;

const csb = style as CSType;
const cs = {
  ...csb,
  ...basicStyle,
  ...flexLayoutStyle,
  ...otherStyle,
  ...fontWeight,
};

export { cs };
