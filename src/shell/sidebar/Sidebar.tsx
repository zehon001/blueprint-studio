/**
 * 左侧后台式导航（首页 / 蓝图 / 人员）
 *
 * 顶栏「Blueprint Studio」区域点击切换显隐；本组件只负责菜单，
 * 页面内容（首页概览 / 蓝图工作区 / 人员）由 DockShell 根据 section 渲染。
 */
import type { LucideIcon } from 'lucide-react'
import { ArrowUpRight, FolderOpen, Home, Settings2, Users, Workflow } from 'lucide-react'
import { Icon } from '@/shell/ui/Icon'
import { useSidebarStore, type SidebarSection } from './sidebar-store'
import './sidebar.css'
import { openSettings } from '@/shell/settings'

interface NavItem {
  id: SidebarSection
  label: string
  icon: LucideIcon
}

/** 侧栏导航项 */
const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: '首页', icon: Home },
  { id: 'blueprint', label: '蓝图', icon: Workflow },
  { id: 'personnel', label: '人员', icon: Users },
]

export function Sidebar() {
  const open = useSidebarStore((s) => s.open)
  const section = useSidebarStore((s) => s.section)
  const setSection = useSidebarStore((s) => s.setSection)
  if (!open) return null
  return (
    <aside className="app-sidebar" id="app-navigation">
      <div className="app-sidebar-caption">工作空间</div>
      <nav className="app-sidebar-menu" aria-label="侧栏菜单">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`app-sidebar-item${section === item.id ? ' active' : ''}`}
            aria-current={section === item.id ? 'page' : undefined}
            title={item.label}
            onClick={() => setSection(item.id)}
          >
            <Icon icon={item.icon} size={17} />
            <span>{item.label}</span>
            {section === item.id && <span className="app-sidebar-active-dot" aria-hidden />}
          </button>
        ))}
      </nav>
      <div className="app-sidebar-footer">
        <a className="app-sidebar-item" href="/" title="切换项目">
          <Icon icon={FolderOpen} size={16} />
          <span>项目管理</span>
          <Icon icon={ArrowUpRight} size={13} className="app-sidebar-external" />
        </a>
        <button
          type="button"
          className="app-sidebar-item"
          onClick={() => openSettings()}
          title="设置"
        >
          <Icon icon={Settings2} size={16} />
          <span>设置</span>
        </button>
        <div className="app-sidebar-version">
          Blueprint Studio <span>v0.2.0</span>
        </div>
      </div>
    </aside>
  )
}
