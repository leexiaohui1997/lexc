---
name: auto-changeset-generator
description: 自动分析 git 变更并生成 changeset 文件。通过比较最近 release tag 或 main 分支的差异，识别需要发布的包，并根据代码变更自动生成符合规范的 changeset message。当用户提到生成 changeset、准备发布、或分析代码变更时自动使用。
---

# Auto Changeset Generator

自动分析 git 变更并生成 changeset 文件的技能。

## 工作流程

### 步骤 1: 查找最近的 release tag

```bash
# 列出所有 changeset-release- 前缀的 tag
git tag -l 'changeset-release-*' | sort
```

从输出中找出日期最近的一个 tag（格式：`changeset-release-YYMMDDHHmmss`）。

### 步骤 2: 确定 diff 策略

**情况 A：如果找到最近的 tag**

比较 main 分支 HEAD 与该 tag 的差异：

```bash
DIFF_TARGET="changeset-release-260514050000"  # 替换为实际的最近 tag
git diff $DIFF_TARGET..HEAD --name-only
```

这会显示自上次发布以来 main 分支上的所有变更。

**情况 B：如果没有找到任何 tag**

这是首次发布，需要分析 main 分支的所有历史提交，找出所有变更过的文件：

```bash
# 获取 main 分支上所有提交涉及的文件（去重）
git log --pretty=format: --name-only | sort -u | grep -v '^$'
```

或者更简单的方式，直接检查当前工作区相对于初始状态的变更：

```bash
# 如果仓库刚初始化，检查所有 tracked 文件
git ls-files
```

**推荐做法**：对于无 tag 的情况，通常意味着这是项目的首次发布准备，应该：

1. 检查当前是否有未提交的变更：`git status`
2. 如果有暂存的变更，使用：`git diff --cached --name-only`
3. 如果没有暂存变更，提示用户先提交代码或指定一个起始点

### 步骤 3: 获取变更文件列表

根据步骤 2 确定的策略执行相应的命令：

**有 tag 时：**

```bash
git diff $DIFF_TARGET..HEAD --name-only
```

**无 tag 时（首次发布）：**

```bash
# 选项 1: 查看暂存区的变更
git diff --cached --name-only

# 选项 2: 查看工作区的变更（包括未暂存的）
git diff HEAD --name-only

# 选项 3: 查看所有 tracked 文件（适用于全新项目）
git ls-files
```

根据实际情况选择最合适的方式获取变更文件列表。

### 步骤 4: 识别需要发布的包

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

对每个需要发布的包：

**有 tag 时：**

```bash
# 获取该包自上次发布以来的所有变更
git diff $DIFF_TARGET..HEAD -- shared/meta-function/
```

**无 tag 时（首次发布）：**

```bash
# 查看该包的所有当前文件（因为是首次发布，所有文件都是新的）
git ls-files shared/meta-function/

# 或者如果有暂存的变更
git diff --cached -- shared/meta-function/
```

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

### 示例 1: 有 tag 的情况（常规发布）

```bash
# 1. 找到最近的 tag
$ git tag -l 'changeset-release-*' | sort
changeset-release-260510080000
changeset-release-260514050000

# 2. 比较 main HEAD 与最近 tag 的差异
$ git diff changeset-release-260514050000..HEAD --name-only
shared/meta-function/src/index.ts
shared/meta-function/src/utils.ts

# 3. 检测到 shared/meta-function 需要发布
$ git diff changeset-release-260514050000..HEAD -- shared/meta-function/

# AI 分析后生成 message:
"优化元函数类型定义
- 增强泛型约束，提升类型推导准确性
- 添加条件类型支持复杂场景"

# 4. 执行命令:
pnpm -w run changeset @lexc/meta-function -m "优化元函数类型定义
- 增强泛型约束，提升类型推导准确性
- 添加条件类型支持复杂场景" -t patch
```

### 示例 2: 无 tag 的情况（首次发布）

```bash
# 1. 没有找到任何 changeset-release- tag
$ git tag -l 'changeset-release-*'
(空输出)

# 2. 检查当前工作区状态
$ git status
On branch main
Changes to be committed:
  modified:   shared/meta-function/src/index.ts
  new file:   shared/meta-function/src/utils.ts

# 3. 获取暂存区的变更文件
$ git diff --cached --name-only
shared/meta-function/src/index.ts
shared/meta-function/src/utils.ts

# 4. 检测到 shared/meta-function 需要发布
# 查看所有相关文件（首次发布，所有文件都是新内容）
$ git ls-files shared/meta-function/
shared/meta-function/package.json
shared/meta-function/src/index.ts
shared/meta-function/src/utils.ts

# 5. AI 分析代码内容后生成 message:
"初始化 meta-function 包
- 提供基础元函数工具集
- 支持泛型类型推导和转换"

# 6. 执行命令:
pnpm -w run changeset @lexc/meta-function -m "初始化 meta-function 包
- 提供基础元函数工具集
- 支持泛型类型推导和转换" -t minor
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

# 1. 查找最近的 tag
LATEST_TAG=$(git tag -l 'changeset-release-*' | sort | tail -n 1)

# 2. 确定 diff 策略
if [ -z "$LATEST_TAG" ]; then
    echo "⚠️  未找到 release tag，使用首次发布模式"

    # 检查是否有暂存的变更
    STAGED_FILES=$(git diff --cached --name-only 2>/dev/null || echo "")

    if [ -n "$STAGED_FILES" ]; then
        echo "检测到暂存区的变更"
        CHANGED_FILES="$STAGED_FILES"
    else
        # 查看所有 tracked 文件
        echo "查看当前所有 tracked 文件"
        CHANGED_FILES=$(git ls-files)
    fi
else
    echo "📌 使用 tag: $LATEST_TAG"
    DIFF_TARGET="$LATEST_TAG"

    # 比较 main HEAD 与 tag 的差异
    echo "获取自上次发布以来的变更..."
    CHANGED_FILES=$(git diff $DIFF_TARGET..HEAD --name-only)
fi

echo ""
echo "变更文件列表:"
echo "$CHANGED_FILES"
echo ""

# 3. 提取需要发布的包
# ... (实现包检测和 changeset 生成逻辑)
```

## 相关命令参考

- 查看 changeset 文件：`ls .changeset/*.md`
- 预览版本更新：`pnpm changeset version`（不要实际执行，仅用于测试）
- 发布：`pnpm changeset publish`
