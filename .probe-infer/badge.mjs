// packages/contract/src/sample.ts
function isPlainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function scalarTypeOf(value) {
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  if (typeof value === "boolean") return "boolean";
  return "string";
}
var hasExample = (value) => value !== null && value !== void 0 && value !== "";
function sampleRowFields(row) {
  if (!isPlainObject(row)) return [];
  return Object.keys(row).filter((key) => {
    const value = row[key];
    return value === null || typeof value !== "object";
  }).map((name) => {
    const value = row[name];
    const field = { name, type: scalarTypeOf(value), origin: "sample" };
    if (hasExample(value)) field.example = value;
    return field;
  });
}
function sampleObjectFields(object, depth) {
  return Object.keys(object).map((name) => {
    const value = object[name];
    if (Array.isArray(value)) {
      if (value[0] && isPlainObject(value[0])) {
        return {
          name,
          type: "array",
          items: { name: "", type: "object", origin: "sample", properties: sampleRowFields(value[0]) },
          origin: "sample"
        };
      }
      if (depth > 0 && value.length && (value[0] === null || typeof value[0] !== "object")) {
        const field2 = { name, type: "array", origin: "sample" };
        const first = value.find((item) => item !== null && item !== void 0);
        if (first !== void 0) field2.items = { name: "", type: scalarTypeOf(first), origin: "sample" };
        if (value.length && hasExample(value[0])) field2.example = value[0];
        return field2;
      }
      return { name, type: "array", origin: "sample" };
    }
    if (value && typeof value === "object") {
      if (depth <= 0) return { name, type: "object", origin: "sample" };
      return { name, type: "object", origin: "sample", properties: sampleObjectFields(value, depth - 1) };
    }
    const field = { name, type: scalarTypeOf(value), origin: "sample" };
    if (hasExample(value)) field.example = value;
    return field;
  });
}
function inferSampleResponse(payload) {
  if (Array.isArray(payload)) {
    return { fields: sampleRowFields(payload[0]), isArray: true };
  }
  if (isPlainObject(payload)) {
    const fields = sampleObjectFields(payload, 3);
    const objectArrayKeys = fields.filter(
      (field) => field.type === "array" && field.items?.type === "object" && field.items.properties?.length
    );
    let containerName;
    if (objectArrayKeys.length === 1) containerName = objectArrayKeys[0].name;
    else if (objectArrayKeys.length > 1) {
      const named = objectArrayKeys.find((field) => /^(list|rows|items|records)$/i.test(field.name));
      containerName = named?.name ?? objectArrayKeys[0].name;
    }
    return { fields, isArray: false, containerName };
  }
  return { fields: [], isArray: false };
}
function findRowContainer(fields, listField) {
  if (!fields?.length) return null;
  if (listField) {
    const byName = fields.find(
      (field) => field.name === listField && field.type === "array" && field.items?.type === "object"
    );
    if (byName) return byName;
  }
  return fields.find((field) => field.type === "array" && field.items?.type === "object") ?? null;
}
function inferBodySample(body) {
  if (isPlainObject(body)) {
    return { name: "", type: "object", origin: "sample", properties: sampleObjectFields(body, 3) };
  }
  if (Array.isArray(body) && body[0] && isPlainObject(body[0])) {
    return {
      name: "",
      type: "array",
      origin: "sample",
      items: { name: "", type: "object", origin: "sample", properties: sampleObjectFields(body[0], 3) }
    };
  }
  return void 0;
}

