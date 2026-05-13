---
name: auto-changeset-generator
description: 自动分析 git 变更并生成 changeset 文件。通过比较 dev 与 main 分支的差异，识别需要发布的包，并根据代码变更自动生成符合规范的 changeset message。当用户提到生成 changeset、准备发布、或分析代码变更时自动使用。
---

# Auto Changeset Generator

自动分析 git 变更并生成 changeset 文件的技能。

## 前置条件

**必须满足以下条件才能执行：**

1. 当前分支必须是 `dev`
2. 工作区必须是干净的（无未提交的变更）

### 验证命令

```bash
# 检查当前分支
git branch --show-current

# 检查是否有未提交的变更
git status
```

**如果不满足条件：**

- 不在 dev 分支 → 提示用户切换到 dev 分支：`git checkout dev`
- 工作区不干净 → 提示用户先提交或暂存变更：`git add . && git commit -m "..."` 或 `git stash`

## 工作流程

### 步骤 1: 验证前置条件

**1.1 检查当前分支**

```bash
CURRENT_BRANCH=$(git branch --show-current)

if [ "$CURRENT_BRANCH" != "dev" ]; then
    echo "❌ 错误: 当前不在 dev 分支（当前在: $CURRENT_BRANCH）"
    echo "请先切换到 dev 分支: git checkout dev"
    exit 1
fi
```

**1.2 检查工作区状态**

```bash
# 检查是否有未提交的变更
if [ -n "$(git status --porcelain)" ]; then
    echo "❌ 错误: 工作区有未提交的变更"
    echo "请先提交或暂存变更:"
    echo "  git add . && git commit -m '...'"
    echo "  或 git stash"
    exit 1
fi
```

**1.3 确保 dev 和 main 分支都是最新的**

```bash
git fetch origin dev main
```

### 步骤 2: 比较 dev 与 main 分支的差异

```bash
# 获取 dev 分支相对于 main 分支的所有变更文件
git diff main..dev --name-only
```

这会显示 main 分支合并到 dev 后，dev 分支上的所有新增和修改的文件。

### 步骤 3: 获取变更文件列表

基于步骤 2 获取的 diff 结果，保存变更文件列表：

```bash
CHANGED_FILES=$(git diff main..dev --name-only)

# 检查是否有变更
if [ -z "$CHANGED_FILES" ]; then
    echo "⚠️  dev 分支与 main 分支没有差异"
    echo "可能 main 已经是最新的，或 dev 还没有新提交"
    exit 0
fi

# 显示变更文件
echo "变更文件:"
echo "$CHANGED_FILES"
```

从变更文件列表中：

1. 筛选出位于 `shared/*/` 或 `packages/*/` 目录下的文件
2. 提取包目录名（例如：`shared/meta-function/src/index.ts` → `shared/meta-function`）
3. 对每个唯一的包目录，检查其 `package.json` 是否包含：
   ```json
   "publishConfig": {
     "access": "public"
   }
   ```
4. 如果包含此配置，则该包需要发布变更

### 步骤 5: 分析每个包的变更内容

获取每个包从 main 到 dev 的完整 diff：

```bash
# 获取该包在 dev 分支上相对于 main 的所有变更
git diff main..dev -- shared/meta-function/
```

这会显示该包从 main 合并以来所有的代码变更。

### 步骤 6: 生成 changeset message

根据 diff 内容，AI 分析变更并生成 message，格式如下：

```
总结描述50字内
- 变更点1描述90字内
- 变更点2描述90字内
```

**生成规则：**

- **总结描述**：简明扼要概括本次变更的核心内容，不超过 50 字
- **变更点列表**：列出具体的变更点，每点不超过 90 字
- 重点关注：新增功能、修复 bug、API 变更、类型定义更新等
- 忽略：格式化、注释、测试文件等非核心变更

### 步骤 7: 执行 changeset 命令

对每个需要发布的包执行：

```bash
pnpm -w run changeset <package-name> -m "<生成的message>" -t patch
```

**版本类型判断：**

- `patch`: Bug 修复、小改动
- `minor`: 新增功能、向后兼容的 API 变更
- `major`: 破坏性变更、不兼容的 API 修改

