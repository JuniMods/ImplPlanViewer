<script setup lang="ts">
import { useMarkdown, useMarkdownHtml } from '../../composables'

const props = defineProps<{
  content: string
}>()

const { renderInline } = useMarkdown()
const { html } = useMarkdownHtml(renderInline, () => props.content)
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <span v-if="html" class="inline-markdown" v-html="html" />
  <span v-else class="inline-markdown">{{ content }}</span>
</template>

<style scoped>
.inline-markdown {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
