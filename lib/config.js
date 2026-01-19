/**
 * Configuration system for fs-admin plugins
 */

const fs = require('fs')
const path = require('path')

class Config {
  constructor () {
    this.settings = {
      plugins: {
        enabled: true,
        autoLoad: false,
        directory: path.join(__dirname, '..', 'plugins')
      }
    }
  }

  /**
   * Load configuration from a file
   * @param {string} configPath - Path to config file (JSON)
   */
  loadFromFile (configPath) {
    if (!fs.existsSync(configPath)) {
      return false
    }

    try {
      const data = fs.readFileSync(configPath, 'utf8')
      const config = JSON.parse(data)
      this.merge(config)
      return true
    } catch (error) {
      console.error(`Failed to load config from ${configPath}:`, error.message)
      return false
    }
  }

  /**
   * Load configuration from environment variables
   */
  loadFromEnv () {
    if (process.env.FS_ADMIN_PLUGINS_ENABLED !== undefined) {
      this.settings.plugins.enabled = process.env.FS_ADMIN_PLUGINS_ENABLED === 'true'
    }

    if (process.env.FS_ADMIN_PLUGINS_AUTOLOAD !== undefined) {
      this.settings.plugins.autoLoad = process.env.FS_ADMIN_PLUGINS_AUTOLOAD === 'true'
    }

    if (process.env.FS_ADMIN_PLUGINS_DIR) {
      this.settings.plugins.directory = process.env.FS_ADMIN_PLUGINS_DIR
    }
  }

  /**
   * Merge configuration object
   */
  merge (config) {
    if (config.plugins) {
      Object.assign(this.settings.plugins, config.plugins)
    }
  }

  /**
   * Get a configuration value
   */
  get (key) {
    const parts = key.split('.')
    let value = this.settings

    for (const part of parts) {
      value = value[part]
      if (value === undefined) break
    }

    return value
  }

  /**
   * Set a configuration value
   */
  set (key, value) {
    const parts = key.split('.')
    let obj = this.settings

    for (let i = 0; i < parts.length - 1; i++) {
      if (!obj[parts[i]]) obj[parts[i]] = {}
      obj = obj[parts[i]]
    }

    obj[parts[parts.length - 1]] = value
  }
}

module.exports = new Config()
