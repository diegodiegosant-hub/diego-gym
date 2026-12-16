// Catálogo de exercícios. Cargas iniciais vêm do plano antigo da academia (08/12/2026).
// Remada alta e tríceps na paralela ficam fora de propósito: nunca entram nem como substitutos.

export type Group =
  | 'Peito'
  | 'Costas'
  | 'Ombro'
  | 'Bíceps'
  | 'Tríceps'
  | 'Quadríceps'
  | 'Posterior/Glúteo'
  | 'Panturrilha'
  | 'Abdômen'

export type Focus = 'peito_superior' | 'ombro_lateral'

export type Region =
  | 'ombro'
  | 'cotovelo'
  | 'punho'
  | 'lombar'
  | 'quadril'
  | 'joelho'
  | 'tornozelo'

export interface Exercise {
  id: string
  name: string
  group: Group
  focus?: Focus
  equipment: string
  kind: 'composto' | 'isolado'
  /** menor salto de carga disponível no aparelho (kg) */
  increment: number
  /** carga por halter (true) ou total (false) */
  perDumbbell?: boolean
  /** carga anotada por lado (anilhas em cada lado) */
  perSide?: boolean
  unilateral?: boolean
  /** medido em segundos (prancha) */
  timed?: boolean
  bodyweight?: boolean
  /** multiarticular de perna: pode subir até 10% */
  legCompound?: boolean
  regions: Region[]
  subs: string[]
  startKg: number
  cue?: string
}

const E = (e: Exercise) => e

