# Fase 4 — prompt para o Lovable aplicar o banco

As telas de Viagens e Financeiro já estão no repositório. Falta só criar a
estrutura no banco. Cole o texto abaixo no chat do Lovable:

```
Contagens atuais para conferência: confira contatos, clientes, fretes, transportadores, motoristas, veiculos, profiles e user_roles e me mostre os números antes de começar.

Aplique no banco o SQL do arquivo docs/fase4/fase4_viagens_financeiro.sql (Fase 4: viagens, viagem_eventos, despesas_viagem, contas_receber, contas_pagar, regras e RLS). Crie a migration pelo seu fluxo normal, com o conteúdo desse arquivo, sem mudar a lógica. Ele é aditivo: a única alteração em objeto existente é ampliar o CHECK de documentos.entidade_tipo para aceitar 'viagem'.

- Se alguma instrução for recusada (como aconteceu com storage.buckets na Fase 3), me mostre a mensagem e aplique o restante sem alterar regras.
- Depois, regenere os tipos do Supabase.
- Confirme que as contagens continuam iguais.
- Teste com um frete de teste: criar viagem, avançar status até "Entregue" (o frete deve ir para Concluído), registrar uma ocorrência e uma despesa, gerar a cobrança, lançar o pagamento, aprovar e tentar registrar o pagamento sem comprovante (deve ser recusado). Tente lançar um segundo pagamento para a mesma viagem (deve ser recusado).
- Apague só os registros de teste criados agora e me mostre o resultado.
```
