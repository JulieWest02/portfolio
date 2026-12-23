// The Lab's words, in English and French, and the list of explorations.
//
// Adding an exploration: add an entry to EXPLORATIONS (id, num, colour, load, text) and write its module
// (x-*.js, exporting mount(el, { lang, reduceMotion }) that returns a destroy function). The first three
// explorations take the road's three doorways; any after those appear as stations further down the road.
//
// DRAFT: the positions under each question and the closing lines are first drafts written from Julie's brief,
// for her to edit. No research, figures or personal stories are invented here.
import { LANG } from '../../i18n.js';

const UI_TEXT = {
  en: {
    mark: 'Outside the framework',
    eyebrow: 'An ongoing exploration',
    titleA: 'Design beyond its',
    titleB: 'boundaries.',
    desc: 'Exploring what happens when designers move beyond interfaces, traditional roles and established ways of building.',
    support: 'Part experiments. Part perspectives. Always evolving.',
    indexLabel: 'Explorations',
    hint: 'Three explorations down the road',
    interludeA: 'The interface was never the edge of design.',
    interludeB: 'It’s where we were asked to stop. These explorations ask what happens when we don’t.',
    exploration: 'Exploration',
    enter: 'Enter the exploration',
    close: 'Back to the road',
    of: 'of',
    questions: 'Questions worth asking',
    illustrative: 'Illustrative model',
    next: 'Next exploration',
    loading: 'Loading the experiment…',
    endTitle: 'More explorations on the way.',
    endText: 'This lab keeps growing. Come back through the crack.',
    back: 'Back to the portfolio',
    doorCta: 'STEP THROUGH',
    langLabel: 'Français',
  },
  fr: {
    mark: 'Hors du cadre',
    eyebrow: 'Une exploration en cours',
    titleA: 'Le design au-delà de ses',
    titleB: 'frontières.',
    desc: 'Explorer ce qui se passe quand les designers dépassent les interfaces, les rôles traditionnels et les façons établies de construire.',
    support: 'En partie expériences. En partie points de vue. Toujours en mouvement.',
    indexLabel: 'Explorations',
    hint: 'Trois explorations sur la route',
    interludeA: 'L’interface n’a jamais été la limite du design.',
    interludeB: 'C’est là qu’on nous demandait de nous arrêter. Ces explorations imaginent la suite.',
    exploration: 'Exploration',
    enter: 'Entrer dans l’exploration',
    close: 'Retour à la route',
    of: 'sur',
    questions: 'Les questions à se poser',
    illustrative: 'Modèle illustratif',
    next: 'Exploration suivante',
    loading: 'Chargement de l’expérience…',
    endTitle: 'D’autres explorations arrivent.',
    endText: 'Ce lab continue de grandir. Revenez par la fissure.',
    back: 'Retour au portfolio',
    doorCta: 'ENTRER',
    langLabel: 'English',
  },
};

export const UI = UI_TEXT[LANG];