默认使用 `patch`，除非明显是新增功能或破坏性变更。

## 示例

### 标准使用场景

```bash
# 1. 验证前置条件
$ git branch --show-current
dev

$ git status
On branch dev
nothing to commit, working tree clean

# 2. 获取 dev 相对于 main 的变更
$ git diff main..dev --name-only
shared/meta-function/src/index.ts
shared/meta-function/src/utils.ts
packages/core/src/helper.ts

# 3. 分析 shared/meta-function 的变更
$ git diff main..dev -- shared/meta-function/

# AI 分析后生成 message:
"优化元函数类型定义
- 增强泛型约束，提升类型推导准确性
- 添加条件类型支持复杂场景"

# 4. 执行命令:
$ pnpm -w run changeset @lexc/meta-function -m "优化元函数类型定义
- 增强泛型约束，提升类型推导准确性
- 添加条件类型支持复杂场景" -t patch

# 5. 分析 packages/core 的变更
$ git diff main..dev -- packages/core/

# AI 分析后生成 message:
"修复核心模块辅助函数
- 修正边界条件处理逻辑
- 优化错误提示信息"

# 6. 执行命令:
$ pnpm -w run changeset @lexc/core -m "修复核心模块辅助函数
- 修正边界条件处理逻辑
- 优化错误提示信息" -t patch
```

### 错误场景示例

#### 场景 A: 不在 dev 分支

```bash
$ git branch --show-current
main

# ❌ 执行 skill 会报错:
# "错误: 当前不在 dev 分支（当前在: main）"
# "请先切换到 dev 分支: git checkout dev"

# ✅ 正确做法:
$ git checkout dev
```

#### 场景 B: 工作区不干净

```bash
$ git status
On branch dev
Changes not staged for commit:
  modified:   shared/meta-function/src/index.ts

# ❌ 执行 skill 会报错:
# "错误: 工作区有未提交的变更"
# "请先提交或暂存变更"

# ✅ 正确做法:
$ git add .
$ git commit -m "feat: update meta-function"
# 或
$ git stash
```

## 注意事项

1. **只处理 public 包**：检查 `publishConfig.access === "public"`
2. **message 长度限制**：严格遵守字数限制
3. **批量处理**：如有多个包需要变更，逐个处理
4. **错误处理**：如包不存在或命令失败，报告错误并继续处理其他包
5. **验证结果**：执行完成后，确认 `.changeset/` 目录下生成了对应的文件

## 快速执行脚本

可以将整个流程封装为脚本：

```bash
#!/bin/bash
# scripts/auto-changeset.sh

set -e

# 1. 验证前置条件
echo "🔍 验证前置条件..."

# 检查当前分支
CURRENT_BRANCH=$(git branch --show-current)
if [ "$CURRENT_BRANCH" != "dev" ]; then
    echo "❌ 错误: 当前不在 dev 分支（当前在: $CURRENT_BRANCH）"
    echo "请先切换到 dev 分支: git checkout dev"
    exit 1
fi

# 检查工作区状态
if [ -n "$(git status --porcelain)" ]; then
    echo "❌ 错误: 工作区有未提交的变更"
    echo "请先提交或暂存变更:"
    echo "  git add . && git commit -m '...'"
    echo "  或 git stash"
    exit 1
fi

echo "✅ 前置条件验证通过"

# 2. 确保分支最新
echo "📥 更新分支信息..."
git fetch origin dev main

# 3. 获取 dev 相对于 main 的变更
echo "🔍 获取 dev 分支的变更..."
CHANGED_FILES=$(git diff main..dev --name-only)

if [ -z "$CHANGED_FILES" ]; then
    echo "⚠️  dev 分支与 main 分支没有差异"
    echo "可能 main 已经是最新的，或 dev 还没有新提交"
    exit 0
fi

echo ""
echo "📄 变更文件列表:"
echo "$CHANGED_FILES"
echo ""

# 4. 提取需要发布的包
# ... (实现包检测和 changeset 生成逻辑)
```

## 相关命令参考

- 查看 changeset 文件：`ls .changeset/*.md`
- 预览版本更新：`pnpm changeset version`（不要实际执行，仅用于测试）
- 发布：`pnpm changeset publish`
