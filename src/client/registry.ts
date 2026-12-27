import type { ComponentType } from 'react';
import type { AngelicaApi } from './api.js';

export type Disposer = () => void;

export type PagePlacement = 'primary' | 'more' | 'system';

export interface PageProps {
  api: AngelicaApi;
  ping: import('./api.js').AngelicaPing | null;
  pingLoading: boolean;
  pingError: string | null;
  refreshPing: () => void;
  navigate?: (pageId: string) => void;
  openHealthCoach?: (prefill?: string, options?: { autoSend?: boolean }) => void;
  openSettings?: () => void;
  morePages?: PageSpec[];
  notifyDataChanged?: () => void;
}

export interface PageSpec {
  id: string;
  title: string;
  description?: string;
  icon?: ComponentType<{ size?: number }>;
  order: number;
  placement?: PagePlacement;
  component: ComponentType<PageProps>;
}

export type VisualizationKind = 'overview' | 'concept' | 'domain' | 'series' | 'report';

export interface VisualizationTarget {
  kind: VisualizationKind;
  conceptId?: string;
  domain?: string;
  group?: string;
  unit?: string;
  valueKind?: string;
}

export interface VisualizationProps {
  target: VisualizationTarget;
  api: AngelicaApi;
}

export interface VisualizationSpec {
  id: string;
  title: string;
  supports(target: VisualizationTarget): boolean;
  priority?: number;
  dataDependencies?: string[];
  component: ComponentType<VisualizationProps>;
}

export interface WidgetProps {
  api: AngelicaApi;
}

export interface WidgetSpec {
  id: string;
  title: string;
  scope: string;
  dataDependencies?: string[];
  component: ComponentType<WidgetProps>;
}

export class SpecRegistry<T extends { id: string }> {
  private readonly items = new Map<string, T>();

  register(spec: T): Disposer {
    if (this.items.has(spec.id)) {
      throw new Error(`duplicate registration: ${spec.id}`);
    }
    this.items.set(spec.id, spec);
    return () => {
      if (this.items.get(spec.id) === spec) this.items.delete(spec.id);
    };
  }

  get(id: string): T | undefined {
    return this.items.get(id);
  }

  list(): T[] {
    return [...this.items.values()];
  }
}

export interface AngelicaClientRegistry {
  pages: SpecRegistry<PageSpec>;
  visualizations: SpecRegistry<VisualizationSpec>;
  widgets: SpecRegistry<WidgetSpec>;
}

export function createAngelicaClientRegistry(): AngelicaClientRegistry {
  return {
    pages: new SpecRegistry<PageSpec>(),
    visualizations: new SpecRegistry<VisualizationSpec>(),
    widgets: new SpecRegistry<WidgetSpec>(),
  };
}

export const angelicaClientRegistry = createAngelicaClientRegistry();

export function registerPage(spec: PageSpec): Disposer {
  return angelicaClientRegistry.pages.register(spec);
}

export function registerVisualization(spec: VisualizationSpec): Disposer {
  return angelicaClientRegistry.visualizations.register(spec);
}

export function registerWidget(spec: WidgetSpec): Disposer {
  return angelicaClientRegistry.widgets.register(spec);
}

export function listPages(registry: AngelicaClientRegistry = angelicaClientRegistry): PageSpec[] {
  return registry.pages.list().sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

/**
 * Pages without an explicit placement stay out of the primary navigation and
 * surface through the "更多" directory instead, so third-party extensions never
 * crowd the five business directories.
 */
export function pagePlacement(spec: PageSpec): PagePlacement {
  return spec.placement ?? 'more';
}

export function selectVisualization(
  target: VisualizationTarget,
  registry: AngelicaClientRegistry = angelicaClientRegistry,
): VisualizationSpec | undefined {
  const candidates = registry.visualizations
    .list()
    .filter((spec) => spec.supports(target))
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || a.id.localeCompare(b.id));
  return candidates[0];
}

export function listWidgets(
  scope: string,
  registry: AngelicaClientRegistry = angelicaClientRegistry,
): WidgetSpec[] {
  return registry.widgets.list().filter((spec) => spec.scope === scope);
}
