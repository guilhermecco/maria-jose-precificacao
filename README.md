# Maria José — Assistente Financeiro Virtual (V5)

Plataforma com **duas ferramentas por empresa**: Pedidos de Venda e Precificação. Preserva a identidade verde-petróleo/cobre, a calculadora com linhas dinâmicas e o relatório detalhado de produto.

**Infraestrutura:** site Vite na Vercel; autenticação, dados e RLS no Supabase. Backup e exportações fora do banco de dados devem ser configurados pelo responsável.

## Entregas

- Login por **empresa + usuário + senha** (sem código de empresa); acessos criados no Supabase Auth.
- Contas iniciais `maria` (admin), `thalia` e `marcos` (vendedores) após criar usuários em Supabase Auth e executar o SQL de configuração. Também há script de inicialização opcional.
- Pedidos: valores, descontos, acréscimos, pagamentos, datas, nota fiscal, status, entrega, vendedor fixo e trilha de alterações.
- Painel mensal e gráficos entre os meses, filtros por vendedor e datas, relatórios PDF e exportação em Excel .xlsx real.
- Comissão individual: vendas do período × taxa registrada no pedido. Taxa inicial **6%**, somente `maria` pode alterá-la para pedidos novos. Histórico sem vendedor não gera comissão.
- Precificação: cadastro opcional de produtos, campos ilimitados por natureza, cálculo instantâneo e relatório de toda a extensão dos dados.
- Dados históricos: `seed/pedidos_alternativa_capas.json` com 19 registros; importação via `npm run seed`.
- Cópias dos arquivos antigos na pasta `legacy-backup/` para referência/recuperação. A API antiga `/api/index` foi intencionalmente desativada para proteger a planilha. **Não use os arquivos de backup como sistema ativo.**

## Atenção

As credenciais da Vercel e do Supabase **não estão neste ZIP**. A instalação precisa ser concluída na sua própria conta. Não alteramos o site publicado nem importamos os dados no banco remoto nesta entrega.

Leia **MANUAL-IMPLANTACAO.md** antes de enviar os arquivos ao GitHub.
