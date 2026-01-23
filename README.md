# fs-admin

[![Build Status](https://travis-ci.org/atom/fs-admin.svg?branch=master)](https://travis-ci.org/atom/fs-admin)
[![Build status](https://ci.appveyor.com/api/projects/status/5c5gpb9idn1xcw1y/branch/master?svg=true)](https://ci.appveyor.com/project/Atom/fs-admin/branch/master)

Perform file system operations with administrator privileges.

## Installing

```sh
npm install fs-admin
```

## Packaging (Linux only)

This library uses [PolicyKit](https://wiki.archlinux.org/index.php/Polkit) to escalate privileges when calling `createWriteStream(path)` on Linux. In particular, it will invoke `pkexec dd of=path` to stream the desired bytes into the specified location.

### PolicyKit

Not all Linux distros may include PolicyKit as part of their standard installation. As such, it is recommended to make it an explicit dependency of your application package. The following is an example Debian control file that requires `policykit-1` to be installed as part of `my-application`:

```
Package: my-application
Version: 1.0.0
Depends: policykit-1
```

### Policies

When using this library as part of a Linux application, you may want to install a [Policy](https://wiki.archlinux.org/index.php/PolicyKit#Actions) as well. Although not mandatory, policy files allow customizing the behavior of `pkexec` by e.g., displaying a custom password prompt or retaining admin privileges for a short period of time:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE policyconfig PUBLIC
 "-//freedesktop//DTD PolicyKit Policy Configuration 1.0//EN"
 "http://www.freedesktop.org/standards/PolicyKit/1.0/policyconfig.dtd">
<policyconfig>
  <vendor>Your Application Name</vendor>
  <action id="my-application.pkexec.dd">
    <description gettext-domain="my-application">Admin privileges required</description>
    <message gettext-domain="my-application">Please enter your password to save this file</message>
    <annotate key="org.freedesktop.policykit.exec.path">/bin/dd</annotate>
    <annotate key="org.freedesktop.policykit.exec.allow_gui">true</annotate>
    <defaults>
      <allow_any>auth_admin_keep</allow_any>
      <allow_inactive>auth_admin_keep</allow_inactive>
      <allow_active>auth_admin_keep</allow_active>
    </defaults>
  </action>
</policyconfig>
```

Policy files should be installed in `/usr/share/polkit-1/actions` as part of your application's installation script.

For more information, you can find a complete example of requiring PolicyKit and distributing policy files in the [Atom repository](https://github.com/atom/atom/pull/19412).

## Plugin System

fs-admin now includes a plugin system that allows you to extend its functionality with custom plugins. The plugin system provides hooks for operation validation, pre/post operation callbacks, and more.

### Built-in Plugins

#### Anthropic Skills Plugin

An AI-powered plugin that provides intelligent file operation assistance using Anthropic's Claude API.

**Features:**
- AI-powered risk assessment for file operations
- Smart validation against critical system paths
- Operation logging and audit trails
- AI-generated insights from operation history

**Quick Start:**

```javascript
const fsAdmin = require('fs-admin')
const AnthropicSkillsPlugin = require('./plugins/anthropic-skills')

// Initialize the plugin
const plugin = new AnthropicSkillsPlugin({
  apiKey: process.env.ANTHROPIC_API_KEY,
  logOperations: true,
  validateOperations: true
})

// Register the plugin
await fsAdmin.plugins.registerPlugin(plugin)

// Use fs-admin normally - the plugin will automatically:
// - Validate operations
// - Log activities
// - Analyze high-risk operations
```

See [plugins/anthropic-skills/README.md](plugins/anthropic-skills/README.md) for detailed documentation.

### Creating Custom Plugins

You can create your own plugins by extending the `BasePlugin` class:

```javascript
const BasePlugin = require('fs-admin/lib/base-plugin')

class MyCustomPlugin extends BasePlugin {
  constructor(options) {
    super('my-plugin', options)
  }

  async initialize() {
    // Plugin initialization code
  }

  async beforeOperation(operation, params) {
    // Called before each operation
    // Return modified params or null
    console.log(`About to execute: ${operation}`)
    return null
  }

  async afterOperation(operation, params, error, result) {
    // Called after each operation
    console.log(`Completed: ${operation}`)
  }

  async validate(operation, params) {
    // Validate the operation
    // Return {valid: boolean, message: string}
    return { valid: true, message: '' }
  }

  async cleanup() {
    // Cleanup when plugin is unloaded
  }
}

module.exports = MyCustomPlugin
```

### Plugin API

- `fsAdmin.plugins.registerPlugin(plugin)` - Register a plugin instance
- `fsAdmin.plugins.unregisterPlugin(name)` - Unregister a plugin by name
- `fsAdmin.plugins.getPlugin(name)` - Get a plugin by name
- `fsAdmin.plugins.getAllPlugins()` - Get all registered plugins
- `fsAdmin.plugins.validateOperation(operation, params)` - Validate an operation
- `fsAdmin.plugins.executeBeforeHooks(operation, params)` - Execute before hooks
- `fsAdmin.plugins.executeAfterHooks(operation, params, error, result)` - Execute after hooks

### Examples

See the [examples/plugin-example.js](examples/plugin-example.js) file for a complete working example.
