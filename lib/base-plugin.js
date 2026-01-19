/**
 * Base Plugin class that all fs-admin plugins should extend
 */
class BasePlugin {
  constructor (name, options = {}) {
    this.name = name
    this.options = options
    this.enabled = options.enabled !== false
  }

  /**
   * Initialize the plugin
   * Called when the plugin is loaded
   */
  async initialize () {
    // Override in subclass
  }

  /**
   * Hook called before any file operation
   * @param {string} operation - The operation name (e.g., 'unlink', 'symlink')
   * @param {Object} params - Operation parameters
   * @returns {Object|null} Modified parameters or null to proceed unchanged
   */
  async beforeOperation (operation, params) {
    return null
  }

  /**
   * Hook called after any file operation
   * @param {string} operation - The operation name
   * @param {Object} params - Operation parameters
   * @param {Error|null} error - Error if operation failed
   * @param {*} result - Operation result if successful
   */
  async afterOperation (operation, params, error, result) {
    // Override in subclass
  }

  /**
   * Validate an operation before execution
   * @param {string} operation - The operation name
   * @param {Object} params - Operation parameters
   * @returns {Object} {valid: boolean, message: string}
   */
  async validate (operation, params) {
    return { valid: true, message: '' }
  }

  /**
   * Cleanup hook called when plugin is unloaded
   */
  async cleanup () {
    // Override in subclass
  }
}

module.exports = BasePlugin