export const EXERCISES: Record<string, Exercise> = Object.fromEntries(
  [
    // ---------- Peito ----------
    E({ id: 'supino_incl_halter', name: 'Supino inclinado com halteres (30°)', group: 'Peito', focus: 'peito_superior', equipment: 'Banco inclinado 30° + halteres', kind: 'composto', increment: 2, perDumbbell: true, regions: ['ombro'], subs: ['supino_incl_art', 'supino_reto_halter'], startKg: 12, cue: 'Banco a 30°, escápulas presas, desça até alongar o peito.' }),
    E({ id: 'supino_incl_art', perSide: true, name: 'Supino inclinado articulado', group: 'Peito', focus: 'peito_superior', equipment: 'Máquina articulada inclinada', kind: 'composto', increment: 2.5, regions: ['ombro'], subs: ['supino_incl_halter', 'supino_reto_art'], startKg: 10 }),
    E({ id: 'supino_reto_art', perSide: true, name: 'Supino reto articulado', group: 'Peito', equipment: 'Máquina articulada reta', kind: 'composto', increment: 2.5, regions: ['ombro', 'cotovelo'], subs: ['supino_reto_halter', 'peck_deck'], startKg: 23 }),
    E({ id: 'supino_reto_halter', name: 'Supino reto com halteres', group: 'Peito', equipment: 'Banco reto + halteres', kind: 'composto', increment: 2, perDumbbell: true, regions: ['ombro'], subs: ['supino_reto_art'], startKg: 14 }),
    E({ id: 'peck_deck', name: 'Peck deck (voador)', group: 'Peito', equipment: 'Máquina voador', kind: 'isolado', increment: 5, regions: ['ombro'], subs: ['crucifixo_halter'], startKg: 35 }),
    E({ id: 'crucifixo_halter', name: 'Crucifixo com halteres', group: 'Peito', equipment: 'Banco reto + halteres', kind: 'isolado', increment: 2, perDumbbell: true, regions: ['ombro'], subs: ['peck_deck'], startKg: 8 }),
    // ---------- Costas ----------
    E({ id: 'puxador_aberto', name: 'Puxador frente aberto', group: 'Costas', equipment: 'Polia alta (pulldown)', kind: 'composto', increment: 5, regions: ['ombro', 'cotovelo'], subs: ['puxador_supinado', 'puxador_triangulo'], startKg: 35 }),
    E({ id: 'puxador_supinado', name: 'Puxador supinado', group: 'Costas', equipment: 'Polia alta, pegada supinada', kind: 'composto', increment: 5, regions: ['ombro', 'cotovelo'], subs: ['puxador_aberto', 'puxador_triangulo'], startKg: 30 }),
    E({ id: 'puxador_triangulo', name: 'Puxador com triângulo', group: 'Costas', equipment: 'Polia alta + triângulo', kind: 'composto', increment: 5, regions: ['ombro'], subs: ['puxador_aberto'], startKg: 35 }),
    E({ id: 'remada_baixa_tri', name: 'Remada baixa com triângulo', group: 'Costas', equipment: 'Polia baixa + triângulo', kind: 'composto', increment: 5, regions: ['lombar'], subs: ['remada_uni_halter', 'remada_maquina'], startKg: 45 }),
    E({ id: 'remada_uni_halter', name: 'Remada unilateral com halter', group: 'Costas', equipment: 'Banco reto + halter', kind: 'composto', increment: 2, perDumbbell: true, unilateral: true, regions: ['lombar'], subs: ['remada_baixa_tri', 'remada_maquina'], startKg: 20 }),
    E({ id: 'remada_maquina', name: 'Remada articulada', group: 'Costas', equipment: 'Máquina de remada com apoio no peito', kind: 'composto', increment: 5, regions: [], subs: ['remada_baixa_tri'], startKg: 30 }),
    // ---------- Ombro ----------
    E({ id: 'elev_lat_halter', name: 'Elevação lateral com halteres', group: 'Ombro', focus: 'ombro_lateral', equipment: 'Halteres', kind: 'isolado', increment: 1, perDumbbell: true, regions: ['ombro'], subs: ['elev_lat_polia'], startKg: 7, cue: 'Cotovelo levemente dobrado, suba até a linha do ombro.' }),
    E({ id: 'elev_lat_polia', name: 'Elevação lateral unilateral na polia', group: 'Ombro', focus: 'ombro_lateral', equipment: 'Polia baixa', kind: 'isolado', increment: 2.5, unilateral: true, regions: ['ombro'], subs: ['elev_lat_halter'], startKg: 5 }),
    E({ id: 'face_pull', name: 'Face pull', group: 'Ombro', equipment: 'Polia alta + corda', kind: 'isolado', increment: 2.5, regions: ['ombro'], subs: ['crucifixo_inverso'], startKg: 15 }),
    E({ id: 'crucifixo_inverso', name: 'Crucifixo inverso', group: 'Ombro', equipment: 'Peck deck invertido', kind: 'isolado', increment: 2.5, regions: ['ombro'], subs: ['face_pull'], startKg: 20 }),
    E({ id: 'desenv_halter', name: 'Desenvolvimento com halteres sentado', group: 'Ombro', equipment: 'Banco com encosto + halteres', kind: 'composto', increment: 2, perDumbbell: true, regions: ['ombro', 'cotovelo'], subs: ['desenv_maquina'], startKg: 10 }),
    E({ id: 'desenv_maquina', name: 'Desenvolvimento na máquina', group: 'Ombro', equipment: 'Máquina de desenvolvimento', kind: 'composto', increment: 5, regions: ['ombro'], subs: ['desenv_halter'], startKg: 20 }),
    // ---------- Bíceps ----------
    E({ id: 'rosca_scott', name: 'Rosca Scott com barra W', group: 'Bíceps', equipment: 'Banco Scott + barra W', kind: 'isolado', increment: 2, regions: ['cotovelo'], subs: ['rosca_alternada', 'rosca_martelo'], startKg: 20 }),
    E({ id: 'rosca_martelo', name: 'Rosca martelo', group: 'Bíceps', equipment: 'Halteres', kind: 'isolado', increment: 2, perDumbbell: true, regions: ['cotovelo', 'punho'], subs: ['rosca_alternada', 'rosca_scott'], startKg: 8 }),
    E({ id: 'rosca_alternada', name: 'Rosca alternada', group: 'Bíceps', equipment: 'Halteres', kind: 'isolado', increment: 2, perDumbbell: true, regions: ['cotovelo'], subs: ['rosca_scott', 'rosca_martelo'], startKg: 7 }),
    // ---------- Tríceps ----------
    E({ id: 'pulley_corda', name: 'Tríceps corda na polia alta', group: 'Tríceps', equipment: 'Polia alta + corda', kind: 'isolado', increment: 2.5, regions: ['cotovelo'], subs: ['triceps_barra_polia', 'testa_w'], startKg: 10 }),
    E({ id: 'testa_w', name: 'Tríceps testa com barra W', group: 'Tríceps', equipment: 'Banco reto + barra W', kind: 'isolado', increment: 2, regions: ['cotovelo', 'ombro'], subs: ['pulley_corda', 'triceps_barra_polia'], startKg: 10 }),
    E({ id: 'triceps_frances_corda', name: 'Tríceps francês na polia com corda', group: 'Tríceps', equipment: 'Polia baixa + corda, de costas para a polia', kind: 'isolado', increment: 2.5, regions: ['cotovelo', 'ombro'], subs: ['testa_w', 'pulley_corda'], startKg: 0, cue: 'Cotovelos apontando para frente, alongue bem atrás da cabeça.' }),
    E({ id: 'triceps_barra_polia', name: 'Tríceps pulley com barra', group: 'Tríceps', equipment: 'Polia alta + barra reta', kind: 'isolado', increment: 2.5, regions: ['cotovelo', 'punho'], subs: ['pulley_corda'], startKg: 15 }),
    // ---------- Quadríceps ----------
    E({ id: 'hack', perSide: true, name: 'Agachamento hack', group: 'Quadríceps', equipment: 'Máquina hack', kind: 'composto', increment: 2.5, legCompound: true, regions: ['joelho', 'lombar'], subs: ['leg_press', 'agach_smith'], startKg: 20, cue: 'Pés no meio da plataforma, desça controlando 2–3 s.' }),
    E({ id: 'leg_press', perSide: true, name: 'Leg press 45°', group: 'Quadríceps', equipment: 'Leg press 45°', kind: 'composto', increment: 5, legCompound: true, regions: ['joelho', 'quadril'], subs: ['hack'], startKg: 40 }),
    E({ id: 'agach_smith', name: 'Agachamento no Smith', group: 'Quadríceps', equipment: 'Smith', kind: 'composto', increment: 5, legCompound: true, regions: ['joelho', 'lombar'], subs: ['leg_press'], startKg: 20 }),
    E({ id: 'extensora', name: 'Cadeira extensora', group: 'Quadríceps', equipment: 'Cadeira extensora', kind: 'isolado', increment: 5, regions: ['joelho'], subs: ['leg_press'], startKg: 40 }),
    E({ id: 'bulgaro', name: 'Agachamento búlgaro com halteres', group: 'Quadríceps', equipment: 'Banco + halteres', kind: 'composto', increment: 2, perDumbbell: true, unilateral: true, regions: ['joelho', 'quadril'], subs: ['leg_press'], startKg: 6 }),
    // ---------- Posterior / Glúteo ----------
    E({ id: 'stiff_halter', name: 'Stiff com halteres', group: 'Posterior/Glúteo', equipment: 'Halteres', kind: 'composto', increment: 2, perDumbbell: true, regions: ['lombar'], subs: ['mesa_flexora', 'elevacao_pelvica'], startKg: 14 }),
    E({ id: 'mesa_flexora', name: 'Mesa flexora', group: 'Posterior/Glúteo', equipment: 'Mesa flexora', kind: 'isolado', increment: 5, regions: ['joelho'], subs: ['cadeira_flexora'], startKg: 35 }),
    E({ id: 'cadeira_flexora', name: 'Cadeira flexora', group: 'Posterior/Glúteo', equipment: 'Cadeira flexora', kind: 'isolado', increment: 5, regions: ['joelho'], subs: ['mesa_flexora'], startKg: 50 }),
    E({ id: 'elevacao_pelvica', name: 'Elevação pélvica', group: 'Posterior/Glúteo', equipment: 'Banco + barra ou máquina', kind: 'composto', increment: 5, regions: ['quadril', 'lombar'], subs: ['stiff_halter'], startKg: 40 }),
    // ---------- Panturrilha ----------
    E({ id: 'pant_pe', name: 'Panturrilha em pé', group: 'Panturrilha', equipment: 'Máquina de panturrilha em pé', kind: 'isolado', increment: 5, regions: ['tornozelo'], subs: ['pant_sentado', 'pant_leg'], startKg: 40 }),
    E({ id: 'pant_sentado', name: 'Panturrilha sentado', group: 'Panturrilha', equipment: 'Máquina de panturrilha sentado', kind: 'isolado', increment: 5, regions: ['tornozelo'], subs: ['pant_pe', 'pant_leg'], startKg: 30 }),
    E({ id: 'pant_leg', name: 'Panturrilha no leg press', group: 'Panturrilha', equipment: 'Leg press 45°', kind: 'isolado', increment: 10, regions: ['tornozelo'], subs: ['pant_pe'], startKg: 60 }),
    // ---------- Abdômen ----------
    E({ id: 'prancha', name: 'Prancha', group: 'Abdômen', equipment: 'Peso corporal', kind: 'isolado', increment: 0, timed: true, bodyweight: true, regions: ['lombar'], subs: ['abd_polia'], startKg: 0 }),
    E({ id: 'abd_polia', name: 'Abdominal na polia', group: 'Abdômen', equipment: 'Polia alta + corda', kind: 'isolado', increment: 2.5, regions: ['lombar'], subs: ['prancha'], startKg: 20 }),
  ].map((e) => [e.id, e]),
)

export const GROUPS: Group[] = [
  'Peito',
  'Costas',
  'Ombro',
  'Bíceps',
  'Tríceps',
  'Quadríceps',
  'Posterior/Glúteo',
  'Panturrilha',
  'Abdômen',
]

export const FOCUS_LABEL: Record<Focus, string> = {
  peito_superior: 'Peito superior',
  ombro_lateral: 'Ombro lateral',
}

export const REGION_LABEL: Record<Region, string> = {
  ombro: 'Ombro',
  cotovelo: 'Cotovelo',
  punho: 'Punho',
  lombar: 'Lombar',
  quadril: 'Quadril',
  joelho: 'Joelho',
  tornozelo: 'Tornozelo',
}

export const BLOCKED_NAMES = ['Remada alta', 'Tríceps na paralela']

export function ex(id: string): Exercise {
  return (
    EXERCISES[id] ?? {
      id,
      name: id,
      group: 'Peito',
      equipment: '',
      kind: 'isolado',
      increment: 2.5,
      regions: [],
      subs: [],
      startKg: 0,
    }
  )
}