const LIST = [
  {
    id: 'pixels-to-production',
    num: '01',
    color: '#b6ff2e', rgb: '182, 255, 46',      // the first doorway's lamps
    load: () => import('./x-pixels.js'),
    text: {
      en: {
        title: 'From pixels to production',
        question: 'What if designers shipped?',
        desc: 'AI-assisted development lets designers own the experience from first idea to production.',
        lede: 'For decades, design ended at the handoff: a file, a spec, a prototype, and then someone else built it. AI-assisted development is moving that line.',
        questions: [
          ['How do designers keep ownership after the handoff?',
            'By removing the handoff as the moment ownership changes hands. When designers can build, the spec stops being the deliverable. The shipped experience is.'],
          ['What happens when designers can push to production?',
            'The gap between intent and outcome shrinks. Small experience fixes stop waiting in a backlog. The bar for quality, testing and review has to rise with it, not fall.'],
          ['How does this change design, product and engineering?',
            'Less relay race, more shared ownership. Engineering moves toward the platforms and guardrails that make it safe for more people to build. Product focuses on what is worth building at all.'],
          ['What does an AI-native product lifecycle look like?',
            'Shorter loops. Ideas become working software in hours, meet real people sooner, and the line between prototype and product starts to blur.'],
        ],
        closing: 'The question isn’t whether designers can code. It’s whether we’re willing to own what ships.',
      },
      fr: {
        title: 'Du pixel à la production',
        question: 'Et si les designers livraient ?',
        desc: 'Le développement assisté par l’IA permet aux designers de porter l’expérience de la première idée jusqu’à la production.',
        lede: 'Pendant des décennies, le design s’arrêtait à la passation : un fichier, une spec, un prototype, puis quelqu’un d’autre construisait. Le développement assisté par l’IA déplace cette limite.',
        questions: [
          ['Comment les designers gardent-ils la main après la passation ?',
            'En faisant de la passation autre chose que le moment où la responsabilité change de mains. Quand les designers peuvent construire, la spec cesse d’être le livrable. L’expérience livrée le devient.'],
          ['Que se passe-t-il quand les designers peuvent mettre en production ?',
            'L’écart entre l’intention et le résultat se réduit. Les petites corrections d’expérience n’attendent plus dans un backlog. L’exigence de qualité, de tests et de revue doit monter en même temps, pas baisser.'],
          ['Qu’est-ce que cela change entre design, produit et ingénierie ?',
            'Moins de course de relais, plus de responsabilité partagée. L’ingénierie va vers les plateformes et les garde-fous qui permettent à plus de monde de construire sans risque. Le produit se concentre sur ce qui vaut la peine d’être construit.'],
          ['À quoi ressemble un cycle produit pensé pour l’IA ?',
            'Des boucles plus courtes. Les idées deviennent du logiciel en quelques heures, rencontrent de vraies personnes plus tôt, et la frontière entre prototype et produit s’estompe.'],
        ],
        closing: 'La question n’est pas de savoir si les designers savent coder. C’est de savoir s’ils sont prêts à assumer ce qui est livré.',
      },
    },
  },
  {
    id: 'beyond-the-human',
    num: '02',
    color: '#ffc43d', rgb: '255, 196, 61',      // the second doorway's lamps
    load: () => import('./x-beyond.js'),
    text: {
      en: {
        title: 'Designing beyond the human',
        question: 'What if the user wasn’t human?',
        desc: 'The same product now serves people, developers, AI agents and other systems. Someone has to design for all of them.',
        lede: 'We’ve always designed for people looking at screens. Now the same product is used by developers through APIs, by AI agents acting on someone’s behalf, and by systems talking to each other. None of them see your interface.',
        questions: [
          ['What does experience design mean without a visual interface?',
            'The experience is still there: in the names, the defaults, the error messages, the order of steps and how predictable it all feels. It’s design made of language and structure instead of pixels.'],
          ['How do we design for people, developers and agents at once?',
            'Start from intent, not screens. Model what someone is trying to do, the context they bring and what happens when it fails, then express it for each audience.'],
          ['Why are designers well placed to do this?',
            'Understanding intent, context and behaviour is the job. Designers already map mental models, name things and design for recovery. None of that depends on a screen.'],
          ['Should designers own API, developer and agent experiences?',
            'If no one owns them, they’re designed by accident. Designers don’t need to own every endpoint, but they should own how it feels to use one.'],
        ],
        closing: 'If your next user is an agent, who is designing for it?',
      },
      fr: {
        title: 'Concevoir au-delà de l’humain',
        question: 'Et si l’utilisateur n’était pas humain ?',
        desc: 'Un même produit sert désormais des personnes, des développeurs, des agents IA et d’autres systèmes. Quelqu’un doit concevoir pour tous.',
        lede: 'Nous avons toujours conçu pour des personnes devant un écran. Aujourd’hui, le même produit est utilisé par des développeurs via des API, par des agents IA qui agissent pour quelqu’un, et par des systèmes qui se parlent entre eux. Aucun d’eux ne voit votre interface.',
        questions: [
          ['Que veut dire concevoir une expérience sans interface visuelle ?',
            'L’expérience est toujours là : dans les noms, les valeurs par défaut, les messages d’erreur, l’ordre des étapes et la prévisibilité de l’ensemble. C’est du design fait de langage et de structure plutôt que de pixels.'],
          ['Comment concevoir à la fois pour les personnes, les développeurs et les agents ?',
            'Partir de l’intention, pas des écrans. Modéliser ce que quelqu’un cherche à faire, le contexte qu’il apporte et ce qui se passe quand ça échoue, puis l’exprimer pour chaque public.'],
          ['Pourquoi les designers sont-ils bien placés pour le faire ?',
            'Comprendre l’intention, le contexte et le comportement, c’est le métier. Les designers cartographient déjà des modèles mentaux, nomment les choses et conçoivent la reprise après erreur. Rien de tout cela ne dépend d’un écran.'],
          ['Les designers doivent-ils porter l’expérience des API, des développeurs et des agents ?',
            'Si personne ne la porte, elle est conçue par accident. Les designers n’ont pas à posséder chaque endpoint, mais ils devraient porter ce que l’on ressent en l’utilisant.'],
        ],
        closing: 'Si votre prochain utilisateur est un agent, qui conçoit pour lui ?',
      },
    },
  },
  {
    id: 'designer-as-founder',
    num: '03',
    color: '#ff8a3d', rgb: '255, 138, 61',      // the third doorway's lamps
    load: () => import('./x-founder.js'),
    text: {
      en: {
        title: 'The designer as founder',
        question: 'Why designers make exceptional founders.',
        desc: 'The skills that shape a good product are the same ones that build a lasting business.',
        lede: 'Founding a company and leading design ask for the same instinct: find the real problem, make the smallest thing that proves it, and keep learning until it works as a business.',
        grounding: 'Written from founding and selling QueerAmerica.co, and from leading five design teams.',
        questions: [
          ['Why do designers make good founders?',
            'Because the core loop is the same: notice a problem, frame it, make something, test it, learn. Founders run that loop with their own money on the line.'],
          ['What do designers still have to learn?',
            'The commercial side: pricing, margins, operations, sales. The good news is that all of it can be designed too, with the same curiosity.'],
          ['How does leading design teams prepare you?',
            'Leading a team is founding on a small scale: setting direction under uncertainty, hiring for judgement, and making the case for why the work matters to the business.'],
        ],
        closing: 'Every product decision is a business decision. Designers who see that are already halfway to founding something.',
      },
      fr: {
        title: 'Le designer fondateur',
        question: 'Pourquoi les designers font d’excellents fondateurs.',
        desc: 'Les compétences qui façonnent un bon produit sont celles qui construisent une entreprise durable.',
        lede: 'Créer une entreprise et diriger le design demandent le même instinct : trouver le vrai problème, fabriquer la plus petite chose qui le prouve, et continuer d’apprendre jusqu’à ce que ça tienne comme entreprise.',
        grounding: 'Écrit à partir de la création et de la vente de QueerAmerica.co, et de la direction de cinq équipes design.',
        questions: [
          ['Pourquoi les designers font-ils de bons fondateurs ?',
            'Parce que la boucle est la même : repérer un problème, le cadrer, fabriquer, tester, apprendre. Les fondateurs la font tourner avec leur propre argent en jeu.'],
          ['Que doivent encore apprendre les designers ?',
            'Le côté commercial : prix, marges, opérations, vente. La bonne nouvelle, c’est que tout cela se conçoit aussi, avec la même curiosité.'],
          ['En quoi diriger des équipes design y prépare-t-il ?',
            'Diriger une équipe, c’est fonder à petite échelle : donner une direction dans l’incertitude, recruter pour le jugement, et défendre pourquoi le travail compte pour l’entreprise.'],
        ],
        closing: 'Chaque décision produit est une décision business. Les designers qui le voient sont déjà à mi-chemin de fonder quelque chose.',
      },
    },
  },
];

export const EXPLORATIONS = LIST.map(({ text, ...x }) => ({ ...x, ...(text[LANG] || text.en) }));
