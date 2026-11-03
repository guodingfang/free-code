import { createRouter, createWebHistory, type Router } from 'vue-router';
import routes from './modules';

export function createMicroRouter(base = '/'): Router {
  return createRouter({
    history: createWebHistory(base),
    routes,
  });
}
