import { createLogger } from '@orbis/shared'
import { toolRegistry } from '../tools/index'
import { ollamaChat, type OllamaTool } from '../providers/ollama/provider'

const logger = createLogger('agent:router')

export class RouterAgent {
  /**
   * Decide cuáles herramientas inyectar en el agente principal basándose en el input.
   */
  async route(userMessage: string, model: string = 'qwen3.5:9b'): Promise<OllamaTool[]> {
    const stubs = toolRegistry.getStubDescriptions()
    
    // Si no hay herramientas o hay muy pocas, simplemente podemos retornarlas todas.
    // (Ajustar este número según haga sentido, ej: si son < 3 no vale la pena rutear)
    if (stubs.length <= 1) {
      return toolRegistry.getToolsByNames(stubs.map(s => s.name))
    }

    const availableToolsList = stubs.map(s => `- ${s.name}: ${s.description}`).join('\n')

    const prompt = `
Eres un enrutador inteligente. Tu única función es decidir qué herramientas necesita el Agente Principal para resolver la solicitud del usuario.
Nunca respondas al usuario, solo debes devolver un JSON.

HERRAMIENTAS DISPONIBLES:
${availableToolsList}

SOLICITUD DEL USUARIO:
"${userMessage}"

INSTRUCCIONES:
Devuelve estrictamente un objeto JSON con la propiedad "tools" que contenga un arreglo de strings con los nombres de las herramientas que podrían ser útiles para la solicitud actual. Si ninguna herramienta parece útil explícitamente, devuelve un arreglo vacío.
Ejemplo de formato de respuesta:
{
  "tools": ["memory_manager", "inspect_tool"]
}
`.trim()

    try {
      const response = await ollamaChat({
        model,
        messages: [{ role: 'system', content: prompt }],
        format: 'json',
      })

      const rawJson = response.message.content.trim()
      let result: { tools?: string[] }
      try {
        result = JSON.parse(rawJson)
      } catch (e) {
        logger.warn('Router falló al parsear JSON, usando fallback vacío.')
        result = { tools: [] }
      }

      const selectedNames = Array.isArray(result.tools) ? result.tools : []
      if (selectedNames.length > 0) {
        logger.info(`Router seleccionó ${selectedNames.length} herramientas: ${selectedNames.join(', ')}`)
      } else {
        logger.info('Router no seleccionó ninguna herramienta adicional.')
      }

      return toolRegistry.getToolsByNames(selectedNames)

    } catch (error: any) {
      logger.error(`Error en RouterAgent: ${error.message}. Fallback: se usarán herramientas base.`)
      // Si el router falla, para evitar romper el flujo, retornamos un arreglo vacío
      return []
    }
  }
}

export const routerAgent = new RouterAgent()
