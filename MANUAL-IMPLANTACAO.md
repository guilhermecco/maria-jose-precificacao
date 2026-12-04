# MANUAL COMPLETO — MARIA JOSÉ V5

**Objetivo:** atualizar o mesmo site Vercel/GitHub já publicado, acrescentando Pedidos de Venda, usuários, comissões e relatórios, sem criar outro domínio. A calculadora integrada de precificação foi reconstruída para funcionar com Supabase. O código antigo fica guardado em `legacy-backup`.

**Endereços para abrir:**
- GitHub atual: https://github.com/guilhermecco/maria-jose-precificacao
- Vercel: https://vercel.com/dashboard
- Supabase: https://supabase.com/dashboard
- Site: https://mariajosefinancas.vercel.app ou o domínio que você configurou na Vercel.

## Antes de começar: preserve o sistema atual

1. No GitHub, faça download de um ZIP do estado atual ou crie uma tag/branch `backup-antes-v5` ANTES de substituir arquivos. Assim poderá voltar à versão anterior.
2. Abra o Google Sheets que guarda os produtos antigos e faça **Arquivo > Fazer download > Microsoft Excel (.xlsx)**. Guarde também uma cópia no Drive. Não apague a planilha antiga.
3. Não altere as variáveis antigas `GOOGLE_*` até confirmar se os produtos precisarão ser migrados.
4. Não reutilize as senhas simples anteriormente informadas no chat. Crie **senhas novas e individuais**, com pelo menos 12 caracteres. Não coloque senhas em nenhum arquivo do GitHub nem as envie no chat.

## ETAPA 1 — Criar projeto Supabase e tabelas

1. Abra https://supabase.com/dashboard e clique **New project**.
2. Nome sugerido: `maria-jose-financeiro`; escolha uma senha forte de banco, região adequada e crie o projeto.
3. No menu lateral, abra **SQL Editor > New query**.
4. No ZIP, abra `supabase/schema.sql`, copie **todo** o conteúdo, cole no SQL Editor e clique **Run**.
5. Confirme que não há mensagem de erro. Isso cria empresas, usuários, vínculos, pedidos, comissões, precificações e histórico de alterações, além das políticas de segurança.
6. Execute o SQL **somente em um projeto Supabase novo**, pois este script cria políticas sem verificação de duplicidade.

Não edite as políticas manualmente. A RLS precisa estar ativa em todas essas tabelas antes do primeiro acesso.

## ETAPA 2 — Cadastrar os três usuários iniciais

Abra https://supabase.com/dashboard e selecione o projeto > **Authentication > Users > Add User**. Crie três usuários por email/senha e confirme o e-mail pela opção do painel (o texto dessa opção pode variar):

| Usuário na tela | Email interno a criar no Supabase | Permissão |
|---|---|---|
| maria | `maria@usuarios.mariajose.app` | Administradora |
| thalia | `thalia@usuarios.mariajose.app` | Vendedora |
| marcos | `marcos@usuarios.mariajose.app` | Vendedor |

**Esses emails internos são identificadores técnicos, não caixas postais reais.** A recuperação de senha será feita pela administradora dentro do aplicativo.

Para cada uma das três contas, escolha uma senha nova e diferente (não a senha de exemplo da conversa), longa e exclusiva.

Depois volte ao **SQL Editor > New query**, copie `supabase/configurar-usuarios.sql`, cole e execute. Ao final, a consulta deverá mostrar os três nomes de usuário com `maria` marcada como `is_admin = true`.

O procedimento também cadastra a empresa **ALTERNATIVA CAPAS** e vincula os três usuários a ela.

## ETAPA 3 — Importar os pedidos históricos

Ainda no **SQL Editor**, copie e execute `supabase/importar-historico.sql`.

A última consulta deve mostrar exatamente:

| Conferência | Esperado |
|---|---:|
| Pedidos | **19** |
| Bruto | **R$ 36.039,64** |
| Descontos | **R$ 583,76** |
| Líquido | **R$ 35.455,88** |

