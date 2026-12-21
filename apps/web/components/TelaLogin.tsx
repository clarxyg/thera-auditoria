'use client';
import { Box, Heading, Text } from '@chakra-ui/react';
import { LoginForm } from './LoginForm';
import { Pagina } from './ui';

export function TelaLogin() {
  return (
    <Pagina>
      <Box bg="bg" borderWidth="1px" rounded="xl" maxW="md" mx="auto" mt={{ base: 2, md: 12 }} p={{ base: 6, md: 8 }}>
        <Heading as="h1" size="2xl" letterSpacing="-0.02em">Escolha um perfil</Heading>
        <Text color="fg.muted" mt="1" mb="6">Acesso de demonstração, sem senha. Em produção, seria o login corporativo.</Text>
        <LoginForm />
      </Box>
    </Pagina>
  );
}
