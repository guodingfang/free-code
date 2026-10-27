/** 单段访问表达式：标识符用点号，其余（中文/空格/数字开头等）用括号下标，避免 vars.2 被当成小数 */
const pathSegmentExpression = (segment: string) =>
  /^[A-Za-z_$][\w$]*$/.test(segment) ? `.${segment}` : `[${JSON.stringify(segment)}]`;

/** 变量引用表达式：['searchParams','size'] → {{ vars.searchParams.size }} */
export const variableExpression = (path: string[]) => `{{ vars${path.map(pathSegmentExpression).join('')} }}`;
