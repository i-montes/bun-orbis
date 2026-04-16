import type { ToolModule } from '../../types'
import { SEARCH_DEFINITIONS } from './definitions'
import { handleGlob, handleGrep } from './handlers'

export const SearchModule: ToolModule = {
  name: 'search',
  definitions: SEARCH_DEFINITIONS,
  handlers: {
    glob: handleGlob,
    grep: handleGrep,
  },
}
