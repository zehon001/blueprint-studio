/**
 * 团队 · 成员：配置当前人员名下的成员关系。
 *
 * 成员关系只保存在当前人员的配置里，不改变正在编辑的人员，也不直接创建任务；
 * 配置后可由当前人员经成员派发工具向成员任务看板指派任务。
 * 人员介绍直接使用其当前角色卡开场；新增成员时从现有人员中选择。
 */
import { useMemo, useState } from 'react'
import {
  Check,
  Plus,
  Search,
  Trash2,
  UserRoundCog,
  UsersRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { Dialog } from '@/shell/ui/Dialog'
import type { PersonSummary, PersonType } from '@/shared/personnel'
import { Icon } from '@/shell/ui/Icon'
import { personnelApi } from './api'
import { queueStatusMeta } from './format'
import { PersonAvatar, PpSpinner, PpStatus } from './primitives'

interface TeamMembersTabProps {
  current: PersonSummary
  people: PersonSummary[]
  types: PersonType[]
  teamMemberIds: string[]
  busy: boolean
  onRefresh: () => Promise<void>
}

interface MemberPickerDialogProps {
  current: PersonSummary
  candidates: PersonSummary[]
  types: PersonType[]
  onClose: () => void
  onConfirm: (ids: string[]) => Promise<void>
}

export function TeamMembersTab(props: TeamMembersTabProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  const typeName = useMemo(() => {
    const map = new Map(props.types.map((type) => [type.id, type.name]))
    return (id: string): string => map.get(id) ?? '未分类'
  }, [props.types])

  const peopleById = useMemo(
    () => new Map(props.people.map((person) => [person.id, person])),
    [props.people],
  )
  const members = useMemo(
    () =>
      props.teamMemberIds
        .map((id) => peopleById.get(id))
        .filter((person): person is PersonSummary => Boolean(person)),
    [peopleById, props.teamMemberIds],
  )
  const configuredIds = useMemo(() => new Set(props.teamMemberIds), [props.teamMemberIds])
  const candidates = useMemo(
    () =>
      props.people.filter(
        (person) => person.id !== props.current.id && !configuredIds.has(person.id),
      ),
    [configuredIds, props.current.id, props.people],
  )

  const saveMembers = async (nextIds: string[], message: string): Promise<void> => {
    setSaving(true)
    try {
      await personnelApi.update(props.current.id, { teamMemberIds: nextIds })
      toast.success(message)
      await props.onRefresh()
    } finally {
      setSaving(false)
    }
  }

  const addMembers = async (ids: string[]): Promise<void> => {
    const additions = ids.filter((id) => !configuredIds.has(id))
    if (additions.length === 0) {
      setPickerOpen(false)
      return
    }
    await saveMembers(
      [...props.teamMemberIds, ...additions],
      `已添加 ${additions.length} 位成员`,
    )
    setPickerOpen(false)
  }

  const removeMember = async (member: PersonSummary): Promise<void> => {
    try {
      await saveMembers(
        props.teamMemberIds.filter((id) => id !== member.id),
        `已移除成员「${member.name}」`,
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '移除成员失败')
    }
  }

  const missingCount = props.teamMemberIds.length - members.length
  const disabled = props.busy || saving

  return (
    <div className="pp-team-tab">
      <section className="pp-team-panel">
        <header className="pp-team-panel-head">
          <div className="pp-team-panel-copy">
            <h2>成员</h2>
            <p>
              配置「{props.current.name}」名下的成员。成员可接收当前人员派发的任务，
              配置关系本身不会创建任务，也不会切换正在编辑的人员；派发与汇总规则由角色卡、
              规范或 AGENTS.md 决定。
            </p>
          </div>
          <button
            type="button"
            className="pp-btn primary sm pp-team-panel-add"
            disabled={disabled}
            onClick={() => setPickerOpen(true)}
          >
            <Icon icon={Plus} size={13} />
            添加成员
          </button>
        </header>

        <div className="pp-team-panel-body">
          {members.length === 0 ? (
            <div className="pp-team-empty">
              <span className="pp-team-empty-icon">
                <Icon icon={UsersRound} size={25} />
              </span>
              <h2>还没有配置成员</h2>
              <p>
                从现有人员中选择成员。成员卡片会显示头像、类型、当前角色与角色开场，
                这些信息会写入当前人员的 AGENTS.md；执行时会生成成员派发工具，可把任务写入
                成员看板并等待交付。
              </p>
            </div>
          ) : (
            <div className="pp-team-grid">
              {members.map((member) => {
                const meta = queueStatusMeta(member.queue)
                const role = member.activeRole
                return (
                  <article key={member.id} className="pp-team-card pp-member-card">
                    <div className="pp-team-person pp-team-person-static">
                      <PersonAvatar name={member.name} src={member.avatarUrl} size={48} />
                      <div className="pp-team-person-main">
                        <div className="pp-team-person-name">
                          <span>{member.name}</span>
                        </div>
                        <span className="pp-team-person-sub">
                          {typeName(member.typeId)} · 待执行 {member.taskCounts.pending} · 已完成{' '}
                          {member.taskCounts.completed}
                        </span>
                      </div>
                      <PpStatus tone={meta.tone} label={meta.label} />
                    </div>

                    <div className="pp-team-role">
                      <div className="pp-team-role-head">
                        <span>
                          <Icon icon={UserRoundCog} size={13} />
                          {role?.name ?? '未配置角色卡'}
                        </span>
                        {role?.tags.length ? (
                          <div className="pp-team-tags">
                            {role.tags.slice(0, 4).map((tag) => (
                              <i key={tag}>{tag}</i>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <p className={`pp-team-role-intro${role?.intro ? '' : ' empty'}`}>
                        {role?.intro || '该人员还没有角色开场，暂时无法从介绍了解其职责。'}
                      </p>
                    </div>

                    <footer className="pp-team-foot">
                      <span className="pp-team-foot-meta">
                        {member.roleCardCount} 张角色卡 · 记忆 {member.memoryCount} 条
                      </span>
                      <button
                        type="button"
                        className="pp-member-remove"
                        disabled={disabled}
                        onClick={() => void removeMember(member)}
                        title={`从「${props.current.name}」的成员中移除 ${member.name}`}
                      >
                        <Icon icon={Trash2} size={12} />
                        移除
                      </button>
                    </footer>
                  </article>
                )
              })}
            </div>
          )}

          {missingCount > 0 ? (
            <div className="pp-inline-note warning">
              有 {missingCount} 个成员引用已失效。重新选择成员并保存后会清理这些引用。
            </div>
          ) : null}
        </div>
      </section>

      {pickerOpen ? (
        <MemberPickerDialog
          current={props.current}
          candidates={candidates}
          types={props.types}
          onClose={() => setPickerOpen(false)}
          onConfirm={addMembers}
        />
      ) : null}
    </div>
  )
}

function MemberPickerDialog(props: MemberPickerDialogProps) {
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [saving, setSaving] = useState(false)

  const typeName = useMemo(() => {
    const map = new Map(props.types.map((type) => [type.id, type.name]))
    return (id: string): string => map.get(id) ?? '未分类'
  }, [props.types])

  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const person of props.candidates) {
      counts.set(person.typeId, (counts.get(person.typeId) ?? 0) + 1)
    }
    return counts
  }, [props.candidates])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return props.candidates.filter((person) => {
      if (typeFilter && person.typeId !== typeFilter) return false
      if (!q) return true
      return [
        person.name,
        typeName(person.typeId),
        person.activeRole?.name ?? '',
        person.activeRole?.intro ?? '',
        ...(person.activeRole?.tags ?? []),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [props.candidates, query, typeFilter, typeName])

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
      toast.error(err instanceof Error ? err.message : '添加成员失败')
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={`添加成员 · ${props.current.name}`}
      width={860}
      onClose={props.onClose}
      footer={
        <>
          <span className="pp-picker-selection">
            {selected.size > 0 ? `已选择 ${selected.size} 位成员` : '从现有人员中选择成员'}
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
            {saving ? '添加中' : selected.size > 0 ? `添加 ${selected.size} 位成员` : '添加成员'}
          </button>
        </>
      }
    >
      <div className="pp-picker">
        <p className="pp-picker-desc">
          成员介绍来自人员当前生效的角色卡开场。这里只建立成员关系，不会修改对方的人员配置。
        </p>
        <div className="pp-picker-toolbar">
          <div className="pp-team-search">
            <Icon icon={Search} size={13} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索人员、角色、标签或介绍"
              aria-label="搜索可选成员"
            />
          </div>
          <div className="pp-team-types" role="tablist" aria-label="按人员类型筛选">
            <button
              type="button"
              role="tab"
              aria-selected={typeFilter === ''}
              className={`pp-team-type${typeFilter === '' ? ' on' : ''}`}
              onClick={() => setTypeFilter('')}
            >
              全部
              <span>{props.candidates.length}</span>
            </button>
            {props.types
              .filter((type) => (typeCounts.get(type.id) ?? 0) > 0)
              .map((type) => (
              <button
                key={type.id}
                type="button"
                role="tab"
                aria-selected={typeFilter === type.id}
                className={`pp-team-type${typeFilter === type.id ? ' on' : ''}`}
                onClick={() => setTypeFilter(type.id)}
              >
                {type.name}
                <span>{typeCounts.get(type.id) ?? 0}</span>
              </button>
              ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="pp-picker-empty">
            <Icon icon={UsersRound} size={24} />
            <b>{props.candidates.length === 0 ? '没有可添加的人员' : '没有匹配的人员'}</b>
            <span>
              {props.candidates.length === 0
                ? '当前人员已经是唯一人员，或其他人已在成员列表中。可先在左侧新增人员。'
                : '换个关键词，或切回「全部」类型。'}
            </span>
          </div>
        ) : (
          <div className="pp-picker-grid">
            {visible.map((person) => {
              const picked = selected.has(person.id)
              const meta = queueStatusMeta(person.queue)
              const role = person.activeRole
              return (
                <button
                  key={person.id}
                  type="button"
                  className={`pp-picker-card pp-member-pick${picked ? ' on' : ''}`}
                  aria-pressed={picked}
                  onClick={() => toggle(person.id)}
                >
                  <span className="pp-picker-check">{picked ? <Check size={12} /> : null}</span>
                  <span className="pp-picker-person">
                    <PersonAvatar name={person.name} src={person.avatarUrl} size={46} />
                    <span className="pp-picker-person-main">
                      <span className="pp-picker-person-name">{person.name}</span>
                      <span className="pp-picker-person-sub">
                        {typeName(person.typeId)} · {person.roleCardCount} 张角色卡
                      </span>
                    </span>
                    <PpStatus tone={meta.tone} label={meta.label} />
                  </span>
                  <span className="pp-picker-role">
                    <span className="pp-picker-role-head">
                      <Icon icon={UserRoundCog} size={12} />
                      {role?.name ?? '未配置角色卡'}
                    </span>
                    {role?.tags.length ? (
                      <span className="pp-team-tags">
                        {role.tags.slice(0, 3).map((tag) => (
                          <i key={tag}>{tag}</i>
                        ))}
                      </span>
                    ) : null}
                    <span className={`pp-picker-intro${role?.intro ? '' : ' empty'}`}>
                      {role?.intro || '该人员还没有角色开场。'}
                    </span>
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
