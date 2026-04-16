import type { ToolModule } from '../../types'
import { ASK_DEFINITIONS } from './definitions'
import { handleAskUser } from './handlers'

export const AskModule: ToolModule = {
  name: 'ask',
  definitions: ASK_DEFINITIONS,
  handlers: {
    ask_user: handleAskUser,
  },
}
