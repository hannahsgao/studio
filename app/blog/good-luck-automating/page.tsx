import { Essay } from "../essay";
import { FootnoteRef } from "../footnote-ref";

const title = "good luck automating whatever the fuck this is";
const dek = "a mid-singularity rant on art, ambition, and the immortality of ego";
const cover = {
  url: "/blog/good-luck-automating.jpg",
  width: 1200,
  height: 675,
  alt: "Two people doing cartwheels in an alpine meadow beneath rocky peaks",
};
const study = "https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2024.1497469/full";

export const metadata = {
  title: `hannah gao ✶ | ${title}`,
  description: dek,
  openGraph: {
    type: "article",
    url: "/blog/good-luck-automating",
    title,
    description: dek,
    images: [cover],
  },
  twitter: { card: "summary_large_image", title, description: dek, images: [cover] },
};

const notes = {
  1: () => "The sound of me whacking you in the head",
  2: (preview = false) => (
    <>In fact, it is already the case: <a href={study}>{preview ? "Frontiers in Psychology" : study}</a></>
  ),
  3: () => "Electric Daisy Carnival",
};

function NoteRef({ n }: { n: keyof typeof notes }) {
  return <FootnoteRef n={n}>{notes[n](true)}</FootnoteRef>;
}

export default function GoodLuckAutomatingPage() {
  return (
    <Essay title={title} dek={dek} date="2026-12-25" cover={cover}>
      <blockquote>
        <p>
          “but - but being technical won’t matter anymore! all jobs are over!
          there is no meaningful work left to do!”
        </p>
      </blockquote>

      <p>
        Simply put: skill issue. It’s easy to forget that this is but a short,
        and strange blip on the history of time where it has been economically
        or socially valuable to be a computer nerd - ask the railroad baron,
        the Tang poet, the Spartan athlete. (I do hope, and believe, that it’s
        the age of the creative next)
      </p>

      <p>
        What if it turns out that the hardest things are actually not coding
        or math, but being a personable person? What if it is actually much
        harder to create the next Mickey Mouse than it is to solve
        Navier-Stokes? What if the things we define to be hard are once again
        changing, as they always have?
      </p>

      <p>
        We will always have value because our perception of it is almost
        entirely relative, and therefore always shifting. This is why we make
        markets, why comparison is the thief of joy; why even in a
        digitally-connected world where we can access all the art and
        beautiful people that have ever existed, our hunger for it has only
        increased. Why we go from filters to fillers to peptides to whatever
        else Clavicular is on about these days.
      </p>

      <p>
        It is maybe one of the most deeply human desires to measure, compare,
        and exchange value. What we find impressive changes, yet the desire to
        impress remains a civilizational constant.
      </p>

      <p>
        But what is impressive in a world where everything is “solved?” To
        this, I make the following points:
      </p>

      <p>
        1. BONK!<NoteRef n={1} /> NO! In any future, there will be many hard things
        that are invariably unsolved because we are messy and human. Even in
        the case that math and science are solved, do politics become any less
        complex? Does your mom ragebait you any less? Is religion any less
        powerful or culture less evolving? The range of hard/meaningful things
        has shifted and survived the course of all human history as we’ve made
        our way up Maslow’s hierarchy. I am 1000% confident that, in any
        future, there are things left to strive for.
      </p>

      <p>
        2. I think, also, that it will pay off more than ever to <em>be</em> messy
        and human in a way that is uniquely you! In a world of
        capability, what you can do becomes much less valuable than who you
        are. As in, generating 100 paintings in the style of Studio Ghibli is
        only appealing because Miyazaki is a mf icon. All signs tend toward
        the increasing need, and therefore value, of individualism (or at
        least, the feeling of it): the Cambrian explosion of “-core”’s to
        associate yourself to on the internet, “niche” being trendy, the rise
        of krillion – even the extent to which abstaining from AI has become a
        moral badge – the list goes on. When production becomes cheap, the
        identity associated with it becomes more valuable. Better become
        someone worth imitating!
      </p>

      <p>
        3. Technology changes the instrumental value of human activity in
        reaching our ends, but many instrumental activities are themselves
        ends. (One definition of abundance may even be having a choice in
        which are instrumental and which are ends!) Imagine telling a
        portraitist in 1800 that in just a few years, there would be some
        machine capable of making more lifelike portraits than any human in a
        matter of seconds. Spoiler, people did not stop making art in the
        1840s when photographed portraits caught on! Did it probably suck for
        the artists who prided their entire identity on how accurately they
        could copy likeness? Yes! And yet, it also freed them from having to!
        Arguably, the shift in artistic value function that gave us
        impressionism and the rest of contemporary art was well worth it.
      </p>

      <p>
        Further out, I am sure that there will one day be some maximally
        beautiful image generator capable of making more broadly appealing art
        than any human artist<NoteRef n={2} />. In this future, will I, or any artist,
        stop creating? No! I don’t believe that this diminishes the value of
        human art any more than Unitree robots beating Usain Bolt diminishes
        the Olympics. The point of the art was never to max out the beauty
        vectors, but to express one’s raw human experience (i.e. dadaism or
        the banana-wall-tape guy.)
      </p>

      <p>
        In this future, there might be no more software engineers or AI
        researchers, no more white collar spreadsheet work, no more hell-state
        of school where teachers use AI to grade AI-generated work for
        AI-generated assignments.
      </p>

      <p>
        In the future, I bet we’ll still need to eat. I bet we’ll still need
        each other, and I bet we’ll still need beautiful things. I bet we’ll
        still seek comparison and competition, and that we’ll still fill our
        finite space and time with art and music. (I, for one, will be
        enjoying my oil paints and strumming my guitar.) I bet the things that
        make us deeply human always have, and always will.
      </p>

      <p>
        As the ancient Romans graffitied “yo momma” jokes on their walls, and
        as I did exactly the same across the internet, and as kids these days
        invent whatever tung tung tung sahur bullshit, it is apparent that we
        have not changed on a biological hardware level across many millennia.
        The question, then, is what makes us human? What problems remain hard
        and worthwhile given infinite intelligence? What are the
        civilizational constants that have always been and might always be?
      </p>

      <p>
        We can predict this future as well as Thomas Edison could have
        predicted EDC<NoteRef n={3} /> or Tiktok, but operating on the assumption that
        this future is an abundant one, I am spending much more time thinking
        seriously about the place/value of creativity, and the value of the
        human touch. And operating on the non-abundant assumption seems
        useless as, well, we are all cooked anyway.
      </p>

      <ol className="blog-footnotes" role="list" aria-label="Footnotes">
        {Object.entries(notes).map(([n, renderNote]) => (
          <li key={n} id={`note-${n}`}>
            <a href={`#ref-${n}`} aria-label={`Back to reference ${n}`}>{n}</a>
            <p id={`note-text-${n}`}>{renderNote()}</p>
          </li>
        ))}
      </ol>
    </Essay>
  );
}
