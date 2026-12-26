/**
 * Voseo forms the Spanish dictionary does not know. The app adds them to Hunspell in memory; the
 * dictionary files stay unmodified. Every form was checked against RLA-ES 2.9 `es`.
 *
 * No imports: `dictionaries/spelling.acceptance.test.mjs` loads this file with plain Node.
 */

/** Present tense forms rejected by the dictionary. */
const PRESENT = ['podés', 'jugás', 'andás', 'desandás', 'solés', 'moblás'];

/** Present subjunctive as voseo stresses it ("que tengás"); the dictionary has only "tengas". */
const SUBJUNCTIVE = ['tengás', 'querás', 'digás', 'hagás', 'seás', 'vayás'];

/**
 * The imperative with a pronoun ("abrazate") loses its accent, and the dictionary knows only some
 * of these. They are built from common verbs. Verbs with an irregular imperative are left out.
 */
const VERBS = `
abandonar abrazar abrir acabar acariciar acercar acompañar acordar acostar adivinar agarrar
agradecer aguantar alcanzar alejar alumbrar amar andar apagar aprender apretar arrancar
arrastrar arrojar asomar asustar atar atrever avisar ayudar bailar bajar bañar barrer beber
besar borrar brillar brindar buscar caer callar calmar cambiar caminar cansar cantar cargar
casar cenar cerrar cocinar colgar comer comenzar compartir componer comprar comprender confiar
conocer conseguir construir contar contener contestar convencer convertir correr cortar coser
creer criar cruzar cubrir cuidar cumplir curar deber decidir decir dejar demostrar derramar
derretir desandar desayunar descansar descubrir desear deshacer desnudar despedir despertar
desvelar
destruir detener devolver dibujar dirigir disfrutar divertir doblar dormir dudar elegir
empezar empujar estremecer incendiar susurrar enamorar encender encerrar encontrar enseñar ensuciar entender enterar
entregar enviar envolver equivocar escapar esconder escribir escuchar esperar estudiar evitar
explicar extrañar fijar fingir firmar fumar ganar gastar girar gozar gritar guardar guiar
hablar hacer hallar herir huir hundir imaginar insistir intentar invitar jugar juntar jurar
lamer lanzar largar lastimar lavar leer levantar limpiar llamar llegar llenar llevar llorar
lograr luchar manejar mandar mantener marcar matar mecer medir mentir meter mezclar mirar
mojar morder morir mostrar mover nadar necesitar negar nombrar notar obedecer obligar ocultar
ocupar ofrecer oír olvidar ordenar pagar parar partir pasar pasear pedir pegar peinar pelear
pensar perder perdonar perseguir pesar pintar pisar planchar plantar poner preferir preguntar
preocupar preparar presentar prestar probar prometer proponer proteger quebrar quedar quejar
quemar querer quitar rascar recibir recitar recoger reconocer recordar recorrer regalar regar
regresar reír rendir repartir repetir resistir resolver respetar respirar responder restar
retener retirar reunir revelar revisar rezar rodear rogar romper rozar sacar sacudir salir
saltar saludar salvar sanar secar seducir seguir sembrar sentar sentir señalar separar servir
soltar sonar sonreír soñar soplar soportar sorprender sostener subir sufrir sujetar sumar
sumergir suspirar tapar temer tender tener tentar terminar tirar tocar tomar torcer trabajar
traducir traer tragar traicionar tratar trazar tronar unir usar vencer vender vengar venir
verter vestir vigilar visitar vivir volar volcar volver
`;

const PRONOUNS = ['me', 'te', 'lo', 'la', 'le', 'nos', 'los', 'las', 'les'];

/** "abrazar" gives "abraza"; "oír" keeps its accent ("oí"), as in "oíme". */
function imperativeStem(verb: string): string {
  return verb.slice(0, -1);
}

export function voseoSupplement(): string[] {
  const withPronoun = VERBS.trim()
    .split(/\s+/)
    .flatMap((verb) => PRONOUNS.map((pronoun) => imperativeStem(verb) + pronoun));
  return [...PRESENT, ...SUBJUNCTIVE, ...withPronoun];
}
