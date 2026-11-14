/**
 * 蓝图工具目录（服务端）
 *
 * 职责：
 *  - 扫描项目安全根下全部 .bp.json，解析图 / 节点统计与主蓝图标记；
 *  - 合并独立工具目录中的标题 / 介绍 / 标签（不修改蓝图项目文件）；
 *  - 提供工具介绍保存 API。
 *
 * 存储默认 <repo>/_blueprints/catalog.json（BP_BLUEPRINTS_ROOT 可覆盖）。
 * 蓝图本体仍归属各自项目，目录只保存可编辑的团队说明。
 */
import fs from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type {
  BlueprintTool,
  BlueprintToolMetaInput,
} from '../src/shared/blueprints'
import {
  FsError,
  listProjects,
  readFileSafe,
  readTree,
  repoRoot,
  resolveProjectScoped,
  type TreeNode,
} from './fs'

const CATALOG_VERSION = 1
const MAX_TITLE = 120
const MAX_DESCRIPTION = 4_000
const MAX_TAGS = 12
const MAX_TAG_LENGTH = 32
const MAX_BLUEPRINT_BYTES = 12 * 1024 * 1024

interface CatalogItem {
  title?: string
  description?: string
  tags?: string[]
  updatedAt?: number
}

interface BlueprintCatalog {
  version: 1
  items: Record<string, CatalogItem>
}

/** 蓝图工具目录根（BP_BLUEPRINTS_ROOT 覆盖；缺省 <repo>/_blueprints） */
export function resolveBlueprintsRoot(): string {
  const env = process.env.BP_BLUEPRINTS_ROOT?.trim()
  if (env) return path.resolve(env)
  return path.join(repoRoot(), '_blueprints')
}

/** 确保目录存在 */
export function ensureBlueprintsRoot(root: string = resolveBlueprintsRoot()): string {
  fs.mkdirSync(root, { recursive: true })
  return path.resolve(root)
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const value of raw) {
    const tag = str(value).trim().slice(0, MAX_TAG_LENGTH)
    const key = tag.toLowerCase()
    if (!tag || seen.has(key)) continue
    seen.add(key)
    out.push(tag)
    if (out.length >= MAX_TAGS) break
  }
  return out
}

function catalogKey(project: string, assetPath: string): string {
  return `${project}/${assetPath.replace(/^\/+/, '')}`
}

function catalogPathOf(root: string): string {
  return path.join(root, 'catalog.json')
}

function readCatalog(root: string): BlueprintCatalog {
  const file = catalogPathOf(root)
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<BlueprintCatalog>
    const items =
      raw.items && typeof raw.items === 'object' && !Array.isArray(raw.items)
        ? raw.items
        : {}
    return { version: CATALOG_VERSION, items }
  } catch {
    return { version: CATALOG_VERSION, items: {} }
  }
}

function writeCatalog(root: string, catalog: BlueprintCatalog): void {
  fs.mkdirSync(root, { recursive: true })
  const file = catalogPathOf(root)
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmp, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8')
  fs.renameSync(tmp, file)
}

function normalizeCatalogItem(raw: CatalogItem | undefined): {
  title: string
  description: string
  tags: string[]
  updatedAt?: number
} {
  const title = str(raw?.title).trim().slice(0, MAX_TITLE)
  const description = str(raw?.description).trim().slice(0, MAX_DESCRIPTION)
  const tags = normalizeTags(raw?.tags)
  const updatedAt = num(raw?.updatedAt)
  return {
    title,
    description,
    tags,
    ...(updatedAt > 0 ? { updatedAt } : {}),
  }
}

function isBlueprintPath(assetPath: string): boolean {
  return assetPath.toLowerCase().endsWith('.bp.json')
}

function walkBlueprintNodes(node: TreeNode, out: TreeNode[]): void {
  if (node.type === 'file') {
    if (isBlueprintPath(node.path)) out.push(node)
    return
  }
  for (const child of node.children) walkBlueprintNodes(child, out)
}

