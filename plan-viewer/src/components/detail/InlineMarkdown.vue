<script setup lang="ts">
import { computed } from 'vue'

import { useMarkdown, useMarkdownHtml } from '../../composables'

const props = defineProps<{
  content: string
}>()

const { render, renderInline } = useMarkdown()

// The parser puts nested points and code blocks of an item on lines of their own.
const isMultiline = computed(() => props.content.trim().includes('\n'))
const { html } = useMarkdownHtml(
  (content) => (isMultiline.value ? render(content) : renderInline(content)),
  () => props.content
)
</script>

<template>
  <!-- eslint-disable vue/no-v-html -->
  <div v-if="html && isMultiline" class="inline-markdown markdown" v-html="html" />
  <span v-else-if="html" class="inline-markdown" v-html="html" />
  <!-- eslint-enable vue/no-v-html -->
  <span v-else class="inline-markdown">{{ content }}</span>
</template>

<style scoped>
.inline-markdown {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
