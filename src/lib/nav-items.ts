import { Calendar, LayoutDashboard, ListTodo, MessageSquare, Settings } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/**
 * 全局导航配置：侧边栏与移动端底部导航共用同一份数据源，
 * 保证两端入口一致、新增页面只改一处。
 */
export interface NavItem {
  /** 路由路径 */
  href: string;
  /** 展示名称 */
  label: string;
  /** lucide 图标组件 */
  icon: LucideIcon;
}

export const navItems: NavItem[] = [
  { href: '/', label: '概览', icon: LayoutDashboard },
  { href: '/todos', label: '待办', icon: ListTodo },
  { href: '/calendar', label: '日程', icon: Calendar },
  { href: '/chat', label: 'AI 对话', icon: MessageSquare },
  { href: '/settings', label: '设置', icon: Settings },
];
