// Preloaded into a script. Reports how long the script kept the processor busy, on file descriptor 3.
const fs = require('node:fs')

process.on('exit', () => {
  const { user, system } = process.cpuUsage()
  fs.writeSync(3, String((user + system) / 1000))
})
