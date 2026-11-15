/** 首页：当前项目与已有功能入口，不生成演示统计或执行任何任务。 */
import {
  ArrowRight,
  ArrowUpRight,
  Command,
  FolderOpen,
  Settings2,
  Users,
  Workflow,
} from 'lucide-react'
import { useWorkspaceStore } from '@/shell/workspace-store'
import { useSidebarStore } from '@/shell/sidebar/sidebar-store'
import { openCommandPalette } from '@/shell/ui/CommandPalette'
import { Icon } from '@/shell/ui/Icon'
import { openSettings } from '@/shell/settings'
import './home.css'

export function HomePage() {
  const project = useWorkspaceStore((s) => s.currentProject)
  const setSection = useSidebarStore((s) => s.setSection)

  return (
    <div className="home-page">
      <div className="home-content">
        <header className="home-heading">
          <span className="home-eyebrow">你的工作空间</span>
          <h1>欢迎回到 Blueprint Studio</h1>
          <p>继续构建工作流，或查看人员与任务，一切从这里开始。</p>
        </header>
        <section className="home-project" aria-labelledby="home-project-title">
          <div className="home-project-content">
            <span className="home-project-label">
              <span aria-hidden />
              {project ? '当前项目' : '准备开始'}
            </span>
            <h2 id="home-project-title">{project?.name ?? '打开你的第一个项目'}</h2>
            <p>
              {project
                ? '通过蓝图连接能力，让想法成为可执行的工作流。'
                : '创建或导入项目，开始搭建蓝图与自动化流程。'}
            </p>
            {project && (
              <span className="home-project-path">
                <Icon icon={FolderOpen} size={14} />
                {project.path}
              </span>
            )}
            <div className="home-project-actions">
              {project ? (
                <button
                  className="home-primary"
                  type="button"
                  onClick={() => setSection('blueprint')}
                >
                  <Icon icon={Workflow} size={16} />
                  打开蓝图工作区
                  <Icon icon={ArrowRight} size={15} />
                </button>
              ) : (
                <a className="home-primary" href="/">
                  选择项目
                  <Icon icon={ArrowRight} size={15} />
                </a>
              )}
              {project && (
                <a className="home-secondary" href="/">
                  切换项目
                  <Icon icon={ArrowUpRight} size={14} />
                </a>
              )}
            </div>
          </div>
          <div className="home-flow" aria-hidden="true">
            <span className="home-flow-node">
              <Icon icon={Workflow} size={24} />
              <span>蓝图编排</span>
            </span>
            <span className="home-flow-line" />
            <span className="home-flow-node home-flow-node--accent">
              <Icon icon={Users} size={24} />
              <span>人员协作</span>
            </span>
          </div>
        </section>
        <section aria-labelledby="home-shortcuts-title">
          <div className="home-section-heading">
            <h2 id="home-shortcuts-title">常用入口</h2>
            <span>专注于手头的工作</span>
          </div>
          <div className="home-shortcuts">
            <button type="button" className="home-shortcut" onClick={() => setSection('personnel')}>
              <span className="home-shortcut-icon">
                <Icon icon={Users} size={21} />
              </span>
              <span className="home-shortcut-copy">
                <strong>人员与任务</strong>
                <span>查看任务进度，配置角色、模型与团队。</span>
              </span>
              <Icon icon={ArrowUpRight} size={16} className="home-shortcut-arrow" />
            </button>
            <button type="button" className="home-shortcut" onClick={openCommandPalette}>
              <span className="home-shortcut-icon">
                <Icon icon={Command} size={21} />
              </span>
              <span className="home-shortcut-copy">
                <strong>命令面板</strong>
                <span>快速查找节点与命令，直达所需操作。</span>
              </span>
              <Icon icon={ArrowUpRight} size={16} className="home-shortcut-arrow" />
            </button>
            <button type="button" className="home-shortcut" onClick={() => openSettings()}>
              <span className="home-shortcut-icon">
                <Icon icon={Settings2} size={21} />
              </span>
              <span className="home-shortcut-copy">
                <strong>工作区设置</strong>
                <span>管理快捷键、插件和编辑器偏好。</span>
              </span>
              <Icon icon={ArrowUpRight} size={16} className="home-shortcut-arrow" />
            </button>
          </div>
        </section>
        <p className="home-footnote">
          <Icon icon={Command} size={13} />
          随时按 ⌘ / Ctrl + K 打开命令面板
        </p>
      </div>
    </div>
  )
}
