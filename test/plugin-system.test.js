const assert = require('assert')
const BasePlugin = require('../lib/base-plugin')
const PluginManager = require('../lib/plugin-manager')
const AnthropicSkillsPlugin = require('../plugins/anthropic-skills')

describe('Plugin System', function () {
  describe('BasePlugin', () => {
    it('should create a plugin with default options', () => {
      const plugin = new BasePlugin('test-plugin')
      assert.strictEqual(plugin.name, 'test-plugin')
      assert.strictEqual(plugin.enabled, true)
    })

    it('should respect enabled option', () => {
      const plugin = new BasePlugin('test-plugin', { enabled: false })
      assert.strictEqual(plugin.enabled, false)
    })

    it('should have default hook methods', async () => {
      const plugin = new BasePlugin('test-plugin')
      await plugin.initialize()
      const beforeResult = await plugin.beforeOperation('test', {})
      assert.strictEqual(beforeResult, null)
      await plugin.afterOperation('test', {}, null, null)
      const validation = await plugin.validate('test', {})
      assert.strictEqual(validation.valid, true)
      await plugin.cleanup()
    })
  })

  describe('PluginManager', () => {
    let manager

    beforeEach(() => {
      manager = new PluginManager()
    })

    afterEach(async () => {
      await manager.cleanup()
    })

    it('should register a plugin', async () => {
      const plugin = new BasePlugin('test-plugin')
      await manager.registerPlugin(plugin)
      assert.strictEqual(manager.plugins.has('test-plugin'), true)
    })

    it('should not register the same plugin twice', async () => {
      const plugin = new BasePlugin('test-plugin')
      await manager.registerPlugin(plugin)
      await assert.rejects(
        async () => manager.registerPlugin(plugin),
        /already registered/
      )
    })

    it('should not register disabled plugins', async () => {
      const plugin = new BasePlugin('test-plugin', { enabled: false })
      await manager.registerPlugin(plugin)
      assert.strictEqual(manager.plugins.has('test-plugin'), false)
    })

    it('should unregister a plugin', async () => {
      const plugin = new BasePlugin('test-plugin')
      await manager.registerPlugin(plugin)
      await manager.unregisterPlugin('test-plugin')
      assert.strictEqual(manager.plugins.has('test-plugin'), false)
    })

    it('should get a plugin by name', async () => {
      const plugin = new BasePlugin('test-plugin')
      await manager.registerPlugin(plugin)
      const retrieved = manager.getPlugin('test-plugin')
      assert.strictEqual(retrieved, plugin)
    })

    it('should get all plugins', async () => {
      const plugin1 = new BasePlugin('plugin1')
      const plugin2 = new BasePlugin('plugin2')
      await manager.registerPlugin(plugin1)
      await manager.registerPlugin(plugin2)
      const all = manager.getAllPlugins()
      assert.strictEqual(all.length, 2)
    })

    it('should execute before hooks', async () => {
      let hookCalled = false
      class TestPlugin extends BasePlugin {
        async beforeOperation (operation, params) {
          hookCalled = true
          return { modified: true }
        }
      }
      const plugin = new TestPlugin('test', {})
      await manager.registerPlugin(plugin)
      const result = await manager.executeBeforeHooks('test', {})
      assert.strictEqual(hookCalled, true)
      assert.strictEqual(result.modified, true)
    })

    it('should execute after hooks', async () => {
      let hookCalled = false
      class TestPlugin extends BasePlugin {
        async afterOperation (operation, params, error, result) {
          hookCalled = true
        }
      }
      const plugin = new TestPlugin('test', {})
      await manager.registerPlugin(plugin)
      await manager.executeAfterHooks('test', {}, null, null)
      assert.strictEqual(hookCalled, true)
    })

    it('should validate operations', async () => {
      class TestPlugin extends BasePlugin {
        async validate (operation, params) {
          if (params.dangerous) {
            return { valid: false, message: 'Dangerous operation' }
          }
          return { valid: true, message: '' }
        }
      }
      const plugin = new TestPlugin('test', {})
      await manager.registerPlugin(plugin)

      const validResult = await manager.validateOperation('test', { dangerous: false })
      assert.strictEqual(validResult.valid, true)

      const invalidResult = await manager.validateOperation('test', { dangerous: true })
      assert.strictEqual(invalidResult.valid, false)
      assert.strictEqual(invalidResult.messages.length, 1)
    })

    it('should emit events', (done) => {
      manager.on('pluginRegistered', (name) => {
        assert.strictEqual(name, 'test-plugin')
        done()
      })
      const plugin = new BasePlugin('test-plugin')
      manager.registerPlugin(plugin)
    })
  })

  describe('AnthropicSkillsPlugin', () => {
    it('should create with default options', () => {
      const plugin = new AnthropicSkillsPlugin()
      assert.strictEqual(plugin.name, 'anthropic-skills')
      assert.strictEqual(plugin.validateOperations, true)
      assert.strictEqual(plugin.logOperations, true)
    })

    it('should create with custom options', () => {
      const plugin = new AnthropicSkillsPlugin({
        apiKey: 'test-key',
        logOperations: true,
        validateOperations: false
      })
      assert.strictEqual(plugin.apiKey, 'test-key')
      assert.strictEqual(plugin.logOperations, true)
      assert.strictEqual(plugin.validateOperations, false)
    })

    it('should initialize without API key', async () => {
      const plugin = new AnthropicSkillsPlugin()
      await plugin.initialize()
      assert.strictEqual(plugin.enabled, false)
    })

    it('should initialize with API key', async () => {
      const plugin = new AnthropicSkillsPlugin({ apiKey: 'test-key' })
      await plugin.initialize()
      assert.strictEqual(plugin.enabled, true)
    })

    it('should block operations on critical paths', async () => {
      const plugin = new AnthropicSkillsPlugin({ apiKey: 'test-key' })
      const validation = await plugin.validate('unlink', { filePath: '/bin/bash' })
      assert.strictEqual(validation.valid, false)
    })

    it('should allow operations on non-critical paths', async () => {
      const plugin = new AnthropicSkillsPlugin({ apiKey: 'test-key' })
      const validation = await plugin.validate('unlink', { filePath: '/tmp/test.txt' })
      assert.strictEqual(validation.valid, true)
    })

    it('should log operations when enabled', async () => {
      const plugin = new AnthropicSkillsPlugin({
        apiKey: 'test-key',
        logOperations: true
      })
      await plugin.beforeOperation('test', { filePath: '/tmp/test' })
      const log = plugin.getOperationLog()
      assert.strictEqual(log.length, 1)
      assert.strictEqual(log[0].operation, 'test')
    })

    it('should update log after operation', async () => {
      const plugin = new AnthropicSkillsPlugin({
        apiKey: 'test-key',
        logOperations: true
      })
      await plugin.beforeOperation('test', { filePath: '/tmp/test' })
      await plugin.afterOperation('test', { filePath: '/tmp/test' }, null, true)
      const log = plugin.getOperationLog()
      assert.strictEqual(log[0].status, 'success')
    })

    it('should clear operation log', async () => {
      const plugin = new AnthropicSkillsPlugin({
        apiKey: 'test-key',
        logOperations: true
      })
      await plugin.beforeOperation('test', {})
      plugin.clearOperationLog()
      assert.strictEqual(plugin.getOperationLog().length, 0)
    })

    it('should identify high-risk operations', () => {
      const plugin = new AnthropicSkillsPlugin()
      assert.strictEqual(plugin.shouldAnalyze('unlink'), true)
      assert.strictEqual(plugin.shouldAnalyze('recursiveCopy'), true)
      assert.strictEqual(plugin.shouldAnalyze('symlink'), false)
      assert.strictEqual(plugin.shouldAnalyze('makeTree'), false)
    })

    it('should build analysis prompt', () => {
      const plugin = new AnthropicSkillsPlugin()
      const prompt = plugin.buildAnalysisPrompt('unlink', { filePath: '/tmp/test' })
      assert(prompt.includes('unlink'))
      assert(prompt.includes('/tmp/test'))
      assert(prompt.includes(process.platform))
    })

    it('should return analysis without API key', async () => {
      const plugin = new AnthropicSkillsPlugin()
      const analysis = await plugin.analyzeOperation('test', {})
      assert.strictEqual(analysis.analysis, 'No API key available')
    })
  })
})
