import * as d3 from 'd3'

import type { GraphNode } from '../../types'
import { GraphNodeType, ScopeAreaChangeType, isGraphNode } from '../../types'

export const NODE_RADIUS_RANGE = [10, 40] as const

const DEFAULT_NODE_COLOR = 'var(--color-text-muted)'

const validateNodes = (nodes: GraphNode[]): void => {
  for (const node of nodes) {
    if (!isGraphNode(node)) {
      throw new TypeError('Invalid graph node payload')
    }
  }
}

export const scaleNodeRadii = (nodes: GraphNode[]): GraphNode[] => {
  validateNodes(nodes)

  const maxMentions = nodes.reduce((max, node) => Math.max(max, node.mentions), 1)
  const radiusScale = d3
    .scaleSqrt<number, number>()
    .domain([1, maxMentions])
    .range([...NODE_RADIUS_RANGE])

  return nodes.map((node) => ({
    ...node,
    radius: maxMentions === 1 ? NODE_RADIUS_RANGE[0] : radiusScale(node.mentions),
  }))
}

export const getNodeFill = (node: GraphNode): string => {
  if (node.type === GraphNodeType.PLAN) {
    return 'var(--color-primary)'
  }

  if (node.changeType === ScopeAreaChangeType.ADD) {
    return 'var(--color-success)'
  }

  if (node.changeType === ScopeAreaChangeType.MODIFY) {
    return 'var(--color-warning)'
  }

  if (node.changeType === ScopeAreaChangeType.REMOVE) {
    return 'var(--color-error)'
  }

  return DEFAULT_NODE_COLOR
}

export interface RenderNodesConfig {
  container: d3.Selection<SVGSVGElement | SVGGElement, unknown, null, undefined>
  nodes: GraphNode[]
}

export const renderNodes = ({
  container,
  nodes,
}: RenderNodesConfig): d3.Selection<SVGCircleElement, GraphNode, SVGGElement, unknown> =>
  container
    .append('g')
    .attr('stroke', 'var(--color-surface-inset)')
    .attr('stroke-width', 1.5)
    .selectAll<SVGCircleElement, GraphNode>('circle')
    .data(nodes)
    .join('circle')
    .attr('r', (node: GraphNode) => node.radius)
    .attr('fill', (node: GraphNode) => getNodeFill(node))
