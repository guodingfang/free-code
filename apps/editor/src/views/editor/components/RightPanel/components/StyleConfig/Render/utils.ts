/** 判断作用域 CSS 是否已有实际声明（模板里只有空规则 -> 未修改） */
export const hasDeclarations = (css: string): boolean => /\{[^}]*\S[^}]*\}/.test(css.replace(/\/\*[\s\S]*?\*\//g, ''));
