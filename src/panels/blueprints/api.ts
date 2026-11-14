/** 工具 · 蓝图目录 API 客户端。 */
import type {
  BlueprintTool,
  BlueprintToolMetaInput,
} from '@/shared/blueprints'

export class BlueprintsApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'BlueprintsApiError'
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers ?? {}),
      },
    })
  } catch {
    throw new BlueprintsApiError(0, '无法连接本地服务，请确认 npm run server 已启动')
  }
  const payload = (await res.json().catch(() => null)) as
    | { ok?: boolean; message?: string }
    | null
  if (!res.ok || !payload || payload.ok === false) {
    throw new BlueprintsApiError(
      res.status,
      payload?.message || `请求失败（HTTP ${res.status}）`,
    )
  }
  return payload as T
}

export const blueprintsApi = {
  list: (project: string) =>
    request<{ ok: true; tools: BlueprintTool[] }>(
      `/api/blueprints?project=${encodeURIComponent(project)}`,
    ),
  saveMeta: (input: BlueprintToolMetaInput) =>
    request<{ ok: true; project: string; assetPath: string; updatedAt: number }>(
      '/api/blueprints/meta',
      {
        method: 'PUT',
        body: JSON.stringify(input),
      },
    ),
}
