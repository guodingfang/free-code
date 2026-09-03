/** 通用表单校验规则 */

export default {
  required: (name: string, trigger?: string) => {
    return {
      required: true,
      message: `${name}为必填项`,
      trigger: trigger || 'blur',
    };
  },
  max3number: {
    pattern: /^\d+(\.\d{1,3})?$/,
    message: '请输入最多保留三位小数的数字',
    trigger: 'blur',
  },
  max2number: {
    pattern: /^\d+(\.\d{1,2})?$/,
    message: '请输入最多保留两位小数的数字',
    trigger: 'blur',
  },
  anyMax6number: {
    pattern: /^-?\d+(\.\d{1,6})?$/,
    message: '请输入最多保留六位小数的数字',
    trigger: 'blur',
  },
  anyMax3number: {
    pattern: /^-?\d+(\.\d{1,3})?$/,
    message: '请输入最多保留三位小数的数字',
    trigger: 'blur',
  },
  anyMax2number: {
    pattern: /^-?\d+(\.\d{1,2})?$/,
    message: '请输入最多保留两位小数的数字',
    trigger: 'blur',
  },
  isRate: {
    pattern: /^\d+\.\d+$/,
    message: '请输入保留两位小数的数字',
    trigger: 'blur',
  },
  phone: {
    pattern: /^(?:(?:\+|00)86)?1[3-9]\d{9}$/,
    message: '请输入正确手机号码',
    trigger: 'blur',
  },
  positiveInteger: {
    pattern: /^\+?[1-9]\d*$/,
    message: '请输入正整数',
    trigger: 'blur',
  },
  positiveIntegers: {
    pattern: /^([1-9]?\d|100)$/,
    message: '请输入1~100之间的整数',
    trigger: 'blur',
  },
  textChecked: {
    pattern: /^[一-龥a-zA-Z0-9]{0,50}$/,
    message: '最多可输入50位字符，仅支持数字、英文大小写、中文',
    trigger: 'blur',
  },
  textCheckeds: {
    pattern: /^.{0,200}$/,
    message: '最多可输入200位字符',
    trigger: 'blur',
  },
  textCheckedNumber: {
    pattern: /^.{0,20}$/,
    message: '最多可输入20位字符',
    trigger: 'blur',
  },
  textChecked12: {
    pattern: /^.{0,12}$/,
    message: '最多可输入12位字符',
    trigger: 'blur',
  },
  textChecked8: {
    pattern: /^.{0,8}$/,
    message: '最多可输入8位字符',
    trigger: 'blur',
  },
  separate: {
    pattern:
      /^([一-龥a-zA-Z0-9+#-（）ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫ]{1,},){0,}([一-龥a-zA-Z0-9+#-（）ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫ]{1,})$/,
    message: '只允许使用英文逗号分隔（不能输入除+ # - （ ）外的特殊字符，末尾不能加逗号）',
    trigger: 'blur',
  },
  number: {
    pattern: /^\d+$/,
    message: '仅支持数字',
    trigger: 'blur',
  },
  percentdot2: {
    pattern: /^\d+$/,
    message: '小数点后最多保留两位小数',
    trigger: 'blur',
  },
  positiveFloat: {
    pattern: /^([1-9]\d*(\.\d{1,2})?|([0](\.([0][1-9]|[1-9]\d{0,1}))))$/,
    message: '请输入最多保留两位小数的正数',
    trigger: 'blur',
  },
  positiveFloats: {
    pattern: /^[0-9]+(\.[0-9]{1,3})?$/,
    message: '输入最多保留三位小数的正数',
    trigger: ['blur', 'change'],
  },
  positiveFloatBlur: {
    pattern: /^[0-9]+(\.[0-9]{1,3})?$/,
    message: '输入最多保留三位小数的正数',
    trigger: 'blur',
  },
  positiveFloatPro: (digit = 1) => {
    return {
      pattern: new RegExp(`^[0-9]+(\\.[0-9]{1,${digit}})?$`),
      message: `输入最多保留${digit}位小数的正数`,
      trigger: 'blur',
    };
  },
  numberRange: (min = 0, max = 100) => {
    return {
      type: 'number' as const,
      min,
      max,
      message: `请输入${min}-${max}的数字`,
      trigger: ['blur', 'change'],
    };
  },
  number1500: {
    pattern: /^(([1-9]?[0-4]?\d{1,2}(\.\d{1,2})?)|1500|1500*(\.(0|00)))$/,
    message: '仅支持0~1500的数字，且最多支持两位小数',
    trigger: 'blur',
  },
  number1500s: {
    pattern: /^(?:[0-9]{1,3}|[1-9][0-9]{0,2}|[1][0-4][0-9][0-9]|1500)(?:\.[0-9]{1,3})?$/,
    message: '仅支持0~1500的数字，且最多支持三位小数',
    trigger: 'blur',
  },
  hundredsDecimal: {
    pattern: /^(([1-9]?\d(\.\d{1,2})?)|100|100.0|100.00)$/,
    message: '仅支持0~100的数字，且最多支持两位小数',
    trigger: 'blur',
  },
  fromStart: {
    pattern: /^\d{1,5}$|^\d{1,5}[.]\d{1,2}$/,
    message: '仅支持小数点前最多五位数，小数点后最多两位数',
    trigger: 'blur',
  },
  oneBillion: {
    pattern: /^(([1-9]?\d{1,8}(\.\d{1,2})?)|1000000000|1000000000*(\.(0|00)))$/,
    message: '仅支持0~1000000000的数字，且最多支持两位小数',
    trigger: 'blur',
  },
};
