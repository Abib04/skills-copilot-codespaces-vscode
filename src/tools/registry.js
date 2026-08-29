class ToolRegistry {
  constructor() {
    this.tools = new Map();
  }

  register(tool) {
    this.tools.set(tool.name, tool);
  }

  listTools() {
    return Array.from(this.tools.values()).map((tool) => ({
      name: tool.name,
      description: tool.description,
    }));
  }

  async execute(name, input, context, options = {}) {
    const tool = this.tools.get(name);
    if (!tool) {
      throw new Error(`Tool not found: ${name}`);
    }

    const maxRetries = options.maxRetries ?? 1;
    let attempt = 0;
    let lastError;

    while (attempt <= maxRetries) {
      const startedAt = Date.now();
      try {
        const output = await tool.execute(input, context);
        context.toolHistory.push({
          tool: name,
          status: 'success',
          attempt: attempt + 1,
          durationMs: Date.now() - startedAt,
        });
        return output;
      } catch (error) {
        lastError = error;
        context.toolHistory.push({
          tool: name,
          status: 'failed',
          attempt: attempt + 1,
          durationMs: Date.now() - startedAt,
          error: error.message,
        });
      }
      attempt += 1;
    }

    throw lastError;
  }
}

module.exports = ToolRegistry;
