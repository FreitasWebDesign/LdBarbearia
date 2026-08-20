# Verificação de integração da agenda

Esta verificação deve ser executada apenas em um projeto Supabase isolado (local,
branch de teste ou staging), nunca no projeto de produção `hlpokkslirkoprlbzpfn`.
Primeiro aplique a migration incremental `20260818000100_booking_runtime.sql` e
crie um usuário de teste em `auth.users` com/sem `admin_profiles` ativo conforme
o cenário. Não use service-role key no navegador.

## Cenários obrigatórios

| # | Ação | Resultado esperado |
| --- | --- | --- |
| 1 | Fazer `SELECT` anônimo em `services` | Somente serviços com `active = true` são retornados. |
| 2 | Chamar `get_available_dates` e `get_available_slots` com serviço ativo | Datas e slots pertencem a períodos de `business_hours`. |
| 3 | Chamar `create_public_appointment` com slot retornado | Uma reserva `confirmed`, código `LD-…`, token e `appointment_items` snapshot são criados. |
| 4 | Consultar os slots novamente | O intervalo reservado não é retornado. |
| 5 | Executar duas chamadas concorrentes para o mesmo slot | Exatamente uma cria reserva; a outra recebe conflito `23P01`. |
| 6 | Inserir `schedule_blocks` como admin | O período bloqueado deixa de aparecer; bloqueio sobre reserva ativa falha. |
| 7 | Consultar data fechada/fora de expediente/passada | Nenhum slot é retornado. |
| 8 | Reservar serviço com duração + buffer perto do próximo compromisso | Só aparecem slots que comportam todo o intervalo. |
| 9 | Acessar `/admin` sem cookie válido | Redireciona para `/admin/login`. |
| 10 | Entrar com Auth sem `admin_profiles.active` | Não renderiza páginas nem dados administrativos. |
| 11 | Entrar como perfil `owner` ou `admin` ativo | A reserva criada aparece na agenda. |
| 12 | Mudar reserva para `cancelled` | O slot volta a aparecer; `confirmed`/`checked_in` continuam bloqueando. |

## Evidências a capturar

Para cada cenário, registre a resposta HTTP/RPC, o papel usado (`anon`, usuário
sem perfil ou admin) e a consulta de disponibilidade antes/depois. Em cenários
5 e 6, confirme que a exceção PostgreSQL usa `23P01` e que não há duas linhas
`confirmed` para o mesmo intervalo.
