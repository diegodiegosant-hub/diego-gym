# Diego Gym

Treinador de bolso para o treino ABC×2 (A costas/bíceps, B ombro/perna, C peito/tríceps; seg a sáb): abre no treino do dia, guia série por série, sugere a carga da próxima vez e mostra a evolução.

- **App:** React + TypeScript + Vite, instalável no celular (PWA), funciona sem sinal na academia e sincroniza depois.
- **Banco:** Supabase (login por e-mail e senha; cada usuário só vê os próprios dados via RLS). Esquema em `supabase/migrations`.
- **Deploy:** Vercel, a partir deste repositório.

## Rodar localmente

```bash
cp .env.example .env.local   # preencha URL e chave publicável do Supabase
npm install
npm run dev
```

## Variáveis de ambiente (opcionais)

O app já vem apontando para o projeto Supabase `diego-gym` (URL e chave publicável, que são públicas por natureza). Para usar outro projeto, defina:

| Nome | Valor |
| --- | --- |
| `VITE_SUPABASE_URL` | URL do projeto Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | chave publicável (`sb_publishable_…`) |

## Onde está cada coisa

- `src/data/catalog.ts`: exercícios, aparelhos, substitutos, regiões que cada um carrega e cargas iniciais.
- `src/data/plan.ts`: o plano ABC×2 com cargas de partida e descansos.
- `src/lib/coach.ts`: e1RM (Brzycki), dupla progressão, deload, estagnação, regressão, volume por músculo, dores e cartões do Coach.
- `src/lib/store.ts`: armazenamento local-first e sincronização com o Supabase.
- `src/screens/`: Hoje, Modo academia (Treinar), Plano, Evolução, Corpo.

## Regras assumidas (aguardando aprovação)

+5% de carga ao bater o topo da faixa em todas as séries (até +10% em multiarticulares de perna); −7,5% após 2 sessões abaixo do piso ou técnica ruim; estagnação = 3 sessões sem melhorar; regressão = e1RM 5% abaixo do melhor em 2 sessões; bloco de 7 semanas (2 leves, 4 de progressão, 1 de deload); dor articular 1–3 → −10%, 4–6 → troca de exercício, 7+ ou sinal de alerta → sai do treino e recomenda avaliação.

O app não diagnostica nem trata lesões.
