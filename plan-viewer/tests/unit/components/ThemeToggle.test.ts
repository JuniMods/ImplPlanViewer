import { createPinia } from 'pinia'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'

import ThemeToggle from '../../../src/components/common/ThemeToggle.vue'
import { useThemeStore } from '../../../src/stores'
import { ThemeMode } from '../../../src/types'

const renderToggle = async (mode?: ThemeMode | 'unexpected'): Promise<string> => {
  const pinia = createPinia()
  const root = defineComponent({
    components: { ThemeToggle },
    setup() {
      if (mode) {
        const themeStore = useThemeStore()
        if (mode === 'unexpected') {
          themeStore.mode = mode as ThemeMode
        } else {
          themeStore.setMode(mode)
        }
      }
    },
    template: '<ThemeToggle />',
  })

  const app = createSSRApp(root)
  app.use(pinia)
  return renderToString(app)
}

const getIcon = (html: string): string | undefined => /<path d="([^"]+)"/u.exec(html)?.[1]

describe('ThemeToggle', () => {
  it('renders a different icon per mode with matching label and tooltip', async () => {
    const lightHtml = await renderToggle(ThemeMode.LIGHT)
    const darkHtml = await renderToggle(ThemeMode.DARK)

    expect(getIcon(lightHtml)).not.toBe(getIcon(darkHtml))
    expect(lightHtml).toContain('aria-label="Switch theme (current: light)"')
    expect(lightHtml).toContain('title="Switch theme (current: light)"')
    expect(darkHtml).toContain('aria-label="Switch theme (current: dark)"')
    expect(darkHtml).toContain('title="Switch theme (current: dark)"')
  })

  it('falls back to system presentation for unexpected mode values', async () => {
    const html = await renderToggle('unexpected')

    expect(getIcon(html)).toBe(getIcon(await renderToggle(ThemeMode.SYSTEM)))
    expect(html).toContain('Switch theme (current: system)')
  })
})
