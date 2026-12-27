import type { Disposer, PageSpec } from './registry.js';
import { DataPage } from './data.js';
import { DietPage } from './diet.js';
import { GoalsPage } from './goals.js';
import { HealthPage } from './health.js';
import { MemoryPage } from './memory.js';
import { MorePage } from './more.js';
import { PhaPage } from './pha.js';
import { ReferenceSourcesPage } from './reference-sources.js';
import { ReportsPage } from './reports.js';
import { SettingsPage } from './settings.js';
import { TrainingPage } from './training.js';

export { HealthPage } from './health.js';
export { DataPage } from './data.js';
export { DietPage } from './diet.js';
export { GoalsPage } from './goals.js';
export { MemoryPage } from './memory.js';
export { MorePage } from './more.js';
export { PhaPage } from './pha.js';
export { ReferenceSourcesPage } from './reference-sources.js';
export { ReportsPage } from './reports.js';
export { SettingsPage } from './settings.js';
export { TrainingPage } from './training.js';

export function registerBuiltInPages(register: (spec: PageSpec) => Disposer): Disposer[] {
  return [
    register({
      id: 'pha',
      title: '总览',
      description: '睡眠与恢复、运动与体能、饮食与体重的每日总览',
      order: 5,
      placement: 'primary',
      component: PhaPage,
    }),
    register({
      id: 'health',
      title: '健康',
      description: '日常活动、睡眠、自测与医疗入口',
      order: 10,
      placement: 'primary',
      component: HealthPage,
    }),
    register({
      id: 'diet',
      title: '饮食',
      description: '记录每一餐、查看营养与趋势',
      order: 20,
      placement: 'primary',
      component: DietPage,
    }),
    register({
      id: 'training',
      title: '运动',
      description: '训练计划、每日记录与 Apple Watch 参考',
      order: 30,
      placement: 'primary',
      component: TrainingPage,
    }),
    register({
      id: 'more',
      title: '更多',
      description: '扩展页面与后续模块',
      order: 50,
      placement: 'primary',
      component: MorePage,
    }),
    register({
      id: 'goals',
      title: '目标',
      description: '设定可量化目标，用真实观测跟踪达成进度',
      order: 55,
      placement: 'more',
      component: GoalsPage,
    }),
    register({
      id: 'reference-sources',
      title: '来源库',
      description: '登记可检索的权威来源，查看最近引用',
      order: 56,
      placement: 'more',
      component: ReferenceSourcesPage,
    }),
    register({
      id: 'memory',
      title: '健康记忆',
      description: '近期状态、习惯、偏好与阻碍因素',
      order: 57,
      placement: 'more',
      component: MemoryPage,
    }),
    register({
      id: 'reports',
      title: '复盘',
      description: '按完整自然周回顾核心指标、目标周期与健康记忆',
      order: 40,
      placement: 'primary',
      component: ReportsPage,
    }),
    register({
      id: 'data',
      title: '全部数据',
      description: '全局统计、全部概念、原始观测与数据来源',
      order: 60,
      placement: 'more',
      component: DataPage,
    }),
    register({
      id: 'settings',
      title: '设置',
      description: '档案、同步、诊断与关于',
      order: 70,
      placement: 'system',
      component: SettingsPage,
    }),
  ];
}
