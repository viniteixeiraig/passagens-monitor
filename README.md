# Monitor de Passagens

Dashboard para acompanhar tarifas de ida e volta entre Florianópolis (FLN) e São Paulo/Congonhas (CGH).

## Configuração

- React + Vite
- Supabase (Postgres + Edge Functions)
- Vercel

Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (ou publishable key) no ambiente antes de conectar dados reais.

A coleta de preços depende de credenciais de um provedor de voos. Nenhum preço fictício é exibido como resultado real.
