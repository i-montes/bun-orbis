import type { ToolModule } from '../../types'
import { LSP_DEFINITIONS } from './definitions'
import { handleLsp } from './handlers'

export { runDiagnostics } from './diagnostics'

export const LspModule: ToolModule = {
  name: 'lsp',
  definitions: LSP_DEFINITIONS,
  handlers: {
    lsp: handleLsp,
  },
}