// packages/contract/src/consume.ts
function propsOf(element, type) {
  if (!element || typeof element !== "object") return null;
  if (element.type !== type) return null;
  const props = element?.config?.props;
  return props && typeof props === "object" ? props : null;
}
function tablePoints(props) {
  const out = [];
  const columns = Array.isArray(props.columns) ? props.columns : [];
  columns.forEach((column, index) => {
    if (!column || typeof column !== "object") return;
    const field = typeof column.field === "string" ? column.field : "";
    if (!field) return;
    const title = typeof column.title === "string" && column.title ? column.title : "";
    out.push({
      field,
      slotKey: `columns:${index}:field`,
      slotLabel: `\u5217\xB7${title || `\u7B2C ${index + 1} \u5217`}`,
      propPath: ["columns", index, "field"],
      desc: title || void 0
    });
  });
  const rowKey = props.rowKey;
  if (typeof rowKey === "string" && rowKey) {
    out.push({
      field: rowKey,
      slotKey: "rowKey",
      slotLabel: "\u884C\u6807\u8BC6(rowKey)",
      propPath: ["rowKey"],
      desc: "\u884C\u6807\u8BC6"
    });
  }
  return out;
}
function chartPoints(props) {
  const out = [];
  const xField = props.xField;
  if (typeof xField === "string" && xField) {
    out.push({
      field: xField,
      slotKey: "xField",
      slotLabel: "X\u8F74(xField)",
      propPath: ["xField"],
      desc: "X \u8F74\u5B57\u6BB5"
    });
  }
  const grids = Array.isArray(props.grids) ? props.grids : [];
  grids.forEach((grid, gridIndex) => {
    if (!grid || typeof grid !== "object") return;
    const series = Array.isArray(grid.series) ? grid.series : [];
    const gridTitle = typeof grid.title === "string" && grid.title ? grid.title : "";
    series.forEach((seriesItem, seriesIndex) => {
      if (!seriesItem || typeof seriesItem !== "object") return;
      const field = typeof seriesItem.field === "string" ? seriesItem.field : "";
      if (!field) return;
      const name = typeof seriesItem.name === "string" && seriesItem.name ? seriesItem.name : "";
      out.push({
        field,
        slotKey: `grids:${gridIndex}:series:${seriesIndex}:field`,
        slotLabel: `${gridTitle || `\u7EC4 ${gridIndex + 1}`}\xB7${name || field}`,
        propPath: ["grids", gridIndex, "series", seriesIndex, "field"],
        desc: name || void 0
      });
    });
  });
  return out;
}
function scanConsumedPoints(element) {
  if (!element || typeof element !== "object") return [];
  if (element.type === "TablePro") {
    const props = propsOf(element, "TablePro");
    if (props) return tablePoints(props);
  } else if (element.type === "ChartPro") {
    const props = propsOf(element, "ChartPro");
    if (props) return chartPoints(props);
  }
  return [];
}
function scanConsumedOfApi(elementsMap2, apiId) {
  if (!elementsMap2 || typeof elementsMap2 !== "object") return [];
  const byField = /* @__PURE__ */ new Map();
  Object.values(elementsMap2).forEach((element) => {
    if (!element || typeof element !== "object") return;
    const apiRef = element?.config?.api;
    if (!apiRef || apiRef.apiId == null || apiId == null) return;
    if (String(apiRef.apiId) !== String(apiId)) return;
    scanConsumedPoints(element).forEach((point) => {
      const prev = byField.get(point.field);
      if (!prev) byField.set(point.field, point);
      else if (!prev.desc && point.desc) byField.set(point.field, { ...prev, desc: point.desc });
    });
  });
  return Array.from(byField.values());
}

