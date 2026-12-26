/**
 * Tuteo imperatives with pronouns ("escúchalo", "regálamelo"), most of which the Spanish
 * dictionary does not know. The app adds them to Hunspell in memory, like the voseo forms; the
 * dictionary files stay unmodified.
 *
 * No imports: `dictionaries/spelling.acceptance.test.mjs` loads this file with plain Node.
 */

/**
 * The imperative of common verbs, written with the accent it takes once a pronoun follows. They
 * are listed, not conjugated, so stem changes ("recuérda") can not produce a wrong word. Verbs
 * with a one-syllable or otherwise irregular imperative ("di", "haz", "pon") are left out.
 */
const STEMS = `
abandóna abráza ábre acába acarícia acérca acompáña acuérda acuésta adivína agárra agradéce
aguánta alcánza aléja alúmbra áma ánda apága aprénde apriéta arránca arrástra arrója asóma asústa
áta atréve avísa ayúda báila bája báña bárre bébe bésa bórra brílla brínda búsca cáe cálla cálma
cámbia camína cánsa cánta cárga cása céna ciérra cocína cuélga cóme comiénza compárte cómpra
comprénde confía conóce consígue constrúye cuénta contésta convénce conviérte córre córta cóse
crée cría crúza cúbre cuída cúmple cúra débe decíde déja demuéstra derráma derríte desánda
desayúna descánsa descúbre deséa desnúda desvéla estreméce incéndia susúrra despíde despiérta destrúye devuélve dibúja diríge
disfrúta diviérte dóbla duérme dúda elíge empiéza empúja enamóra enciénde enciérra encuéntra
enséña ensúcia entiénde entéra entréga envía envuélve equivóca escápa escónde escríbe escúcha
espéra estúdia evíta explíca extráña fíja fínge fírma fúma gána gásta gíra góza gríta guárda guía
hábla hálla hiére húye húnde imagína insíste inténta invíta juéga júnta júra láme lánza lárga
lastíma láva lée levánta límpia lláma lléga lléna lléva llóra lógra lúcha manéja mánda márca máta
méce míde miénte méte mézcla míra mója muérde muére muéstra muéve náda necesíta niéga nómbra
nóta obedéce oblíga ocúlta ocúpa ofréce óye olvída ordéna pága pára párte pása paséa píde péga
péina peléa piénsa piérde perdóna persígue pésa pínta písa pláncha plánta prefiére pregúnta
preocúpa prepára presénta présta pruéba prométe protége quiébra quéda quéja quéma quiére quíta
rásca recíbe recíta recóge reconóce recuérda recórre regála riéga regrésa ríe rínde repárte
repíte resíste resuélve respéta respíra respónde résta retíra reúne revéla revísa réza rodéa
ruéga rómpe róza sáca sacúde sálta salúda sálva sána séca sedúce sígue siémbra siénta siénte
señála sepára sírve suélta suéna sonríe suéña sópla sopórta sorprénde súbe súfre sujéta súma
sumérge suspíra tápa téme tiénde tiénta termína tíra tóca tóma tuérce trabája tradúce tráe trága
traicióna tráta tráza truéna úne úsa vénce vénde vénga viérte víste vigíla visíta víve vuéla
vuélca vuélve
`;

const PRONOUNS = ['me', 'te', 'lo', 'la', 'le', 'nos', 'los', 'las', 'les'];
/** Two pronouns: who it is for, then what ("dá-me-lo"). */
const PAIRS = ['me', 'te', 'nos', 'se'].flatMap((first) =>
  ['lo', 'la', 'los', 'las'].map((second) => first + second),
);

export function tuteoStems(): string[] {
  return STEMS.trim().split(/\s+/);
}

export function tuteoSupplement(): string[] {
  const endings = [...PRONOUNS, ...PAIRS];
  return tuteoStems().flatMap((stem) => endings.map((ending) => stem + ending));
}
