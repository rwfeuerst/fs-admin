# Anthropic Skills Plugin

AI-powered file operation assistant for fs-admin using Anthropic's Claude API.

## Features

- **AI-Powered Analysis**: Analyzes high-risk file operations for security and safety concerns
- **Smart Validation**: Validates operations against critical system paths
- **Operation Logging**: Tracks all file operations with timestamps and status
- **Insights Generation**: Generates insights from operation history using AI
- **Alternative Suggestions**: Provides safer alternatives when available

## Configuration

```javascript
const fsAdmin = require('fs-admin')
const AnthropicSkillsPlugin = require('./plugins/anthropic-skills')

// Initialize with options
const plugin = new AnthropicSkillsPlugin({
  apiKey: process.env.ANTHROPIC_API_KEY, // or provide directly
  model: 'claude-3-5-sonnet-20241022',    // Claude model to use
  validateOperations: true,               // Enable validation
  suggestAlternatives: true,              // Suggest alternatives
  logOperations: true                     // Log all operations
})

// Register the plugin
await fsAdmin.plugins.registerPlugin(plugin)
```

## Environment Variables

- `ANTHROPIC_API_KEY`: Your Anthropic API key (required)

## API Methods

### `analyzeOperation(operation, params)`

Analyzes a file operation using Claude AI.

```javascript
const analysis = await plugin.analyzeOperation('unlink', {
  filePath: '/path/to/file'
})
console.log(analysis.analysis)
```

### `getOperationLog()`

Returns the history of all operations.

```javascript
const log = plugin.getOperationLog()
console.log(`Total operations: ${log.length}`)
```

### `generateInsights()`

Generates AI-powered insights from operation history.

```javascript
const insights = await plugin.generateInsights()
console.log(insights)
```

### `clearOperationLog()`

Clears the operation log.

```javascript
plugin.clearOperationLog()
```

## Security Features

The plugin automatically:
- Blocks operations on critical system paths (/, /bin, /usr, /etc, C:\Windows, etc.)
- Analyzes high-risk operations (unlink, recursiveCopy) before execution
- Logs all operations for audit trails
- Provides AI-powered risk assessments

## Example Usage

```javascript
const fsAdmin = require('fs-admin')
const AnthropicSkillsPlugin = require('./plugins/anthropic-skills')

async function main() {
  // Initialize plugin
  const plugin = new AnthropicSkillsPlugin({
    apiKey: process.env.ANTHROPIC_API_KEY,
    logOperations: true,
    validateOperations: true
  })

  // Register plugin
  await fsAdmin.plugins.registerPlugin(plugin)

  // Perform operations (plugin will automatically validate and log)
  fsAdmin.unlink('/tmp/test-file', (err) => {
    if (err) console.error('Failed:', err)
    else console.log('Success!')
  })

  // Later, get insights
  setTimeout(async () => {
    const insights = await plugin.generateInsights()
    console.log('AI Insights:', insights)
  }, 1000)
}

main()
```

## Limitations

- Requires an Anthropic API key
- AI analysis adds latency to high-risk operations
- API calls consume tokens (monitor your usage)
- Works in limited mode without an API key (validation only)

## License

MIT
