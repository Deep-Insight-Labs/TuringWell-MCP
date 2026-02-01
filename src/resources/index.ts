import { categoriesResource } from './categories.js';
import { statsResource } from './stats.js';
import type { ResourceDefinition } from '../types.js';

export const resources: ResourceDefinition[] = [categoriesResource, statsResource];

export { categoriesResource } from './categories.js';
export { statsResource } from './stats.js';
