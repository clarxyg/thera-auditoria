'use client';
import { Falha } from '@/components/Falha';

export default function Erro() {
  return <Falha titulo="Algo falhou ao abrir este alerta" texto="Foi um erro inesperado na aplicação. Tente de novo; se continuar, avise o suporte." repetivel voltar />;
}
