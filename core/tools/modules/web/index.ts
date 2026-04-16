import type { ToolModule } from '../../types'
import { WEB_DEFINITIONS } from './definitions'
import { handleWebSearch } from './handlers'

export const WebModule: ToolModule = {
  name: 'web',
  definitions: WEB_DEFINITIONS,
  handlers: {
    web_search: handleWebSearch,
  },
}
