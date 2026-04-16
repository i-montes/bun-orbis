import type { ToolModule } from '../../types'
import { BASH_DEFINITIONS } from './definitions'
import { handleBash } from './handlers'

export const BashModule: ToolModule = {
  name: 'bash',
  definitions: BASH_DEFINITIONS,
  handlers: {
    bash: handleBash,
  },
}