// packages/contract/src/merge.ts
function ctxOf(consumed2) {
  const points = (consumed2 ?? []).filter((point) => !!point.field);
  return {
    consumed: new Set(points.map((point) => point.field)),
    labels: new Map(points.filter((point) => point.desc).map((point) => [point.field, point.desc]))
  };
}
function withOrigin(freshField, ctx) {
  if (!ctx.consumed.has(freshField.name)) return freshField;
  const desc = ctx.labels.get(freshField.name);
  return desc ? { ...freshField, origin: "consumed", description: desc } : { ...freshField, origin: "consumed" };
}
function mergeFieldList(existing, fresh, ctx) {
  const byName = new Map((existing ?? []).map((field) => [field.name, field]));
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  (fresh ?? []).forEach((freshField) => {
    seen.add(freshField.name);
    const existingField = byName.get(freshField.name);
    if (!existingField) {
      out.push(withOrigin(freshField, ctx));
      return;
    }
    if (existingField.origin === "manual") {
      out.push(existingField);
      return;
    }
    const origin = ctx.consumed.has(freshField.name) ? "consumed" : "sample";
    const desc = ctx.labels.get(freshField.name);
    const base = {
      ...existingField,
      origin,
      description: desc ?? existingField.description ?? freshField.description
    };
    if (freshField.type === "object" && existingField.type === "object") {
      out.push({
        ...base,
        properties: mergeFieldList(existingField.properties, freshField.properties, ctx)
      });
      return;
    }
    if (freshField.type === "array" && existingField.type === "array" && freshField.items?.type === "object" && existingField.items) {
      out.push({
        ...base,
        items: {
          ...existingField.items,
          name: existingField.items.name ?? freshField.items.name,
          type: "object",
          properties: mergeFieldList(existingField.items.properties, freshField.items.properties, ctx)
        }
      });
      return;
    }
    out.push({
      ...base,
      type: freshField.type,
      items: freshField.items,
      properties: freshField.properties,
      required: existingField.required ?? freshField.required,
      format: existingField.format ?? freshField.format,
      enum: existingField.enum ?? freshField.enum,
      example: freshField.example ?? existingField.example
    });
  });
  (existing ?? []).forEach((existingField) => {
    if (seen.has(existingField.name)) return;
    if (existingField.origin === "manual") {
      out.push(existingField);
      return;
    }
    if (ctx.consumed.has(existingField.name)) {
      const desc = ctx.labels.get(existingField.name);
      out.push({ ...existingField, origin: "consumed", description: desc ?? existingField.description });
      return;
    }
    out.push(existingField.origin === "consumed" ? { ...existingField, origin: "stale" } : existingField);
  });
  return out;
}
function ensureConsumedFields(fields, ctx, isArray) {
  if (!ctx.consumed.size) return fields;
  const base = fields.slice();
  const container = findRowContainer(base);
  const scope = isArray ? base : container ? container.items?.properties ?? [] : base;
  const names = new Set(scope.map((field) => field.name));
  const missing = [...ctx.consumed].filter((fieldName) => !names.has(fieldName));
  if (!missing.length) return base;
  const add = missing.map((fieldName) => ({
    name: fieldName,
    type: "string",
    origin: "consumed",
    description: ctx.labels.get(fieldName)
  }));
  if (container) {
    return base.map(
      (field) => field === container ? {
        ...field,
        items: { ...field.items, properties: [...container.items?.properties ?? [], ...add] }
      } : field
    );
  }
  return [...base, ...add];
}
function inferRequestParams(definition2) {
  const params = definition2?.params;
  if (!params || typeof params !== "object" || Array.isArray(params)) return [];
  const out = [];
  Object.keys(params).forEach((name) => {
    const value = params[name];
    const scalar = value === null || typeof value !== "object";
    const param = { name, in: "query", type: scalar ? scalarTypeOf(value) : "string", required: false };
    if (scalar && value !== "" && value !== null && value !== void 0) param.example = value;
    out.push(param);
  });
  return out;
}
function mergeParams(existing, fresh) {
  const byName = new Map((existing ?? []).map((param) => [param.name, param]));
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  fresh.forEach((param) => {
    seen.add(param.name);
    const existingParam = byName.get(param.name);
    if (!existingParam) {
      out.push(param);
      return;
    }
    out.push({
      ...existingParam,
      type: param.type,
      example: param.example ?? existingParam.example,
      required: existingParam.required ?? param.required
    });
  });
  existing?.forEach((existingParam) => {
    if (!seen.has(existingParam.name)) out.push(existingParam);
  });
  return out;
}
function mergeRequestBody(prev, sample2) {
  if (prev) {
    if (!sample2) return prev;
    if (prev.type === "object" && sample2.type === "object") {
      return {
        ...prev,
        properties: mergeFieldList(prev.properties, sample2.properties, ctxOf(void 0))
      };
    }
    return prev;
  }
  return sample2 ?? void 0;
}
function normOf(contract) {
  if (!contract) return "{}";
  const { updatedAt: _updatedAt, ...rest } = contract;
  return JSON.stringify(rest);
}
function mergeContract(input) {
  const { prev, definition: definition2, payload, consumed: consumed2 } = input;
  const ctx = ctxOf(consumed2);
  const fresh = inferSampleResponse(payload);
  const prevHas = !!prev?.responseData?.length;
  const effectiveIsArray = prevHas ? !!prev?.responseIsArray : fresh.isArray;
  let merged = mergeFieldList(prev?.responseData, fresh.fields, ctx);
  if (ctx.consumed.size) merged = ensureConsumedFields(merged, ctx, effectiveIsArray);
  const body = mergeRequestBody(prev?.requestBody, inferBodySample(definition2?.body));
  const empty = merged.length === 0 && !ctx.consumed.size && !body && !inferRequestParams(definition2).length;
  if (!prev && empty) return { contract: void 0, changed: false };
  const container = findRowContainer(merged, prev?.pagination?.listField);
  const totalName = container ? merged.find(
    (field) => field !== container && field.type !== "array" && /^(total|totalCount|totalCounts|pageTotal|count)$/i.test(field.name)
  )?.name : void 0;
  const pagination = container || prev?.pagination?.listField && !effectiveIsArray ? {
    listField: container?.name ?? prev?.pagination?.listField,
    totalField: totalName ?? prev?.pagination?.totalField
  } : void 0;
  const params = mergeParams(prev?.requestParams, inferRequestParams(definition2));
  const next = {
    ...params.length ? { requestParams: params } : {},
    ...body ? { requestBody: body } : {},
    responseData: merged,
    responseIsArray: effectiveIsArray,
    ...pagination && pagination.listField ? { pagination } : {},
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  if (!prev) return { contract: next, changed: true };
  if (normOf(prev) === normOf(next)) return { contract: prev, changed: false };
  return { contract: next, changed: true };
}

// .probe-infer/badge.ts
var elementsMap = {
  TablePro_1: {
    id: "TablePro_1",
    type: "TablePro",
    config: {
      props: { rowKey: "id", columns: [{ field: "id", title: "ID" }, { field: "name", title: "\u59D3\u540D" }] },
      api: { apiId: "12", sourceField: "" }
    }
  }
};
var definition = {
  id: 12,
  name: "\u7528\u6237\u5217\u8868",
  sourceType: "api",
  url: "/users",
  method: "GET",
  result: { code: "code", codeValue: 0, data: "data", msg: "msg" }
};
var sample = mergeContract({ prev: void 0, definition, payload: { rows: [{ id: 1, name: "\u5F20\u4E09" }], total: 1 }, consumed: [] });
var show = (label, contract) => {
  console.log(label);
  contract?.responseData.forEach((f, i) => {
    const kids = f.items?.properties?.map((c) => `${c.name}:${c.origin}`);
    console.log(`   [${i}] ${f.name} (${f.type}) origin=${f.origin}${kids ? ` \u5B50=${kids.join(",")}` : ""}`);
  });
};
show("\u2460 \u6837\u4F8B\u63A8\u65AD\u540E:", sample.contract);
var consumed = scanConsumedOfApi(elementsMap, definition.id);
console.log(`
\u2461 \u626B\u63CF\u5230\u6D88\u8D39\u5B57\u6BB5: ${consumed.map((p) => p.field).join(", ")}`);
var inferred = mergeContract({ prev: sample.contract, definition, payload: void 0, consumed });
show("   \u53CD\u63A8\u540E:", inferred.contract);
console.log("   changed =", inferred.changed, "\uFF08false = \u5F39\u6846\u91CC\u4EC0\u4E48\u90FD\u4E0D\u4F1A\u53D1\u751F\uFF09");
var childListOf = (field) => {
  if (field.type === "object") return field.properties ?? null;
  if (field.type === "array" && field.items?.type === "object") return field.items.properties ?? null;
  return null;
};
function consumedOpenKeys(list, prefix, out) {
  let hasConsumed = false;
  list.forEach((field, index) => {
    const key = `${prefix}/${index}`;
    const children = childListOf(field);
    if (children) {
      const childHasConsumed = consumedOpenKeys(children, key, out);
      if (childHasConsumed) out.add(key);
      if (childHasConsumed || field.origin === "consumed") hasConsumed = true;
    } else if (field.origin === "consumed") hasConsumed = true;
  });
  return hasConsumed;
}
var openKeys = /* @__PURE__ */ new Set();
consumedOpenKeys(inferred.contract?.responseData ?? [], "", openKeys);
console.log("  \u9ED8\u8BA4\u5C55\u5F00\u7684\u5BB9\u5668 key =", [...openKeys].join(", ") || "(\u65E0)");
console.log('  \u6E32\u67D3\u5668\u7ED9 rows \u8FD9\u4E00\u884C\u7B97\u51FA\u7684 key = "/0" \u2192 \u5C55\u5F00\u547D\u4E2D =', openKeys.has("/0"));
