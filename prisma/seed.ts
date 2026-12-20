import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
const db = new PrismaClient();
async function main() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12)
    throw Error("Set ADMIN_EMAIL and a 12+ character ADMIN_PASSWORD");
  const owner = await db.user.upsert({
    where: { email: ADMIN_EMAIL.toLowerCase() },
    update: {},
    create: {
      name: "Inkwell Editor",
      email: ADMIN_EMAIL.toLowerCase(),
      username: "editor",
      passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
      role: "admin",
      verified: new Date(),
    },
  });
  if (owner.role !== "admin") throw Error("Email already registered");
  await db.settings.upsert({ where: { id: "site" }, update: {}, create: {} });
  const tree = {
    Technology: ["SEO", "Web Dev"],
    Finance: ["Investing", "Insurance", "Taxes", "Retirement"],
    Lifestyle: ["Opinion"],
    Travel: ["India"],
  };
  const ids: Record<string, string> = {};
  for (const [parent, children] of Object.entries(tree))
    for (const name of [parent, ...children]) {
      const slug = name.toLowerCase().replace(" ", "-");
      ids[name] = (
        await db.category.upsert({
          where: { slug },
          update: {},
          create: {
            slug,
            name,
            parentId: name === parent ? null : ids[parent],
            description:
              "Field notes, practical guides and independent perspectives on " +
              name.toLowerCase() +
              ".",
          },
        })
      ).id;
    }
  for (const [slug, title, content] of [
    [
      "about",
      "About Us",
      "<h2>Our mission</h2><p>We publish independent voices from across India, connecting everyday experience with useful ideas.</p><h2>Ownership and editorial team</h2><p>Inkwell Media owns this publication. Our editors review submissions for clarity, originality and attribution before publication. Send corrections through our contact page.</p>",
    ],
    [
      "contact",
      "Contact Us",
      "<p>For pitches, corrections and reader questions, write to editors@example.com or use the form below.</p><p>Sample office: 12 Library Road, Ahmedabad, Gujarat, India.</p>",
    ],
    [
      "privacy-policy",
      "Privacy Policy",
      '<p>We store account details, session cookies, contact requests and digest subscriptions to provide these services. Contact us to request access or deletion.</p><h2>Advertising cookies</h2><p>Third-party vendors including Google may use cookies to serve ads based on prior visits to this and other websites. Manage personalized advertising or opt out at <a href="https://adssettings.google.com/">Google Ads Settings</a>.</p>',
    ],
    [
      "terms",
      "Terms & Conditions",
      "<p>Writers must own their original work, obtain image permissions and credit sources. Plagiarism and other violations lead to removal and account blocking. Authors grant Inkwell permission to display submitted work.</p>",
    ],
    [
      "disclaimer",
      "Disclaimer",
      "<p>Views are personal opinions of the authors. Articles do not constitute professional advice. Financial content is educational only.</p>",
    ],
  ])
    await db.page.upsert({
      where: { slug },
      update: {},
      create: { slug, title, content },
    });
  if (process.env.SAMPLES !== "true") return;
  const writers = [];
  for (const [name, bio] of [
    [
      "Ananya Rao",
      "I report on food systems and rural enterprise in western India.",
    ],
    ["Kabir Mehta", "I write about the decisions behind household budgets."],
    ["Mira Shah", "Developer and railway enthusiast based in Pune."],
  ]) {
    const username = name.toLowerCase().replace(" ", "-");
    writers.push(
      await db.user.upsert({
        where: { username },
        update: {},
        create: {
          username,
          email: username + "@example.test",
          name,
          bio,
          passwordHash: await bcrypt.hash(randomUUID(), 12),
          verified: new Date(),
        },
      }),
    );
  }
  const series = await db.series.upsert({
    where: { slug: "web-notes" },
    update: {},
    create: {
      title: "Web notes",
      slug: "web-notes",
      description: "Lessons from the browser",
      createdBy: owner.id,
    },
  });
  const rows = [
    [
      "Lifestyle",
      "How Rural Cooperatives Are Rebuilding Local Food Supply",
      "A shared truck and a handwritten order book are changing how small farms reach neighbourhood markets.",
      "1500382017468-9049fed747ef",
      "Sunlight over cultivated fields",
      "Before the morning pickup",
      "At five in the morning the crates arrive in ones and twos. A grower with six kilos of beans can finally afford the trip because the neighbouring farms fill the rest of the truck.",
      "The return journey",
      "The driver brings back empty crates and the next day’s orders. For growers, that list answers a question that used to take a whole morning at the market. What should we pick tomorrow?",
    ],
    [
      "Investing",
      "A Beginner’s Guide to Index Funds for Salaried Professionals",
      "What a monthly statement reveals about fees, holdings and the benchmark.",
      "1611974789855-9c2a0a7236a3",
      "Financial charts on a screen",
      "Reading the factsheet",
      "Start with the benchmark name. Two funds with similar names can follow entirely different baskets of companies.",
      "Following the gap",
      "Compare the return reported by the fund with the same period on its benchmark. Fees and the timing of trades can both contribute to the gap.",
    ],
    [
      "SEO",
      "Core Web Vitals in 2026",
      "A field guide to finding the slowest moments on an article page.",
      "1498050108023-c5249f4df085",
      "Laptop with a code editor",
      "Start with a cold visit",
      "Load an article with an empty cache. Watch the timeline for the moment the browser discovers the cover image.",
      "Trace the first tap",
      "Try opening the menu while the page loads. A long task on the main thread can delay the response even after the page looks complete.",
    ],
    [
      "India",
      "A Slow Train Through the Western Ghats",
      "A window seat, an early start and a notebook full of small stations.",
      "1474487548417-781cb71495f3",
      "Railway tracks in the countryside",
      "Before sunrise",
      "At the platform tea stall, a paper cup warmed both hands. We boarded before the station lights went out.",
      "Between tunnels",
      "Each tunnel cut the landscape into a separate photograph. In one we saw a waterfall. In another a boy held a red umbrella above two goats.",
    ],
    [
      "Opinion",
      "The Case for an Empty Sunday",
      "I used to measure a good weekend by the number of errands I crossed off. Now I leave room for a long conversation.",
      "1500530855697-b586d89ba3ee",
      "A quiet outdoor landscape",
      "The missing hour",
      "I left my phone at home for a walk and discovered the bakery opens earlier than I thought.",
      "A new ritual",
      "The baker and I now trade book recommendations over a still-warm loaf. Neither of us remembers who started it.",
    ],
    [
      "Web Dev",
      "Designing Tables for Small Screens",
      "How to keep labels and numbers together on a narrow display.",
      "1516321318423-f06f85e504b3",
      "Working on a laptop",
      "Choose a reference column",
      "Try covering the first column with a slip of paper. If the remaining numbers lose their meaning, keep the labels visible.",
      "Test with real copy",
      "Replace short sample names with the longest translations. Check keyboard scrolling and zoom before shipping.",
    ],
    [
      "Travel",
      "Notes from a Coastal Footpath",
      "Following fishing boats and the changing tide along the shore.",
      "1507525428034-b723cf961d3e",
      "Beach and turquoise water",
      "First light",
      "We found the path by following a row of blue boats pulled above the sand.",
      "High water",
      "By lunch the water had erased our footprints. We took the lane through the village and stopped for mangoes.",
    ],
    [
      "Finance",
      "What a Household Ledger Can Tell You",
      "A year of small receipts tells a surprisingly seasonal story.",
      "1554224155-6726b3ff858f",
      "Paperwork and a calculator",
      "A shoebox of receipts",
      "Every winter I sort the receipts that escaped my notebook. The biggest pile this year came from the bicycle shop.",
      "A seasonal pattern",
      "Grouping the repairs by month revealed a familiar rhythm. Most punctures followed the first rains.",
    ],
    [
      "Technology",
      "A Better Reading List",
      "A small experiment with saved links and short annotations.",
      "1497633762265-9d179a990aa6",
      "Books stacked on a desk",
      "Save the question",
      "Beside every saved link I write the question that brought me there. It gives me a reason to come back.",
      "Review on Friday",
      "I open three links each Friday and send one to a friend with a note explaining why it matters.",
    ],
  ];
  for (const [
    i,
    [category, title, excerpt, img, alt, a, b, c, d],
  ] of rows.entries()) {
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      tag = category.toLowerCase();
    await db.post.upsert({
      where: { slug },
      update: {},
      create: {
        title,
        slug,
        excerpt,
        image:
          "https://images.unsplash.com/photo-" +
          img +
          "?auto=format&fit=crop&w=1200&h=630&q=80",
        alt,
        caption: alt + " · Unsplash",
        authorId: writers[[0, 1, 2, 2, 0, 2, 0, 1, 2][i]].id,
        categoryId: ids[category],
        seriesId: [2, 5].includes(i) ? series.id : null,
        content:
          "<h2>" +
          a +
          "</h2><p>" +
          b +
          "</p><blockquote><p>" +
          excerpt +
          "</p></blockquote><h2>" +
          c +
          "</h2><p>" +
          d +
          "</p>",
        metaTitle: title.slice(0, 60),
        description: excerpt,
        reading: 1,
        published: new Date(Date.now() - i * 86400000),
        status: "published",
        featured: i === 0,
        views: 90 - i * 5,
        tags: {
          connectOrCreate: {
            where: { slug: tag },
            create: { name: category, slug: tag },
          },
        },
      },
    });
  }
}
main().finally(() => db.$disconnect());
