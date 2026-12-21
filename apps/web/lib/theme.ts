import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react';

// Sans para o que o sistema calculou (números tabulares); serif para o que é documento (cláusula, minuta).
const config = defineConfig({
  globalCss: { body: { bg: '#f4f5f7', color: '#1b2430', fontFeatureSettings: '"tnum" 1' } },
  theme: {
    tokens: {
      fonts: {
        body: { value: "'IBM Plex Sans Variable', system-ui, sans-serif" },
        heading: { value: "'IBM Plex Sans Variable', system-ui, sans-serif" },
        serif: { value: "'Source Serif 4 Variable', Georgia, serif" },
      },
    },
  },
});

export const sistema = createSystem(defaultConfig, config);
