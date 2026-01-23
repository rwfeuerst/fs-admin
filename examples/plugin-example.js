/**
 * Example: Using the Anthropic Skills Plugin with fs-admin
 */

const fsAdmin = require('../index')
const AnthropicSkillsPlugin = require('../plugins/anthropic-skills')
const path = require('path')

async function main () {
  console.log('fs-admin Plugin System Example\n')

  // 1. Initialize the Anthropic Skills Plugin
  console.log('Initializing Anthropic Skills Plugin...')
  const anthropicPlugin = new AnthropicSkillsPlugin({
    apiKey: process.env.ANTHROPIC_API_KEY || 'test-key',
    logOperations: true,
    validateOperations: true,
    suggestAlternatives: true
  })

  try {
    // 2. Register the plugin
    await fsAdmin.plugins.registerPlugin(anthropicPlugin)
    console.log('✓ Plugin registered successfully\n')
  } catch (error) {
    console.error('Failed to register plugin:', error.message)
    process.exit(1)
  }

  // 3. Listen to plugin events
  fsAdmin.plugins.on('pluginRegistered', (name) => {
    console.log(`[Event] Plugin registered: ${name}`)
  })

  fsAdmin.plugins.on('pluginError', (name, error) => {
    console.error(`[Event] Plugin error in ${name}:`, error.message)
  })

  fsAdmin.plugins.on('hookError', (name, hook, error) => {
    console.error(`[Event] Hook error in ${name}.${hook}:`, error.message)
  })

  // 4. Example: Validate a safe operation
  console.log('Validating a safe operation...')
  const safeValidation = await fsAdmin.plugins.validateOperation('unlink', {
    filePath: '/tmp/test-file.txt'
  })
  console.log('Safe operation result:', safeValidation)

  // 5. Example: Validate a dangerous operation
  console.log('\nValidating a dangerous operation...')
  const dangerousValidation = await fsAdmin.plugins.validateOperation('unlink', {
    filePath: '/bin/bash'
  })
  console.log('Dangerous operation result:', dangerousValidation)

  // 6. Example: Analyze an operation (requires API key)
  if (process.env.ANTHROPIC_API_KEY) {
    console.log('\nAnalyzing an operation with AI...')
    try {
      const analysis = await anthropicPlugin.analyzeOperation('recursiveCopy', {
        sourcePath: '/home/user/important-data',
        destinationPath: '/tmp/backup'
      })
      console.log('AI Analysis:', analysis.analysis)
    } catch (error) {
      console.error('Analysis failed:', error.message)
    }
  } else {
    console.log('\nSkipping AI analysis (no API key provided)')
  }

  // 7. Simulate some operations
  console.log('\nSimulating operations...')
  await fsAdmin.plugins.executeBeforeHooks('makeTree', {
    directoryPath: '/tmp/test-dir'
  })
  await fsAdmin.plugins.executeAfterHooks('makeTree', {
    directoryPath: '/tmp/test-dir'
  }, null, true)

  // 8. View operation log
  console.log('\nOperation log:')
  const log = anthropicPlugin.getOperationLog()
  console.log(JSON.stringify(log, null, 2))

  // 9. Generate insights (requires API key)
  if (process.env.ANTHROPIC_API_KEY && log.length > 0) {
    console.log('\nGenerating insights from operation history...')
    try {
      const insights = await anthropicPlugin.generateInsights()
      console.log('Insights:', insights)
    } catch (error) {
      console.error('Failed to generate insights:', error.message)
    }
  }

  // 10. List all registered plugins
  console.log('\nRegistered plugins:')
  const plugins = fsAdmin.plugins.getAllPlugins()
  plugins.forEach(plugin => {
    console.log(`- ${plugin.name} (enabled: ${plugin.enabled})`)
  })

  // 11. Cleanup
  console.log('\nCleaning up...')
  await fsAdmin.plugins.cleanup()
  console.log('✓ Done!')
}

// Run the example
main().catch(error => {
  console.error('Error:', error)
  process.exit(1)
})