Esses valores foram confrontados com o arquivo `PEDIDOS DE FATURAMENTO EM ANDAMENTO.xlsx` enviado. O SQL usa `ON CONFLICT DO NOTHING`: repetir não duplicará nem sobrescreverá pedidos existentes. Todos os pedidos históricos têm vendedor **não identificado**, pois a planilha original não traz esse dado. Portanto, **não geram comissão até a administradora atribuir um vendedor**, em uma edição deliberada. Os rótulos originais `PRD`, `ETR` e `PDT` permanecem guardados no campo de origem, sem interpretação presumida.

## ETAPA 4 — Atualizar o GitHub existente

1. Abra https://github.com/guilhermecco/maria-jose-precificacao
2. Faça um backup do projeto atual, conforme a preparação.
3. Extraia o ZIP `MariaJose_Plataforma_V5.zip`.
4. Envie todos os arquivos e pastas da **raiz do ZIP** para a raiz do repositório, preservando diretórios como `src/`, `api/`, `supabase/` e `static/`.
5. **Atenção especial:** o antigo `public/index.html` ainda pode existir no repositório. A nova versão usa `vite.config.js` com `publicDir: 'static'`, para que o arquivo antigo não seja copiado como página inicial. Mesmo assim, é recomendável remover a antiga pasta `public/` do GitHub após o backup.
6. O novo `api/index.js` deve substituir o antigo: ele desativa intencionalmente a API pública de Google Sheets que não tinha login; ela não pode continuar disponível aos clientes.
7. Clique em **Commit changes**. O GitHub acionará a Vercel vinculada.

Não altere o domínio nem crie novo projeto na Vercel. **O mesmo site será atualizado.**

## ETAPA 5 — Configurar a Vercel

1. Abra https://vercel.com/dashboard e selecione o projeto Maria José existente.
2. Acesse **Settings > Environment Variables**.
3. No Supabase, abra **Project Settings > API** (ou a seção de chaves de API, dependendo da interface).
4. Configure estas quatro variáveis na Vercel:

| Variável | Valor |
|---|---|
| `VITE_SUPABASE_URL` | URL HTTPS do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Chave `publishable` (`sb_publishable_...`) ou `anon` pública |
| `SUPABASE_URL` | A mesma URL HTTPS do projeto |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave **secret** (`sb_secret_...`) ou `service_role`; **somente Vercel**, nunca no GitHub |

As variáveis `VITE_*` são públicas no código gerado, por isso use apenas a chave publicável. A chave secret ignora RLS e deve ficar EXCLUSIVAMENTE no servidor da Vercel.

5. Em **Build & Deployment**, escolha Framework **Vite**. Build Command `npm run build`, Output Directory `dist`, Root Directory `./`.
6. Inicie um **Redeploy** do último commit ou faça um novo commit, para que a construção use as novas variáveis.
7. Abra o mesmo domínio que já utilizava.

## ETAPA 6 — Primeiros testes operacionais

1. Entre com **Empresa: ALTERNATIVA CAPAS**, **Usuário: maria**, senha nova que você criou no Supabase.
2. A tela seguinte deverá apresentar **Pedidos de Venda** e **Precificação**.
3. Entre em **Pedidos de Venda**. Confira a listagem; selecione novembro e dezembro de 2026 para visualizar os 19 pedidos.
4. Abra um pedido histórico. Somente o perfil Maria poderá atribuir o vendedor. Faça a atribuição apenas se tiver certeza da autoria real.
5. Entre em **Relatórios**, selecione o mês e use o filtro de vendedor. Confira os gráficos comparativos entre os meses.
6. Entre em **Minhas Comissões**, verifique que o relatório é exclusivo do usuário logado.
7. No perfil Maria, abra **Administração**, confirme a taxa **6%** e teste o cadastro de um usuário fictício. O módulo permite criar usuários, vinculá-los à empresa, bloquear e redefinir senhas.
8. Faça logout e entre como `thalia`. Confirme que ela pode visualizar vendas gerais, mas **não** consegue alterar vendedor, taxa de comissão ou consultar o relatório de comissões dos outros.
9. Cadastre um pedido de teste, saia do navegador e volte. O pedido deve permanecer salvo. Cancele o pedido de teste depois: não apague registros financeiros no banco.
10. Teste um produto na calculadora, salve, atualize a página e confira que ele continua na lista.

### Relatórios e arquivos Excel

