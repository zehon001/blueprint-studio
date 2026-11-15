/**
 * 顶栏（T0.3 · PLAN §6.2）
 *
 * 左：Logo（Boxes + 字标，点击切换左侧菜单显隐）+ 项目 chip（点击返回项目管理器切换项目）；
 * 编辑 / 设置已迁入蓝图页头；运行 / 保存在编辑器图签栏。
 * 右侧提供命令面板入口，窄窗口仅显示搜索图标。
 * F5/F6 快捷键注册在入口 main.tsx（attachKeyboard 已 preventDefault，不触发浏览器刷新）。
 */
import { Boxes, ChevronsUpDown, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react'
import { useWorkspaceStore } from '@/shell/workspace-store'
import { Icon } from '@/shell/ui/Icon'
import { useSidebarStore } from '@/shell/sidebar/sidebar-store'
import { openCommandPalette } from '@/shell/ui/CommandPalette'

export default function Toolbar() {
  const projectName = useWorkspaceStore((s) => s.currentProject?.name ?? null)
  const sidebarOpen = useSidebarStore((s) => s.open)

  return (
    <div className="toolbar">
      <div className="toolbar-left">
        <button
          type="button"
          className="toolbar-logo toolbar-logo-btn"
          title="点击展开 / 收起左侧菜单（首页 · 蓝图 · 人员）"
          aria-expanded={sidebarOpen}
          aria-controls="app-navigation"
          onClick={() => useSidebarStore.getState().toggle()}
        >
          <span className="toolbar-brand-mark">
            <Icon icon={Boxes} size={19} />
          </span>
          <span>Blueprint Studio</span>
          <Icon
            icon={sidebarOpen ? PanelLeftClose : PanelLeftOpen}
            size={14}
            className="toolbar-sidebar-toggle"
          />
        </button>
        <span className="toolbar-divider" aria-hidden />
        <button
          type="button"
          className="toolbar-project"
          title={projectName ? `当前项目：${projectName}（点击切换项目）` : '未打开项目'}
          onClick={() => {
            window.location.href = '/'
          }}
        >
          <span className="toolbar-project-dot" aria-hidden />
          <span className="toolbar-project-name">{projectName ?? '未打开项目'}</span>
          <Icon icon={ChevronsUpDown} size={13} />
        </button>
      </div>

      <div className="toolbar-spacer" />
      <button
        type="button"
        className="toolbar-search"
        onClick={openCommandPalette}
        title="搜索节点与命令（⌘ / Ctrl + K）"
      >
        <Icon icon={Search} size={14} />
        <span>搜索节点与命令</span>
        <kbd>⌘ / Ctrl K</kbd>
      </button>
    </div>
  )
}