function parseBlueprint(
  projectsRoot: string,
  project: string,
  projectName: string,
  mainBlueprint: string | null,
  node: TreeNode,
  meta: CatalogItem | undefined,
): BlueprintTool {
  const relInProject = node.path.startsWith(`${project}/`)
    ? node.path.slice(project.length + 1)
    : node.name
  const fallbackName = node.name.replace(/\.bp\.json$/i, '')
  let assetName = fallbackName
  let entry = ''
  let graphCount = 0
  let nodeCount = 0
  let version: number | undefined
  let mtime: string | null = null
  let broken = false
  let error = ''
  try {
    const file = readFileSafe(projectsRoot, node.path)
    mtime = file.mtime
    if (file.size > MAX_BLUEPRINT_BYTES) {
      throw new Error(`蓝图文件过大（>${Math.round(MAX_BLUEPRINT_BYTES / 1024 / 1024)}MB）`)
    }
    const ir = JSON.parse(file.content) as {
      name?: unknown
      entry?: unknown
      version?: unknown
      graphs?: unknown
    }
    assetName = str(ir.name).trim() || fallbackName
    entry = str(ir.entry).trim()
    version = num(ir.version) || undefined
    if (ir.graphs && typeof ir.graphs === 'object' && !Array.isArray(ir.graphs)) {
      const graphs = ir.graphs as Record<string, { nodes?: unknown }>
      graphCount = Object.keys(graphs).length
      for (const graph of Object.values(graphs)) {
        if (Array.isArray(graph?.nodes)) nodeCount += graph.nodes.length
      }
    } else {
      throw new Error('缺少 graphs 图集合')
    }
  } catch (err) {
    broken = true
    error = err instanceof Error ? err.message : String(err)
  }
  const normalizedMeta = normalizeCatalogItem(meta)
  const title = normalizedMeta.title || assetName || fallbackName
  return {
    id: catalogKey(project, relInProject),
    project,
    projectName,
    assetPath: relInProject,
    assetName,
    title,
    description: normalizedMeta.description,
    tags: normalizedMeta.tags,
    entry,
    graphCount,
    nodeCount,
    ...(version ? { version } : {}),
    isMain:
      Boolean(mainBlueprint) &&
      mainBlueprint!.replace(/\\/g, '/').replace(/^\.\/+/, '') === relInProject,
    mtime,
    ...(normalizedMeta.updatedAt ? { updatedAt: normalizedMeta.updatedAt } : {}),
    ...(broken ? { broken: true } : {}),
    ...(error ? { error } : {}),
  }
}

/** 扫描指定项目的蓝图，合并工具目录元数据；未指定项目时供人员配置校验使用。 */
export function listBlueprintTools(
  projectsRoot: string,
  catalogRoot: string = resolveBlueprintsRoot(),
  projectPath: string | null = null,
): BlueprintTool[] {
  const catalog = readCatalog(ensureBlueprintsRoot(catalogRoot))
  const tools: BlueprintTool[] = []
  const projects = listProjects(projectsRoot)
  const selected = projectPath?.trim() ?? ''
  if (selected && !projects.some((project) => project.path === selected)) {
    throw new FsError(404, `项目不存在：${selected}`)
  }
  for (const project of selected
    ? projects.filter((item) => item.path === selected)
    : projects) {
    let tree: TreeNode
    try {
      tree = readTree(projectsRoot, project.path)
    } catch {
      continue
    }
    const files: TreeNode[] = []
    walkBlueprintNodes(tree, files)
    for (const node of files) {
      const relInProject = node.path.startsWith(`${project.path}/`)
        ? node.path.slice(project.path.length + 1)
        : node.path
      const key = catalogKey(project.path, relInProject)
      tools.push(
        parseBlueprint(
          projectsRoot,
          project.path,
          project.name,
          project.mainBlueprint,
          node,
          catalog.items[key],
        ),
      )
    }
  }
  const collator = new Intl.Collator('zh-Hans-CN', { numeric: true, sensitivity: 'base' })
  tools.sort((a, b) => {
    const projectOrder = collator.compare(a.projectName, b.projectName)
    if (projectOrder !== 0) return projectOrder
    if (a.isMain !== b.isMain) return a.isMain ? -1 : 1
    return collator.compare(a.assetPath, b.assetPath)
  })
  return tools
}

