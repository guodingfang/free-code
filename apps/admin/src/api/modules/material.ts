import { createMaterialApi } from '@free-code/utils';
import { requestClient } from '@/api/request';

/** 物料库（/materials/**）：请求走平台鉴权客户端，物料 URL 本身免鉴权可直接用于 <img src> */
export const materialApi = createMaterialApi(requestClient);

export const getMaterialListApi = materialApi.list;
export const getMaterialConfigApi = materialApi.config;
export const uploadMaterialApi = materialApi.upload;
export const updateMaterialApi = materialApi.update;
export const deleteMaterialApi = materialApi.remove;
export const getMaterialSpaceListApi = materialApi.spaces;
export const createMaterialSpaceApi = materialApi.createSpace;
export const updateMaterialSpaceApi = materialApi.updateSpace;
export const deleteMaterialSpaceApi = materialApi.deleteSpace;
export const getMaterialTagsApi = materialApi.tags;
