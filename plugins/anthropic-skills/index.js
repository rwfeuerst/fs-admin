const BasePlugin = require('../../lib/base-plugin')

/**
 * Anthropic Skills Plugin for fs-admin
 * Provides AI-powered file operation assistance using Anthropic's Claude API
 */
class AnthropicSkillsPlugin extends BasePlugin {
  constructor (options = {}) {
    super('anthropic-skills', options)

    this.apiKey = options.apiKey || process.env.ANTHROPIC_API_KEY
    this.model = options.model || 'claude-3-5-sonnet-20241022'
    this.apiUrl = options.apiUrl || 'https://api.anthropic.com/v1/messages'
    this.validateOperations = options.validateOperations !== false
    this.suggestAlternatives = options.suggestAlternatives !== false
    this.logOperations = options.logOperations !== false
    this.operationLog = []
  }

  async initialize () {
    if (!this.apiKey) {
      console.warn('[anthropic-skills] No API key provided. Plugin will run in limited mode.')
      this.enabled = false
    }
  }

  /**
   * Analyze a file operation using Claude AI
   * @param {string} operation - The operation name
   * @param {Object} params - Operation parameters
   * @returns {Object} AI analysis result
   */
  async analyzeOperation (operation, params) {
    if (!this.apiKey) {
      return { analysis: 'No API key available', suggestions: [] }
    }

    const prompt = this.buildAnalysisPrompt(operation, params)

    try {
      const response = await this.callClaudeAPI(prompt)
      return this.parseAnalysisResponse(response)
    } catch (error) {
      console.error('[anthropic-skills] Failed to analyze operation:', error.message)
      return { analysis: 'Analysis failed', suggestions: [], error: error.message }
    }
  }

  /**
   * Build a prompt for Claude to analyze the operation
   */
  buildAnalysisPrompt (operation, params) {
    const context = {
      operation,
      params,
      platform: process.platform,
      timestamp: new Date().toISOString()
    }

    return `You are analyzing a privileged file system operation. Provide a brief security and safety analysis.

Operation: ${operation}
Parameters: ${JSON.stringify(params, null, 2)}
Platform: ${process.platform}

Please provide:
1. A brief risk assessment (1-2 sentences)
2. Any potential issues or warnings
3. Alternative approaches if safer options exist

Keep your response concise and focused on actionable insights.`
  }

  /**
   * Call Claude API
   */
  async callClaudeAPI (prompt) {
    const https = require('https')
    const url = require('url')

    const requestBody = JSON.stringify({
      model: this.model,
      max_tokens: 1024,
      messages: [{
        role: 'user',
        content: prompt
      }]
    })

    const parsedUrl = url.parse(this.apiUrl)

    return new Promise((resolve, reject) => {
      const options = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || 443,
        path: parsedUrl.path,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Length': Buffer.byteLength(requestBody)
        }
      }

      const req = https.request(options, (res) => {
        let data = ''

        res.on('data', (chunk) => {
          data += chunk
        })

        res.on('end', () => {
          if (res.statusCode === 200) {
            try {
              const response = JSON.parse(data)
              resolve(response.content[0].text)
            } catch (error) {
              reject(new Error(`Failed to parse API response: ${error.message}`))
            }
          } else {
            reject(new Error(`API request failed with status ${res.statusCode}: ${data}`))
          }
        })
      })

      req.on('error', (error) => {
        reject(error)
      })

      req.write(requestBody)
      req.end()
    })
  }

  /**
   * Parse Claude's analysis response
   */
  parseAnalysisResponse (response) {
    return {
      analysis: response,
      timestamp: new Date().toISOString()
    }
  }

  /**
   * Validate operation using AI-powered analysis
   */
  async validate (operation, params) {
    if (!this.validateOperations || !this.apiKey) {
      return { valid: true, message: '' }
    }

    // Basic validation rules
    const validationRules = this.getValidationRules(operation, params)

    for (const rule of validationRules) {
      if (!rule.check(params)) {
        return { valid: false, message: rule.message }
      }
    }

    return { valid: true, message: '' }
  }

  /**
   * Get validation rules for an operation
   */
  getValidationRules (operation, params) {
    const rules = []

    // Prevent operations on critical system paths
    if (operation === 'unlink' || operation === 'recursiveCopy') {
      rules.push({
        check: (p) => {
          const criticalPaths = [
            { path: '/', exact: true },
            { path: '/bin', exact: false },
            { path: '/usr', exact: false },
            { path: '/etc', exact: false },
            { path: '/System', exact: false },
            { path: 'C:\\Windows', exact: false },
            { path: 'C:\\Program Files', exact: false }
          ]
          const target = p.filePath || p.destinationPath || p.directoryPath
          if (!target) return true

          // Normalize path separators for comparison
          const normalizedTarget = target.replace(/\\/g, '/')

          return !criticalPaths.some(critical => {
            const normalizedCritical = critical.path.replace(/\\/g, '/')
            if (critical.exact) {
              return normalizedTarget === normalizedCritical
            } else {
              // Check if target is within the critical directory
              return normalizedTarget === normalizedCritical ||
                     normalizedTarget.startsWith(normalizedCritical + '/')
            }
          })
        },
        message: 'Operation targets a critical system path and may be dangerous'
      })
    }

    return rules
  }

  /**
   * Before operation hook
   */
  async beforeOperation (operation, params) {
    if (this.logOperations) {
      this.operationLog.push({
        operation,
        params,
        timestamp: new Date().toISOString(),
        status: 'pending'
      })
    }

    // Optionally analyze high-risk operations
    if (this.shouldAnalyze(operation)) {
      const analysis = await this.analyzeOperation(operation, params)
      if (analysis.analysis) {
        console.log(`[anthropic-skills] AI Analysis: ${analysis.analysis}`)
      }
    }

    return null
  }

  /**
   * After operation hook
   */
  async afterOperation (operation, params, error, result) {
    if (this.logOperations && this.operationLog.length > 0) {
      const lastLog = this.operationLog[this.operationLog.length - 1]
      if (lastLog.operation === operation) {
        lastLog.status = error ? 'failed' : 'success'
        lastLog.error = error ? error.message : null
        lastLog.completedAt = new Date().toISOString()
      }
    }
  }

  /**
   * Determine if an operation should be analyzed
   */
  shouldAnalyze (operation) {
    // Only analyze high-risk operations to avoid excessive API calls
    const highRiskOps = ['unlink', 'recursiveCopy']
    return highRiskOps.includes(operation)
  }

  /**
   * Get operation log
   */
  getOperationLog () {
    return [...this.operationLog]
  }

  /**
   * Clear operation log
   */
  clearOperationLog () {
    this.operationLog = []
  }

  /**
   * Generate insights from operation history
   */
  async generateInsights () {
    if (!this.apiKey || this.operationLog.length === 0) {
      return 'No data available for insights'
    }

    const prompt = `Analyze this history of file system operations and provide insights about patterns, potential issues, or recommendations:

${JSON.stringify(this.operationLog, null, 2)}

Provide a brief summary (2-3 sentences) focusing on the most important observations.`

    try {
      const insights = await this.callClaudeAPI(prompt)
      return insights
    } catch (error) {
      return `Failed to generate insights: ${error.message}`
    }
  }

  async cleanup () {
    if (this.logOperations) {
      console.log(`[anthropic-skills] Logged ${this.operationLog.length} operations`)
    }
  }
}

module.exports = AnthropicSkillsPlugin