/** 保存一个蓝图的团队介绍（不会触碰蓝图文件本身） */
export function saveBlueprintToolMeta(
  projectsRoot: string,
  raw: Partial<BlueprintToolMetaInput>,
  catalogRoot: string = resolveBlueprintsRoot(),
): { project: string; assetPath: string; updatedAt: number } {
  const project = str(raw.project).trim()
  const assetPath = str(raw.assetPath).trim().replace(/\\/g, '/').replace(/^\.\/+/, '')
  if (!project) throw new FsError(400, 'project 不能为空')
  if (!assetPath || !isBlueprintPath(assetPath)) {
    throw new FsError(400, 'assetPath 必须指向 .bp.json 蓝图文件')
  }
  if (assetPath.split('/').includes('..') || assetPath.split('/').includes('.history')) {
    throw new FsError(403, 'assetPath 不合法')
  }
  const scope = resolveProjectScoped(projectsRoot, `${project}/${assetPath}`)
  if (!scope.relInProject) throw new FsError(400, 'assetPath 不能为空')
  let stat: fs.Stats
  try {
    stat = fs.statSync(scope.abs)
  } catch {
    throw new FsError(404, `蓝图不存在：${assetPath}`)
  }
  if (!stat.isFile()) throw new FsError(400, 'assetPath 必须指向文件')

  const title = str(raw.title).trim().slice(0, MAX_TITLE)
  const description = str(raw.description).trim().slice(0, MAX_DESCRIPTION)
  const tags = normalizeTags(raw.tags)
  const updatedAt = Date.now()
  const root = ensureBlueprintsRoot(catalogRoot)
  const catalog = readCatalog(root)
  const key = catalogKey(project, assetPath)
  if (!title && !description && tags.length === 0) {
    delete catalog.items[key]
  } else {
    catalog.items[key] = {
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      ...(tags.length ? { tags } : {}),
      updatedAt,
    }
  }
  writeCatalog(root, catalog)
  return { project, assetPath, updatedAt }
}

export interface BlueprintHttpDeps {
  req: IncomingMessage
  res: ServerResponse
  pathname: string
  readJson: (req: IncomingMessage) => Promise<Record<string, unknown>>
  sendJson: (res: ServerResponse, status: number, payload: unknown) => void
  projectsRoot: string
  catalogRoot?: string
  /** 当前打开的项目文件夹名；蓝图候选必须限定在该项目内。 */
  project?: string | null
  /** 蓝图介绍保存成功后回调，用于同步引用该蓝图的人员上下文。 */
  onMetaSaved?: (saved: { project: string; assetPath: string }) => void
}

/**
 * 蓝图工具 HTTP 路由。
 * 返回 true 表示已处理；false 表示不是该模块路由。
 */
export async function handleBlueprintsRequest(deps: BlueprintHttpDeps): Promise<boolean> {
  const { req, res, pathname, readJson, sendJson, projectsRoot } = deps
  if (pathname !== '/api/blueprints' && pathname !== '/api/blueprints/meta') return false
  const method = req.method ?? 'GET'
  const catalogRoot = deps.catalogRoot ?? resolveBlueprintsRoot()

  if (pathname === '/api/blueprints' && method === 'GET') {
    const project = deps.project?.trim() ?? ''
    if (!project) {
      sendJson(res, 400, { ok: false, message: 'project 不能为空' })
      return true
    }
    const tools = listBlueprintTools(projectsRoot, catalogRoot, project)
    sendJson(res, 200, { ok: true, tools })
    return true
  }
  if (
    pathname === '/api/blueprints/meta' &&
    (method === 'PUT' || method === 'PATCH' || method === 'POST')
  ) {
    const body = await readJson(req)
    const saved = saveBlueprintToolMeta(
      projectsRoot,
      {
        project: str(body.project),
        assetPath: str(body.assetPath),
        title: str(body.title),
        description: str(body.description),
        tags: Array.isArray(body.tags) ? body.tags : [],
      },
      catalogRoot,
    )
    try {
      deps.onMetaSaved?.(saved)
    } catch (err) {
      console.warn(
        `[蓝图] 人员上下文刷新失败（${saved.project}/${saved.assetPath}）：${
          err instanceof Error ? err.message : String(err)
        }`,
      )
    }
    sendJson(res, 200, { ok: true, ...saved })
    return true
  }
  if (pathname === '/api/blueprints' || pathname === '/api/blueprints/meta') {
    sendJson(res, 405, { ok: false, message: 'Method Not Allowed' })
    return true
  }
  return false
}
