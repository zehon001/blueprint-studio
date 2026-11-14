/**
 * 工具 · 蓝图：配置当前人员可用的蓝图，并维护蓝图共享介绍。
 *
 * 蓝图介绍属于蓝图本身，所有人员读取同一份；启用 / 停用只属于当前人员。
 * 任务执行时，Agent 根据启用的蓝图介绍自行判断是否使用。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Workflow,
} from 'lucide-react'
import { toast } from 'sonner'
import type { BlueprintTool } from '@/shared/blueprints'
import type { PersonBlueprintTool } from '@/shared/personnel'
import { Dialog } from '@/shell/ui/Dialog'
import { Icon } from '@/shell/ui/Icon'
import { useWorkspaceStore } from '@/shell/workspace-store'
import { personnelApi } from '@/panels/personnel/api'
import { relativeTime } from '@/panels/personnel/format'
import {
  PpSpinner,
  PpSwitch,
} from '@/panels/personnel/primitives'
import { blueprintsApi } from './api'
import './blueprints.css'

function parseTags(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of text.split(/[,，\s]+/)) {
    const tag = raw.trim()
    const key = tag.toLowerCase()
    if (!tag || seen.has(key)) continue
    seen.add(key)
    out.push(tag)
    if (out.length >= 12) break
  }
  return out
}

interface BlueprintToolsTabProps {
  personId: string
  personName: string
  tools: PersonBlueprintTool[]
  busy: boolean
  active: boolean
  onRefresh: () => Promise<void>
}

interface ConfiguredBlueprint {
  entry: PersonBlueprintTool
  tool: BlueprintTool | null
}

interface BlueprintMetaPatch {
  title: string
  description: string
  tags: string[]
  updatedAt?: number
}

export function BlueprintToolsTab(props: BlueprintToolsTabProps) {
  const [allTools, setAllTools] = useState<BlueprintTool[]>([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const loadedRef = useRef(false)
  const loadSeq = useRef(0)
  const projectPath = useWorkspaceStore((s) => s.currentProject?.path ?? '')

  const load = useCallback(async (force = false): Promise<void> => {
    if (!projectPath) {
      setAllTools([])
      setLoading(false)
      setLoadError('')
      return
    }
    if (loadedRef.current && !force) return
    const seq = ++loadSeq.current
    setLoading(true)
    try {
      const payload = await blueprintsApi.list(projectPath)
      if (seq !== loadSeq.current) return
      setAllTools(payload.tools)
      setLoadError('')
      loadedRef.current = true
    } catch (err) {
      if (seq !== loadSeq.current) return
      const message = err instanceof Error ? err.message : '加载蓝图失败'
      setLoadError(message)
      if (loadedRef.current) toast.error(message)
    } finally {
      if (seq === loadSeq.current) setLoading(false)
    }
  }, [projectPath])

  useEffect(() => {
    loadedRef.current = false
    loadSeq.current += 1
    setAllTools([])
    setLoadError('')
  }, [projectPath])

  useEffect(() => {
    if (props.active) void load()
  }, [props.active, load])

  const toolById = useMemo(
    () => new Map(allTools.map((tool) => [tool.id, tool])),
    [allTools],
  )
  const configured = useMemo<ConfiguredBlueprint[]>(
    () => props.tools.map((entry) => ({ entry, tool: toolById.get(entry.id) ?? null })),
    [props.tools, toolById],
  )
  const configuredIds = useMemo(
    () => new Set(props.tools.map((tool) => tool.id)),
    [props.tools],
  )
  const missingCount = configured.filter((item) => !item.tool).length
  const editing = configured.find((item) => item.entry.id === editingId) ?? null
  const disabled = props.busy || saving
  const addDisabled = disabled || !projectPath

  const persistTools = async (
    next: PersonBlueprintTool[],
    message: string,
  ): Promise<void> => {
    setSaving(true)
    try {
      await personnelApi.update(props.personId, { blueprintTools: next })
      toast.success(message)
      await props.onRefresh()
    } finally {
      setSaving(false)
    }
  }

  const addBlueprints = async (ids: string[]): Promise<void> => {
    const additions = ids
      .filter((id) => !configuredIds.has(id))
      .map((id) => ({ id, enabled: true }))
    if (additions.length === 0) {
      setPickerOpen(false)
      return
    }
    await persistTools([...props.tools, ...additions], `已添加 ${additions.length} 个蓝图`)
    setPickerOpen(false)
  }

  const toggleTool = async (id: string, enabled: boolean): Promise<void> => {
    const next = props.tools.map((tool) => (tool.id === id ? { ...tool, enabled } : tool))
    try {
      await persistTools(next, enabled ? '已启用该蓝图' : '已停用该蓝图')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '更新蓝图状态失败')
    }
  }

  const removeTool = async (id: string): Promise<void> => {
    try {
      await persistTools(
        props.tools.filter((tool) => tool.id !== id),
        '已从当前人员移除该蓝图',
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '移除蓝图失败')
    }
  }

  const applyMeta = (id: string, patch: BlueprintMetaPatch): void => {
    setAllTools((list) =>
      list.map((tool) =>
        tool.id === id
          ? {
              ...tool,
              title: patch.title,
              description: patch.description,
              tags: patch.tags,
              updatedAt: patch.updatedAt,
            }
          : tool,
      ),
    )
  }

  const openPicker = (): void => {
    if (!projectPath) {
      toast.info('请先在顶部打开项目')
      return
    }
    setPickerOpen(true)
    if (!loadedRef.current) void load()
  }

  return (
    <div className="pp-team-tab bpt-tab">
      <section className="pp-team-panel">
        <header className="pp-team-panel-head">
          <div className="pp-team-panel-copy">
            <h2>蓝图</h2>
            <p>
              配置「{props.personName}」在当前项目
              {projectPath ? `「${projectPath}」` : ''}中可用的蓝图工具。任务执行时，Agent
              会读取启用的蓝图介绍并自行判断是否使用；介绍由蓝图统一维护，启用状态仅属于当前人员。
            </p>
          </div>
          <button
            type="button"
            className="pp-btn primary sm pp-team-panel-add"
            disabled={addDisabled}
            onClick={openPicker}
          >
            <Icon icon={Plus} size={13} />
            添加蓝图
          </button>
        </header>

        <div className="pp-team-panel-body">
          {loadError && allTools.length === 0 ? (
            <div className="pp-inline-note warning">
              扫描蓝图失败：{loadError}
              <button
                type="button"
                className="pp-link-btn"
                disabled={loading}
                onClick={() => void load(true)}
              >
                {loading ? <PpSpinner /> : null}
                重试
              </button>
            </div>
          ) : null}

          {!projectPath ? (
            <div className="pp-team-empty">
              <span className="pp-team-empty-icon">
                <Icon icon={Workflow} size={25} />
              </span>
              <h2>尚未打开项目</h2>
              <p>先在顶部项目选择器中打开项目，再从该项目的蓝图扫描结果里配置工具。</p>
            </div>
          ) : loading && allTools.length === 0 && props.tools.length === 0 ? (
            <div className="pp-team-empty">
              <span className="pp-team-empty-icon">
                <PpSpinner />
              </span>
              <h2>正在扫描蓝图</h2>
              <p>读取当前项目中的 .bp.json 与已保存的共享介绍。</p>
            </div>
          ) : configured.length === 0 ? (
            <div className="pp-team-empty">
              <span className="pp-team-empty-icon">
                <Icon icon={Workflow} size={25} />
              </span>
              <h2>还没有配置蓝图</h2>
              <p>
                从当前项目的扫描结果中选择蓝图。添加后默认启用，并可在卡片上随时编辑介绍或停用。
              </p>
            </div>
          ) : (
            <div className="pp-team-grid">
              {configured.map(({ entry, tool }) => {
                const hasDescription = Boolean(tool?.description.trim())
                const broken = !tool || Boolean(tool.broken)
                return (
                  <article
                    key={entry.id}
                    className={`pp-team-card bpt-config-card${entry.enabled ? '' : ' off'}`}
                  >
                    <div className="pp-team-person pp-team-person-static">
                      <span className={`bpt-config-icon${broken ? ' broken' : ''}`}>
                        <Icon icon={broken ? AlertTriangle : Workflow} size={21} />
                      </span>
                      <div className="pp-team-person-main">
                        <div className="pp-team-person-name">
                          <span>{tool?.title ?? '蓝图文件不存在'}</span>
                          {tool?.isMain ? <i className="pp-team-current">主蓝图</i> : null}
                          {!entry.enabled ? <i className="pp-team-current dim">已停用</i> : null}
                        </div>
                        <span className="pp-team-person-sub">
                          {tool ? tool.assetPath : entry.id}
                        </span>
                      </div>
                      <div className="bpt-config-switch">
                        <PpSwitch
                          on={entry.enabled}
                          disabled={disabled}
                          ariaLabel={entry.enabled ? '停用该蓝图' : '启用该蓝图'}
                          onChange={(value) => void toggleTool(entry.id, value)}
                        />
                        <span>{entry.enabled ? '已启用' : '已停用'}</span>
                      </div>
                    </div>

                    <div className="pp-team-role">
                      <div className="pp-team-role-head">
                        <span>
                          <Icon icon={Workflow} size={13} />
                          蓝图介绍
                        </span>
                        {tool?.tags.length ? (
                          <div className="pp-team-tags">
                            {tool.tags.slice(0, 4).map((tag) => (
                              <i key={tag}>{tag}</i>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <p className={`pp-team-role-intro${hasDescription ? '' : ' empty'}`}>
                        {tool
                          ? hasDescription
                            ? tool.description
                            : '尚未填写介绍，Agent 暂时无法据此判断用途。'
                          : '蓝图文件已不存在；可以移除该配置，或恢复文件后重新扫描。'}
                      </p>
                    </div>

                    <footer className="pp-team-foot">
                      <span className="pp-team-foot-meta">
                        {tool
                          ? `${tool.graphCount} 图 · ${tool.nodeCount} 节点 · ${
                              tool.entry || '未声明入口'
                            }${tool.updatedAt ? ` · ${relativeTime(tool.updatedAt)}` : ''}`
                          : entry.id}
                      </span>
                      <div className="bpt-card-actions">
                        <button
                          type="button"
                          className="bpt-card-action"
                          disabled={disabled || !tool}
                          onClick={() => setEditingId(entry.id)}
                        >
                          <Icon icon={Pencil} size={12} />
                          编辑
                        </button>
                        <button
                          type="button"
                          className="bpt-card-action danger"
                          disabled={disabled}
                          onClick={() => void removeTool(entry.id)}
                        >
                          <Icon icon={Trash2} size={12} />
                          移除
                        </button>
                      </div>
                    </footer>
                  </article>
                )
              })}
            </div>
          )}

          {missingCount > 0 ? (
            <div className="pp-inline-note warning">
              有 {missingCount} 个蓝图引用已失效。可以移除对应卡片，或恢复文件后重新扫描。
              <button
                type="button"
                className="pp-link-btn"
                disabled={loading}
                onClick={() => void load(true)}
              >
                {loading ? <PpSpinner /> : <Icon icon={RefreshCw} size={12} />}
                重新扫描
              </button>
            </div>
          ) : null}
        </div>
      </section>

      {pickerOpen ? (
        <BlueprintPickerDialog
          personName={props.personName}
          projectPath={projectPath}
          tools={allTools}
          configuredIds={configuredIds}
          loading={loading}
          loadError={loadError}
          onRescan={() => void load(true)}
          onClose={() => setPickerOpen(false)}
          onConfirm={addBlueprints}
        />
      ) : null}

      {editing?.tool ? (
        <BlueprintEditDialog
          key={editing.tool.id}
          tool={editing.tool}
          onClose={() => setEditingId(null)}
          onSaved={(patch) => applyMeta(editing.tool!.id, patch)}
        />
      ) : null}
    </div>
  )
}

interface BlueprintEditDialogProps {
  tool: BlueprintTool
  onClose: () => void
  onSaved: (patch: BlueprintMetaPatch) => void
}

function BlueprintEditDialog(props: BlueprintEditDialogProps) {
  const { tool } = props
  const [title, setTitle] = useState(tool.title)
  const [description, setDescription] = useState(tool.description)
  const [tagsText, setTagsText] = useState(tool.tags.join('，'))
  const [saving, setSaving] = useState(false)

  const tags = parseTags(tagsText)
  const dirty =
    title.trim() !== tool.title ||
    description.trim() !== tool.description ||
    JSON.stringify(tags) !== JSON.stringify(tool.tags)

  const save = async (): Promise<void> => {
    setSaving(true)
    try {
      const saved = await blueprintsApi.saveMeta({
        project: tool.project,
        assetPath: tool.assetPath,
        title: title.trim(),
        description: description.trim(),
        tags,
      })
      const nextTitle = title.trim() || tool.assetName
      const cleared = !title.trim() && !description.trim() && tags.length === 0
      props.onSaved({
        title: nextTitle,
        description: description.trim(),
        tags,
        ...(cleared ? {} : { updatedAt: saved.updatedAt }),
      })
      toast.success('蓝图介绍已保存，引用该蓝图的人员上下文已同步')
      props.onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存蓝图介绍失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={`编辑蓝图 · ${tool.title}`}
      width={720}
      onClose={props.onClose}
      footer={
        <>
          <button
            type="button"
            className="pp-btn ghost"
            disabled={saving}
            onClick={props.onClose}
          >
            取消
          </button>
          <button
            type="button"
            className="pp-btn primary"
            disabled={!dirty || saving}
            onClick={() => void save()}
          >
            {saving ? <PpSpinner /> : <Icon icon={Check} size={13} />}
            {saving ? '保存中' : '保存介绍'}
          </button>
        </>
      }
    >
      <div className="pp-form">
        <label className="pp-form-field">
          <span>显示名称</span>
          <input
            className="pp-input"
            value={title}
            maxLength={120}
            placeholder={tool.assetName}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => event.stopPropagation()}
          />
        </label>
        <label className="pp-form-field">
          <span>标签</span>
          <input
            className="pp-input"
            value={tagsText}
            placeholder="日志分析，巡检，报表"
            onChange={(event) => setTagsText(event.target.value)}
            onKeyDown={(event) => event.stopPropagation()}
          />
        </label>
        <label className="pp-form-field">
          <span>蓝图介绍</span>
          <textarea
            className="pp-textarea bpt-edit-intro"
            value={description}
            maxLength={4_000}
            placeholder="写清这个蓝图解决什么问题、需要什么输入、会产出什么。"
            onChange={(event) => setDescription(event.target.value)}
            onKeyDown={(event) => event.stopPropagation()}
          />
        </label>
        <p className="pp-dialog-desc">
          介绍属于蓝图本身。保存后，所有配置了该蓝图的人员都会读取同一份介绍，
          相关人员的 AGENTS.md 也会同步刷新。
        </p>
      </div>
    </Dialog>
  )
}

interface BlueprintPickerDialogProps {
  personName: string
  projectPath: string
  tools: BlueprintTool[]
  configuredIds: Set<string>
  loading: boolean
  loadError: string
  onRescan: () => void
  onClose: () => void
  onConfirm: (ids: string[]) => Promise<void>
}

function BlueprintPickerDialog(props: BlueprintPickerDialogProps) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [saving, setSaving] = useState(false)

  const candidates = useMemo(
    () => props.tools.filter((tool) => !props.configuredIds.has(tool.id)),
    [props.configuredIds, props.tools],
  )
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return candidates
    return candidates.filter((tool) =>
      [
        tool.title,
        tool.assetName,
        tool.assetPath,
        tool.description,
        ...tool.tags,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
  }, [candidates, query])

  const toggle = (id: string): void => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const confirm = async (): Promise<void> => {
    if (selected.size === 0) return
    setSaving(true)
    try {
      await props.onConfirm([...selected])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '添加蓝图失败')
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={`添加蓝图 · ${props.personName}`}
      width={940}
      onClose={props.onClose}
      footer={
        <>
          <span className="pp-picker-selection">
            {selected.size > 0 ? `已选择 ${selected.size} 个蓝图` : '从项目扫描结果中选择蓝图'}
          </span>
          <button
            type="button"
            className="pp-btn ghost"
            disabled={saving}
            onClick={props.onClose}
          >
            取消
          </button>
          <button
            type="button"
            className="pp-btn primary"
            disabled={saving || selected.size === 0}
            onClick={() => void confirm()}
          >
            {saving ? <PpSpinner /> : <Icon icon={Plus} size={13} />}
            {saving
              ? '添加中'
              : selected.size > 0
                ? `添加 ${selected.size} 个蓝图`
                : '添加蓝图'}
          </button>
        </>
      }
    >
      <div className="pp-picker">
        <p className="pp-picker-desc">
          可选蓝图来自当前项目「{props.projectPath}」内的 .bp.json 扫描结果。添加后默认启用，介绍由蓝图统一维护。
        </p>
        <div className="bpt-picker-toolbar">
          <div className="bpt-search">
            <Icon icon={Search} size={13} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索当前项目的蓝图、介绍或标签"
              aria-label="搜索可选蓝图"
            />
          </div>
          <button
            type="button"
            className="pp-btn sm"
            disabled={props.loading}
            onClick={props.onRescan}
          >
            {props.loading ? <PpSpinner /> : <Icon icon={RefreshCw} size={13} />}
            刷新扫描
          </button>
        </div>

        {props.loading && props.tools.length === 0 ? (
          <div className="pp-picker-empty">
            <PpSpinner />
            <b>正在扫描项目蓝图</b>
            <span>读取 .bp.json 文件与已保存的介绍。</span>
          </div>
        ) : props.loadError && props.tools.length === 0 ? (
          <div className="pp-picker-empty error">
            <Icon icon={AlertTriangle} size={24} />
            <b>扫描失败</b>
            <span>{props.loadError}</span>
          </div>
        ) : visible.length === 0 ? (
          <div className="pp-picker-empty">
            <Icon icon={Workflow} size={24} />
            <b>{candidates.length === 0 ? '没有可添加的蓝图' : '没有匹配的蓝图'}</b>
            <span>
              {candidates.length === 0
                ? '扫描到的蓝图都已配置给当前人员。'
                : '换个关键词再试。'}
            </span>
          </div>
        ) : (
          <div className="pp-picker-grid bpt-picker-grid">
            {visible.map((tool) => {
              const picked = selected.has(tool.id)
              return (
                <button
                  key={tool.id}
                  type="button"
                  className={`pp-picker-card bpt-picker-card${picked ? ' on' : ''}`}
                  aria-pressed={picked}
                  onClick={() => toggle(tool.id)}
                >
                  <span className="pp-picker-check">{picked ? <Check size={12} /> : null}</span>
                  <span className="bpt-picker-card-head">
                    <span className={`bpt-row-icon${tool.broken ? ' broken' : ''}`}>
                      <Icon icon={tool.broken ? AlertTriangle : Workflow} size={16} />
                    </span>
                    <span className="bpt-picker-card-title">
                      <span>{tool.title}</span>
                      <small>{tool.assetPath}</small>
                    </span>
                    {tool.isMain ? <i className="bpt-badge">主蓝图</i> : null}
                  </span>
                  <span className={`bpt-picker-intro${tool.description.trim() ? '' : ' empty'}`}>
                    {tool.description.trim() || '尚未填写介绍，添加后可在卡片上编辑。'}
                  </span>
                  <span className="bpt-picker-meta">
                    <span>{tool.graphCount} 图</span>
                    <span>{tool.nodeCount} 节点</span>
                    <span>{tool.entry || '未声明入口'}</span>
                    {tool.tags.slice(0, 3).map((tag) => (
                      <i key={tag}>{tag}</i>
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </Dialog>
  )
}
