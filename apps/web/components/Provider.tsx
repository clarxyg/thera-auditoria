'use client';
import '@fontsource-variable/ibm-plex-sans';
import '@fontsource-variable/source-serif-4';
import { ChakraProvider } from '@chakra-ui/react';
import type { ReactNode } from 'react';
import { sistema } from '@/lib/theme';

export function Provider({ children }: { children: ReactNode }) {
  return <ChakraProvider value={sistema}>{children}</ChakraProvider>;
}
