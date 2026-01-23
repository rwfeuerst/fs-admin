const fs = require('fs')
const path = require('path')
const EventEmitter = require('events')

/**
 * Plugin Manager for fs-admin
 * Handles loading, initialization, and lifecycle of plugins
 */
class PluginManager extends EventEmitter {
  constructor () {
    super()
    this.plugins = new Map()
    this.hooks = {
      beforeOperation: [],
      afterOperation: [],
      validate: []
    }
  }

  /**
   * Register a plugin instance
   * @param {BasePlugin} plugin - Plugin instance to register
   */
  async registerPlugin (plugin) {
    if (this.plugins.has(plugin.name)) {
      throw new Error(`Plugin '${plugin.name}' is already registered`)
    }

    if (!plugin.enabled) {
      return
    }

    try {
      await plugin.initialize()
      this.plugins.set(plugin.name, plugin)
      this.emit('pluginRegistered', plugin.name)
    } catch (error) {
      this.emit('pluginError', plugin.name, error)
      throw new Error(`Failed to initialize plugin '${plugin.name}': ${error.message}`)
    }
  }

  /**
   * Load plugins from a directory
   * @param {string} pluginsDir - Directory containing plugins
   */
  async loadPluginsFromDirectory (pluginsDir) {
    if (!fs.existsSync(pluginsDir)) {
      return
    }

    const entries = fs.readdirSync(pluginsDir, { withFileTypes: true })

    for (const entry of entries) {
      if (!entry.isDirectory()) continue

      const pluginPath = path.join(pluginsDir, entry.name)
      const indexPath = path.join(pluginPath, 'index.js')

      if (fs.existsSync(indexPath)) {
        try {
          const PluginClass = require(indexPath)
          const plugin = new PluginClass()
          await this.registerPlugin(plugin)
        } catch (error) {
          this.emit('pluginError', entry.name, error)
        }
      }
    }
  }

  /**
   * Unregister a plugin
   * @param {string} pluginName - Name of the plugin to unregister
   */
  async unregisterPlugin (pluginName) {
    const plugin = this.plugins.get(pluginName)
    if (!plugin) return

    await plugin.cleanup()
    this.plugins.delete(pluginName)
    this.emit('pluginUnregistered', pluginName)
  }

  /**
   * Execute beforeOperation hooks for all plugins
   * @param {string} operation - Operation name
   * @param {Object} params - Operation parameters
   * @returns {Object} Modified parameters
   */
  async executeBeforeHooks (operation, params) {
    let modifiedParams = { ...params }

    for (const [name, plugin] of this.plugins) {
      try {
        const result = await plugin.beforeOperation(operation, modifiedParams)
        if (result) {
          modifiedParams = { ...modifiedParams, ...result }
        }
      } catch (error) {
        this.emit('hookError', name, 'beforeOperation', error)
      }
    }

    return modifiedParams
  }

  /**
   * Execute afterOperation hooks for all plugins
   * @param {string} operation - Operation name
   * @param {Object} params - Operation parameters
   * @param {Error|null} error - Error if any
   * @param {*} result - Operation result
   */
  async executeAfterHooks (operation, params, error, result) {
    for (const [name, plugin] of this.plugins) {
      try {
        await plugin.afterOperation(operation, params, error, result)
      } catch (err) {
        this.emit('hookError', name, 'afterOperation', err)
      }
    }
  }

  /**
   * Validate an operation using all plugins
   * @param {string} operation - Operation name
   * @param {Object} params - Operation parameters
   * @returns {Object} {valid: boolean, messages: string[]}
   */
  async validateOperation (operation, params) {
    const messages = []
    let valid = true

    for (const [name, plugin] of this.plugins) {
      try {
        const validation = await plugin.validate(operation, params)
        if (!validation.valid) {
          valid = false
          messages.push(`[${name}] ${validation.message}`)
        }
      } catch (error) {
        this.emit('hookError', name, 'validate', error)
      }
    }

    return { valid, messages }
  }

  /**
   * Get a plugin by name
   * @param {string} name - Plugin name
   * @returns {BasePlugin|undefined}
   */
  getPlugin (name) {
    return this.plugins.get(name)
  }

  /**
   * Get all registered plugins
   * @returns {Array<BasePlugin>}
   */
  getAllPlugins () {
    return Array.from(this.plugins.values())
  }

  /**
   * Cleanup all plugins
   */
  async cleanup () {
    for (const [name, plugin] of this.plugins) {
      try {
        await plugin.cleanup()
      } catch (error) {
        this.emit('hookError', name, 'cleanup', error)
      }
    }
    this.plugins.clear()
  }
}

module.exports = PluginManager
