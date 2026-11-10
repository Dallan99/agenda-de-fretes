# Fase 4 — situação do banco

**Já aplicado em 10/11/2026** pelo SQL editor do Lovable Cloud (Mais → Database → Manage → SQL editor),
com o conteúdo de `fase4_viagens_financeiro.sql`, numa única transação.

Conferência feita na hora:
- Contagens iguais antes e depois: contatos 761, clientes 1, fretes 1, profiles 3, user_roles 3, histórico 5.
- 5 tabelas novas, 18 políticas de acesso e 9 gatilhos criados.
- Teste com dados simulados (desfeito no final, nada gravado): viagem herda dados do frete; frete vai
  para Contratado e depois Concluído; linha do tempo registrada; segundo pagamento da mesma viagem,
  pagamento sem aprovação, pagamento sem comprovante e alteração de pagamento já pago foram recusados;
  usuário sem perfil não cria viagem nem enxerga o financeiro.

## Quando houver créditos no Lovable

Para manter o histórico de migrations do Lovable em dia (sem reaplicar nada), cole no chat dele:

```
As tabelas da Fase 4 (viagens, viagem_eventos, despesas_viagem, contas_receber, contas_pagar) e a função tem_papel JÁ EXISTEM no banco: foram aplicadas manualmente pelo SQL editor com o conteúdo de docs/fase4/fase4_viagens_financeiro.sql. NÃO execute esse SQL de novo.

Apenas: 1) registre essa estrutura no seu histórico de migrations/snapshot do projeto, sem rodá-la; 2) regenere src/integrations/supabase/types.ts para incluir as novas tabelas. Confirme que nenhum dado foi alterado.
```
