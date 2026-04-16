import type { ToolModule } from '../../types'
import { FILES_DEFINITIONS } from './definitions'
import { handleReadFile, handleEditFile, handleWriteFile } from './handlers'

export const FilesModule: ToolModule = {
  name: 'files',
  definitions: FILES_DEFINITIONS,
  handlers: {
    read_file:  handleReadFile,
    edit_file:  handleEditFile,
    write_file: handleWriteFile,
  },
}
