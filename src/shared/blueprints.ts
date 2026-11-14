/**
 * 蓝图工具目录共享类型（前端工具页 ↔ 本地服务扫描 / 元数据存储）。
 *
 * .bp.json 本体仍由蓝图项目持有；这里只描述「扫描结果 + 工具介绍」的合并视图，
 * 供团队成员根据介绍判断是否执行。
 */

/** 一个可被团队使用的蓝图工具 */
export interface BlueprintTool {
  /** 稳定标识（project/assetPath，仅前端列表 key 与选中态使用） */
  id: string
  /** 项目文件夹名（相对项目安全根） */
  project: string
  /** 项目显示名 */
  projectName: string
  /** 项目内相对路径（如 blueprint/main.bp.json） */
  assetPath: string
  /** 蓝图中的资产名（IRAsset.name；读取失败时为文件名） */
  assetName: string
  /** 工具页显示名（目录元数据可覆盖） */
  title: string
  /** 面向团队成员的介绍：说明这个蓝图的用途、输入与产出 */
  description: string
  /** 检索标签 */
  tags: string[]
  /** 主图名（IRAsset.entry） */
  entry: string
  /** 图数量 */
  graphCount: number
  /** 节点数量 */
  nodeCount: number
  /** IR 版本（读取失败时省略） */
  version?: number
  /** 项目主蓝图 */
  isMain: boolean
  /** 文件修改时间（ISO） */
  mtime: string | null
  /** 工具介绍最后保存时间 */
  updatedAt?: number
  /** 文件存在但解析失败 */
  broken?: boolean
  /** 解析失败原因（可展示给用户） */
  error?: string
}

/** 工具介绍可编辑字段 */
export interface BlueprintToolMetaInput {
  project: string
  assetPath: string
  title?: string
  description?: string
  tags?: string[]
}
