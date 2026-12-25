import type { ChecklistItem, Phase } from '../../types'
import { getIndent, isThematicBreak, toLines, toPlainText } from './markdownText.ts'

const ITEM_PATTERN = /^\s*([-*+]|\d+[.)])(?:\s+|(?=\[))(.*)$/u
// Not a checkbox: `- [link](url)`, `- [text][reference]`
const CHECKBOX_PATTERN = /^\[([^\]]*)\](?![([:])\s*(.*)$/u
// `### Phase 1: Name`, `**Name**` or `Phase 1: Name` on a line of its own
const HEADING_PATTERN = /^\s*(?:#{3,6}\s*(.+)|(\*\*[^*]+\*\*:?)|(phase\s+\d+\s*[:.–—-].*))\s*$/iu
// "Phase 1.1" and "Phase 1-2" are part of the name, and so is a number too long to count with.
const PHASE_TITLE_PATTERN =
  /^(?:phase\s+(\d{1,6})(?![.–—-]?\d)\s*[:.–—-]?|\d+[.)](?=\s|$))?\s*(.*?):?$/iu
const PHASE_NAME_PATTERN = /^\s*(?:\*\*\s*)?phase\s+\d|^\s*\*\*[^*]+\*\*:?\s*$/iu
const TAG_PATTERN = /^<\/?[a-z][^>]*>$/iu
const DEFAULT_PHASE_NAME = 'Implementation'

interface ListNode extends ChecklistItem {
  indent: number
  ordered: boolean
  isHeading: boolean
  children: ListNode[]
}

const createNode = (values: Partial<ListNode> & Pick<ListNode, 'text' | 'indent'>): ListNode => ({
  completed: null,
  ordered: false,
  isHeading: false,
  children: [],
  ...values,
})

const parseItem = (line: string): ListNode | null => {
  const [, marker, content = ''] = line.match(ITEM_PATTERN) ?? []
  if (marker === undefined || isThematicBreak(line)) {
    return null
  }

  const checkbox = content.match(CHECKBOX_PATTERN)
  return createNode({
    text: (checkbox?.[2] ?? content).trim(),
    completed: checkbox ? checkbox[1]?.trim().toLowerCase() === 'x' : null,
    indent: getIndent(line),
    ordered: /^\d/u.test(marker),
  })
}

export const isCheckbox = (line: string): boolean => typeof parseItem(line)?.completed === 'boolean'

interface ParsedList {
  roots: ListNode[]
  /** Text that is neither a list item, part of one nor a heading. The app does not show it. */
  hasUnlistedText: boolean
}

/** Reads list items with their nesting. Headings are kept because they can start a phase. */
const parseNodes = (content: string): ParsedList => {
  const roots: ListNode[] = []
  let hasUnlistedText = false
  // The innermost open item and its ancestors
  let path: ListNode[] = []
  let afterBlankLine = false
  let afterCode = false

  for (const { text, inCode } of toLines(content)) {
    if (!text.trim()) {
      afterBlankLine = true
      continue
    }

    const item = inCode ? null : parseItem(text)
    if (item) {
      path = path.filter((ancestor) => item.indent >= ancestor.indent + 2)
      const siblings = path.at(-1)?.children ?? roots
      siblings.push(item)
      path.push(item)
      afterBlankLine = false
      afterCode = false
      continue
    }

    const last = path.at(-1)
    const indent = getIndent(text)
    const isNested = last !== undefined && indent > last.indent
    const [, title, boldTitle, phaseTitle] =
      (inCode || isNested ? null : text.match(HEADING_PATTERN)) ?? []
    const heading = title ?? boldTitle ?? phaseTitle

    if (heading !== undefined) {
      roots.push(createNode({ text: heading, indent, isHeading: true }))
      path = []
    } else if (isNested || (last && !afterBlankLine && !TAG_PATTERN.test(text))) {
      // Text on the line of a closing fence would keep the code block open.
      const separator = last.text === '' ? '' : inCode || afterCode ? '\n' : ' '
      last.text += `${separator}${text.trim()}`
    } else {
      path = []
      hasUnlistedText ||= !TAG_PATTERN.test(text) && !isThematicBreak(text)
    }
    afterBlankLine = false
    afterCode = inCode
  }

  return { roots, hasUnlistedText }
}

export const hasUnlistedText = (content: string): boolean => parseNodes(content).hasUnlistedText

const hasCheckbox = (node: ListNode): boolean =>
  node.completed !== null || node.children.some(hasCheckbox)

const describeNode = (node: ListNode): string =>
  [node.text, ...node.children.map((child) => `- ${describeNode(child)}`)].join('\n')

/** Nested checkboxes are items of their own, other nested points belong to the text. */
const toItems = (node: ListNode): ChecklistItem[] =>
  node.children.some(hasCheckbox)
    ? [{ text: node.text, completed: node.completed }, ...node.children.flatMap(toItems)]
    : [{ text: describeNode(node), completed: node.completed }]

export const parseChecklist = (content: string): ChecklistItem[] =>
  parseNodes(content)
    .roots.filter((node) => !node.isHeading)
    .flatMap(toItems)

export const parsePhases = (content: string): Phase[] => {
  const phases: Phase[] = []
  const { roots: nodes } = parseNodes(content)

  const startPhase = (title: string): Phase => {
    const [, number, name] = toPlainText(title).match(PHASE_TITLE_PATTERN) ?? []
    const phaseNumber = number === undefined ? (phases.at(-1)?.number ?? 0) + 1 : Number(number)
    const phase = { number: phaseNumber, name: name || `Phase ${phaseNumber}`, steps: [] }
    phases.push(phase)
    return phase
  }

  // The phase that collects the following items, and whether a heading started it.
  let current: Phase | null = null
  let isUnderHeading = false

  nodes.forEach((node, index) => {
    if (node.isHeading) {
      current = startPhase(node.text)
      isUnderHeading = true
      return
    }

    // "1. **Name**" followed by "- [ ] Step" without indentation
    const next = nodes[index + 1]
    const namesNextItems =
      node.ordered &&
      (node.completed === null || PHASE_NAME_PATTERN.test(node.text)) &&
      next !== undefined &&
      !next.ordered &&
      next.completed !== null

    // "1. [ ] **Phase 1: Name**" is a phase if the steps below have checkboxes of their own. They
    // replace its checkbox, which would otherwise count the same work twice.
    const hasSteps =
      node.completed === null
        ? node.children.length > 0
        : PHASE_NAME_PATTERN.test(node.text) && node.children.some(hasCheckbox)

    if (!isUnderHeading && (hasSteps || namesNextItems)) {
      const phase = startPhase(node.text)
      phase.steps.push(...node.children.flatMap(toItems))
      current = namesNextItems ? phase : null
      return
    }

    // Between named phases, the fallback is "Phase <number>".
    current ??= startPhase(phases.length === 0 ? DEFAULT_PHASE_NAME : '')
    current.steps.push(...toItems(node))
  })

  return phases.filter((phase) => phase.steps.length > 0)
}

export interface ChecklistSummary {
  /** Items with a checkbox. Others have no known status and do not count. */
  total: number
  completed: number
  /** `null` without any checkbox: unknown is not the same as 0 %. */
  percentage: number | null
}

export const summarizeChecklist = (items: ChecklistItem[]): ChecklistSummary => {
  const total = items.filter((item) => item.completed !== null).length
  const completed = items.filter((item) => item.completed).length
  const rounded = Math.round((completed / total) * 100)

  return {
    total,
    completed,
    // 100 % must mean that nothing is left.
    percentage: total === 0 ? null : completed < total ? Math.min(rounded, 99) : 100,
  }
}
