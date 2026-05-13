import { execSync } from 'child_process'
import { writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

import { program } from 'commander'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const rootDir = join(__dirname, '..')
const changesetDir = join(rootDir, '.changeset')

program
  .option('-t, --type <type>', '发布模式 - patch, minor, major', 'patch')
  .requiredOption('-m, --message <message>', '变更信息(必填)')
  .helpOption('-h, --help', '显示帮助信息')
  .argument('<name>', '包名称')
  .action((name, options) => {
    changeset(name, options)
  })

program.parse()

function changeset(name, options) {
  const { type, message } = options

  // 1. 验证包存在
  validatePackage(name)

  // 2. 验证发布类型
  validateType(type)

  // 3. 生成变更文件名：使用时间戳格式
  const timestamp = getTimestamp()
  const filename = `${name.replace('@', '').replace('/', '-')}-${timestamp}.md`
  const filepath = join(changesetDir, filename)

  // 4. 创建变更文件内容
  const content = generateChangesetContent(name, type, message)

  // 5. 写入文件
  writeFileSync(filepath, content, 'utf-8')

  console.log(`✅ 成功创建变更集: .changeset/${filename}`)
}

/**
 * 验证包是否存在于 workspace 中
 */
function validatePackage(packageName) {
  try {
    // 使用 pnpm list 检查包是否存在
    execSync(`pnpm list --filter "${packageName}" --depth -1 --fail-if-no-match`, {
      cwd: rootDir,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'ignore'], // 忽略 stderr
    })
  } catch {
    console.error(`❌ 错误: 找不到包 "${packageName}"`)
    process.exit(1)
  }
}

/**
 * 验证发布类型
 */
function validateType(type) {
  const validTypes = ['patch', 'minor', 'major']
  if (!validTypes.includes(type)) {
    console.error(`❌ 错误: 无效的发布类型 "${type}"`)
    console.error(`有效的类型: ${validTypes.join(', ')}`)
    process.exit(1)
  }
}

/**
 * 获取时间戳字符串 YYMMDDHHmmss
 */
function getTimestamp() {
  const now = new Date()
  const year = now.getFullYear().toString().slice(-2)
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const hours = String(now.getHours()).padStart(2, '0')
  const minutes = String(now.getMinutes()).padStart(2, '0')
  const seconds = String(now.getSeconds()).padStart(2, '0')
  return `${year}${month}${day}${hours}${minutes}${seconds}`
}

/**
 * 生成变更集文件内容
 */
function generateChangesetContent(packageName, type, message) {
  return `---
'${packageName}': ${type}
---

${message}
`
}
