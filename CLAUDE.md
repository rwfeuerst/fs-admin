# fs-admin

Node.js native addon for performing file system operations with administrator privileges.

## Build

```sh
npm install
```

The native C++ addon is compiled via `node-gyp` during install (or via prebuilt binaries using `prebuild-install`).

## Testing

```sh
npm test
```

Tests run with `standard` (linter) + `mocha`. Tests default to `testMode = true` (no actual privilege escalation).

## Architecture

- `index.js` — Main entry point; platform-specific JS implementations
- `src/` — C++ source files (platform-specific: darwin, linux, win)
- `binding.gyp` — node-gyp build configuration
- `index.d.ts` — TypeScript declarations

## API

All methods are platform-dependent. Not all are available on every platform.

- `clearAuthorizationCache()` — macOS/Linux: clears cached admin credentials
- `createWriteStream(filePath)` — macOS/Linux: returns a writable stream to write to a file with admin privileges
- `makeTree(directoryPath, callback)` — macOS/Windows: recursively creates directories with admin privileges
- `unlink(filePath, callback)` — macOS/Windows: deletes a file or directory with admin privileges
- `symlink(target, filePath, callback)` — macOS/Windows: creates a symlink with admin privileges
- `recursiveCopy(sourcePath, destinationPath, callback)` — macOS/Windows: recursively copies a folder with admin privileges

## Platform Notes

- **macOS**: Uses `authopen` and macOS Authorization framework
- **Linux**: Uses PolicyKit (`pkexec`); only `createWriteStream` is supported
- **Windows**: Uses Windows UAC via the native binding