- **Relatórios:** filtre por mês ou intervalo de datas e vendedor; o gráfico compara os meses cadastrados.
- **Gerar relatório PDF:** abre uma página imprimível; use **Imprimir > Salvar como PDF**.
- **Exportar Excel (.xlsx):** gera arquivo real Excel com os pedidos filtrados.
- **Backup completo em Excel (só Maria):** na administração, inclui pedidos, produtos, comissões e auditoria da empresa. Esse arquivo pode ser guardado fora do Supabase.
- Exportar um `.xlsx` não é um backup completo do banco (por exemplo, não copia credenciais do Supabase Auth); preserve também dumps SQL periódicos.

## ETAPA 7 — Migrar produtos antigos da planilha Google (opcional)

A parte de precificação foi integrada à nova plataforma, mas **a migração dos produtos já cadastrados no Google Sheets não é automática**. A planilha original deve permanecer intacta.

Há um script adicional `scripts/migrate-pricing.mjs` para quem executar o projeto com Node localmente e fornecer, **somente no terminal local**, as variáveis privadas `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_SHEET_ID` e `GOOGLE_SERVICE_ACCOUNT_JSON`.

Se não tiver familiaridade com esse processo, primeiro publique a nova versão e mantenha o Google Sheets antigo como arquivo de segurança. Não apague os produtos antigos até termos conferido a migração.

## ETAPA 8 — Garantir a segurança e a recuperação

1. Ative MFA na conta que administra o Supabase e a Vercel.
2. Não compartilhe a chave secreta do Supabase com funcionários. Não dê acesso de editor do projeto Supabase aos vendedores.
3. Ative as cópias de segurança disponíveis no plano Supabase contratado. **No plano Free, não dependa de backup automático**: faça exportações regulares com Supabase CLI `db dump` / `pg_dump`, guardando cópias em outro local. Veja https://supabase.com/docs/guides/platform/backups.
4. Defina rotina de backup fora do Supabase, por exemplo diária ou semanal conforme volume de vendas; execute periodicamente um teste real de restauração em ambiente separado.
5. Não edite a coluna vendedor diretamente por SQL, salvo correção administrativa controlada, pois isso pula as verificações de interface.
6. Enquanto não houver teste de restauração e permissão, não coloque dados financeiros críticos em produção.

## Solução de problemas

- **Usuário ou senha inválidos:** confira os emails técnicos criados e se a opção de confirmar email foi utilizada no Supabase Auth.
- **Empresa sem acesso:** execute `configurar-usuarios.sql` e confira `company_members`.
- **Erro 403 ao editar vendedor:** correto para Thalia/Marcos. Apenas Maria pode alterar vendedor.
- **Pedido não salvo:** abra **Vercel > Logs** e o Supabase > Logs. Confirme RLS, a empresa selecionada e as variáveis.
- **Página antiga após deploy:** confira que a Vercel está compilando o projeto com **Vite**, Output `dist`, e que o arquivo antigo `public/index.html` foi removido do GitHub. Faça atualização forçada do navegador.
- **Erro 500 na exportação Excel:** confirme `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` e os logs da função `/api/export`.
- **19 pedidos não aparecem:** confira empresa ALTERNATIVA CAPAS, filtro de mês e a consulta final do SQL de importação.

## Observações técnicas e limites

- Cada venda fica vinculada ao autor autenticado. O banco impede que vendedores alterem o vendedor. O histórico de alterações registra as mudanças em pedidos e precificações.
- A comissão usa 6% por padrão e é congelada para cada pedido novo, podendo a administradora alterar a taxa **de novos pedidos**. Vendas históricas sem vendedor ficam fora das comissões até atribuição.
- Pedidos cancelados não entram nos totais de vendas/comissões. Valores recebidos são informados no próprio pedido.
- A interface permite gráficos comparativos por mês; filtros de venda e comissão usam mês, com seleção de vendedor nos relatórios gerais.
- A exportação de Excel limita a 10.000 registros por consulta, e a tela a 5.000 pedidos por empresa. Para crescer além disso, será preciso paginação.
- Não foi realizada publicação na sua conta ou teste integrado no seu Supabase; o código foi inspecionado e as fórmulas foram testadas localmente, mas você deve executar todos os testes acima antes de disponibilizar a usuários reais.
