<script setup lang="ts">
const GITHUB_REPO_URL = 'https://github.com/JuniMods/ImplPlanViewer'
const GITHUB_ORG_URL = 'https://github.com/JuniMods'
const currentYear = new Date().getFullYear()
</script>

<template>
  <div class="app-footer" data-testid="app-footer">
    <small class="app-footer__tagline">Built for AI-assisted development workflows</small>

    <div class="app-footer__meta">
      <span>© {{ currentYear }} JuniMods</span>
      <span aria-hidden="true">•</span>
      <a :href="GITHUB_REPO_URL" target="_blank" rel="noreferrer noopener">Repository</a>
      <span aria-hidden="true">•</span>
      <a :href="GITHUB_ORG_URL" target="_blank" rel="noreferrer noopener">JuniMods</a>
    </div>
  </div>
</template>

<style scoped>
.app-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-2) var(--space-3);
  align-items: center;
  padding: var(--space-4) var(--space-6);
  background: var(--color-surface);
  border-top: 1px solid var(--color-border);
  font-size: var(--text-body-small);
  line-height: var(--line-height-body-small);
}

.app-footer__tagline {
  font-size: inherit;
}

.app-footer__meta {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text-secondary);
}

.app-footer__meta a:hover {
  text-decoration: underline;
}
</style>
