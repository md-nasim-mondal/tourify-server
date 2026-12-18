import {
  BookingStatus,
  GuideVerificationStatus,
  ListingStatus,
  PaymentStatus,
  UserRole,
  UserStatus,
} from "@prisma/client";
import * as bcrypt from "bcryptjs";
import envVars from "../config/env";
import { prisma } from "../shared/prisma";

export const seedDemoMarketplace = async () => {
  const passwordHash = await bcrypt.hash("DemoPass123!", 10);

  // 1. Seed Demo Admin (ADMIN, not SUPER_ADMIN), Verified Guides & Travelers
  const [adminDemo, kenji, sofia, tariq, claire, marco, elena, sam, maya] =
    await Promise.all([
      prisma.user.upsert({
        where: { email: "admin.demo@tourify.local" },
        update: {},
        create: {
          email: "admin.demo@tourify.local",
          password: passwordHash,
          name: "Alex Rivera (Demo Admin)",
          role: UserRole.ADMIN,
          status: UserStatus.ACTIVE,
          isVerified: true,
          address: "Remote Operations",
        },
      }),
      prisma.user.upsert({
        where: { email: "kenji.demo@tourify.local" },
        update: {},
        create: {
          email: "kenji.demo@tourify.local",
          password: passwordHash,
          name: "Kenji Takahashi",
          role: UserRole.GUIDE,
          status: UserStatus.ACTIVE,
          isVerified: true,
          guideVerificationStatus: GuideVerificationStatus.VERIFIED,
          verifiedAt: new Date(),
          address: "Kyoto, Japan",
          bio: "Architectural historian and tea practitioner leading small-group walks through Higashiyama and Nishiki Market.",
          photo:
            "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop",
          expertise: ["History", "Food", "Cultural"],
          languagesSpoken: ["English", "Japanese"],
          dailyRate: 140,
        },
      }),
      prisma.user.upsert({
        where: { email: "sofia.demo@tourify.local" },
        update: {},
        create: {
          email: "sofia.demo@tourify.local",
          password: passwordHash,
          name: "Sofia Almeida",
          role: UserRole.GUIDE,
          status: UserStatus.ACTIVE,
          isVerified: true,
          guideVerificationStatus: GuideVerificationStatus.VERIFIED,
          verifiedAt: new Date(),
          address: "Lisbon, Portugal",
          bio: "Culinary storyteller & street photographer sharing Alfama's hidden tascas, azulejo workshops, and Atlantic viewpoints.",
          photo: "/default-avatar.png",
          expertise: ["Food", "Photography", "Art"],
          languagesSpoken: ["English", "Spanish", "French"],
          dailyRate: 120,
        },
      }),
      prisma.user.upsert({
        where: { email: "tariq.demo@tourify.local" },
        update: {},
        create: {
          email: "tariq.demo@tourify.local",
          password: passwordHash,
          name: "Tariq Demir",
          role: UserRole.GUIDE,
          status: UserStatus.ACTIVE,
          isVerified: true,
          guideVerificationStatus: GuideVerificationStatus.VERIFIED,
          verifiedAt: new Date(),
          address: "Istanbul, Turkey",
          bio: "Licensed Bosphorus & Bazaar guide specializing in Ottoman spice routes, ferry crossings, and artisan workshops.",
          photo:
            "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop",
          expertise: ["History", "Food", "Cultural"],
          languagesSpoken: ["English", "Arabic"],
          dailyRate: 110,
        },
      }),
      prisma.user.upsert({
        where: { email: "claire.demo@tourify.local" },
        update: {},
        create: {
          email: "claire.demo@tourify.local",
          password: passwordHash,
          name: "Claire Moreau",
          role: UserRole.GUIDE,
          status: UserStatus.ACTIVE,
          isVerified: true,
          guideVerificationStatus: GuideVerificationStatus.VERIFIED,
          verifiedAt: new Date(),
          address: "Paris, France",
          bio: "Art historian and pastry enthusiast guiding intimate walks through Le Marais, Montmartre ateliers, and riverside bookshops.",
          photo: "/default-avatar.png",
          expertise: ["Art", "Food", "Nightlife"],
          languagesSpoken: ["English", "French"],
          dailyRate: 135,
        },
      }),
      prisma.user.upsert({
        where: { email: "marco.demo@tourify.local" },
        update: {},
        create: {
          email: "marco.demo@tourify.local",
          password: passwordHash,
          name: "Marco Bellini",
          role: UserRole.GUIDE,
          status: UserStatus.ACTIVE,
          isVerified: true,
          guideVerificationStatus: GuideVerificationStatus.VERIFIED,
          verifiedAt: new Date(),
          address: "Rome, Italy",
          bio: "Classical archaeologist and evening food host uncovering Trastevere trattorias, ancient aqueducts, and quiet piazzas.",
          photo: "/default-avatar.png",
          expertise: ["History", "Food", "Photography"],
          languagesSpoken: ["English", "Italian", "Spanish"],
          dailyRate: 130,
        },
      }),
      prisma.user.upsert({
        where: { email: "elena.demo@tourify.local" },
        update: {},
        create: {
          email: "elena.demo@tourify.local",
          password: passwordHash,
          name: "Elena Vance",
          role: UserRole.TOURIST,
          status: UserStatus.ACTIVE,
          isVerified: true,
          address: "London, UK",
        },
      }),
      prisma.user.upsert({
        where: { email: "sam.demo@tourify.local" },
        update: {},
        create: {
          email: "sam.demo@tourify.local",
          password: passwordHash,
          name: "Sam Patel",
          role: UserRole.TOURIST,
          status: UserStatus.ACTIVE,
          isVerified: true,
          address: "Toronto, Canada",
        },
      }),
      prisma.user.upsert({
        where: { email: "maya.demo@tourify.local" },
        update: {},
        create: {
          email: "maya.demo@tourify.local",
          password: passwordHash,
          name: "Maya Lin",
          role: UserRole.TOURIST,
          status: UserStatus.ACTIVE,
          isVerified: true,
          address: "Singapore",
        },
      }),
    ]);

  // 2. Seed Destinations (10 curated cities)
  const destinationInputs = [
    {
      name: "Kyoto",
      slug: "kyoto",
      country: "Japan",
      description:
        "Lantern-lit wooden alleys, centuries-old tea houses, and quiet moss gardens preserved by local artisans.",
      coverImage:
        "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1200&auto=format&fit=crop",
      latitude: 35.0116,
      longitude: 135.7681,
      isFeatured: true,
    },
    {
      name: "Lisbon",
      slug: "lisbon",
      country: "Portugal",
      description:
        "Seven sunlit hills, hand-painted azulejo facades, Atlantic miradouros, and neighborhood tascas.",
      coverImage:
        "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=1200&auto=format&fit=crop",
      latitude: 38.7223,
      longitude: -9.1393,
      isFeatured: true,
    },
    {
      name: "Istanbul",
      slug: "istanbul",
      country: "Turkey",
      description:
        "Where Europe meets Asia across Bosphorus ferries, spice bazaars, and courtyard coffee roasters.",
      coverImage:
        "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=1200&auto=format&fit=crop",
      latitude: 41.0082,
      longitude: 28.9784,
      isFeatured: true,
    },
    {
      name: "Paris",
      slug: "paris",
      country: "France",
      description:
        "Covered 19th-century passages, independent boulangeries, and Left Bank literary walks.",
      coverImage:
        "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=1200&auto=format&fit=crop",
      latitude: 48.8566,
      longitude: 2.3522,
      isFeatured: true,
    },
    {
      name: "Marrakech",
      slug: "marrakech",
      country: "Morocco",
      description:
        "Terracotta riads, Atlas foothills, and labyrinthine medina craft guilds.",
      coverImage:
        "https://images.unsplash.com/photo-1597212618440-806262de4f6b?w=1200&auto=format&fit=crop",
      latitude: 31.6295,
      longitude: -7.9811,
      isFeatured: true,
    },
    {
      name: "Tokyo",
      slug: "tokyo",
      country: "Japan",
      description:
        "Quiet Shitamachi neighborhoods, Tsukiji outer market stalls, and neon-lit izakaya alleys.",
      coverImage:
        "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1200&auto=format&fit=crop",
      latitude: 35.6762,
      longitude: 139.6503,
      isFeatured: true,
    },
    {
      name: "Rome",
      slug: "rome",
      country: "Italy",
      description:
        "Ancient cobblestone forums, neighborhood espresso bars, and Trastevere evening tables.",
      coverImage:
        "https://images.unsplash.com/photo-1552832230-cb7a11ddba01?w=1200&auto=format&fit=crop",
      latitude: 41.9028,
      longitude: 12.4964,
      isFeatured: true,
    },
    {
      name: "Reykjavik",
      slug: "reykjavik",
      country: "Iceland",
      description:
        "Geothermal coastal trails, volcanic lava fields, and Nordic culinary craftsmanship.",
      coverImage:
        "https://images.unsplash.com/photo-1504893524553-b855bce32c67?w=1200&auto=format&fit=crop",
      latitude: 64.1466,
      longitude: -21.9426,
      isFeatured: false,
    },
    {
      name: "Cusco",
      slug: "cusco",
      country: "Peru",
      description:
        "Andean stone masonry, Sacred Valley weaving cooperatives, and high-altitude markets.",
      coverImage:
        "https://images.unsplash.com/photo-1526392060635-9d6019884377?w=1200&auto=format&fit=crop",
      latitude: -13.5319,
      longitude: -71.9675,
      isFeatured: false,
    },
    {
      name: "Chiang Mai",
      slug: "chiang-mai",
      country: "Thailand",
      description:
        "Lanna temple courtyards, northern night markets, and misty forest coffee farms.",
      coverImage:
        "https://images.unsplash.com/photo-1528181304800-259b08848526?w=1200&auto=format&fit=crop",
      latitude: 18.7883,
      longitude: 98.9853,
      isFeatured: false,
    },
  ];

  const destinations = await Promise.all(
    destinationInputs.map((dest) =>
      prisma.destination.upsert({
        where: { slug: dest.slug },
        update: {},
        create: dest,
      })
    )
  );
  const destBySlug = Object.fromEntries(destinations.map((d) => [d.slug, d]));

  // 3. Seed Badges & UserBadges
  const badgeInputs = [
    {
      name: "Verified Local Expert",
      description: "Identity, local residency, and guiding credentials verified by Tourify.",
      criteria: "Pass Tourify guide verification review",
    },
    {
      name: "Culinary Specialist",
      description: "Curates authentic neighborhood food & market experiences.",
      criteria: "Host food or market walks with 4.5+ rating",
    },
    {
      name: "Heritage Storyteller",
      description: "Specializes in architecture, history, and living cultural craft.",
      criteria: "Host cultural or history experiences",
    },
  ];

  const badges = await Promise.all(
    badgeInputs.map((b) =>
      prisma.badge.upsert({
        where: { name: b.name },
        update: {},
        create: b,
      })
    )
  );

  const destId = (slug: string) => destBySlug[slug]!.id;

  for (const guide of [kenji, sofia, tariq, claire, marco]) {
    await prisma.userBadge.upsert({
      where: { userId_badgeId: { userId: guide.id, badgeId: badges[0]!.id } },
      update: {},
      create: { userId: guide.id, badgeId: badges[0]!.id },
    });
  }

  // 4. Seed 16 Active Tours across all 10 destinations & categories
  const listingSeeds = [
    {
      title: "Dawn Walk Through Higashiyama & Private Temple Tea",
      description:
        "Beat the midday crowds with a 7:00 AM architectural walk through Ninenzaka and Yasaka Pagoda, concluding with a private matcha tasting in a 19th-century machiya.",
      location: "Kyoto, Japan",
      latitude: 34.9986,
      longitude: 135.7809,
      price: 85,
      duration: "3 hours",
      maxGroupSize: 6,
      category: "Cultural",
      categories: ["Cultural", "History"],
      languages: ["English", "Japanese"],
      highlights: [
        "Early-morning quiet access to historic stone lanes",
        "Private seasonal wagashi & ceremonial matcha",
        "Architectural context on timber joinery",
      ],
      included: ["Matcha & traditional sweets", "Local historian guide"],
      excluded: ["Hotel pickup", "Temple interior admission ($4)"],
      meetingPoint: "Yasaka Shrine West Gate (stone steps), Kyoto",
      images: [
        "https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=1200&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1200&auto=format&fit=crop",
      ],
      guideId: kenji.id,
      destinationId: destId("kyoto"),
    },
    {
      title: "Nishiki Market & Pontocho Alley Culinary Crawl",
      description:
        "Taste Kyoto's seasonal pantry across five family-run stalls in Nishiki Market, followed by an evening walk through lantern-lit Pontocho.",
      location: "Kyoto, Japan",
      latitude: 35.005,
      longitude: 135.7649,
      price: 95,
      duration: "3.5 hours",
      maxGroupSize: 8,
      category: "Food",
      categories: ["Food", "Cultural", "Nightlife"],
      languages: ["English", "Japanese"],
      highlights: [
        "6 curated tastings from yuba to roasted green tea",
        "Meet 3rd-generation market artisans",
      ],
      included: ["All 6 food & tea tastings", "Neighborhood dining map"],
      excluded: ["Extra alcoholic beverages"],
      meetingPoint: "Daimaru Kyoto North Entrance (Takakura St)",
      images: [
        "https://images.unsplash.com/photo-1528360983277-13d401cdc186?w=1200&auto=format&fit=crop",
      ],
      guideId: kenji.id,
      destinationId: destId("kyoto"),
    },
    {
      title: "Arashiyama Bamboo Groves & Moss Garden Morning",
      description:
        "Explore Kyoto's western foothills at sunrise before tour buses arrive, visiting quiet Zen sub-temples and riverfront craft workshops.",
      location: "Kyoto, Japan",
      latitude: 35.0168,
      longitude: 135.6713,
      price: 78,
      duration: "3 hours",
      maxGroupSize: 6,
      category: "Nature",
      categories: ["Nature", "Photography", "Cultural"],
      languages: ["English", "Japanese"],
      highlights: ["Quiet sunrise bamboo trail", "Hidden Zen rock garden"],
      included: ["Local historian guide", "Roasted green tea break"],
      excluded: ["Optional temple entry ($5)"],
      meetingPoint: "Saga-Arashiyama Station South Exit",
      images: [
        "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1200&auto=format&fit=crop",
      ],
      guideId: kenji.id,
      destinationId: destId("kyoto"),
    },
    {
      title: "Alfama Golden-Hour Photography & Tasca Walk",
      description:
        "Capture Lisbon's sunlit limestone staircases and Tram 28 curves from quiet miradouros before sitting down at two neighborhood tascas.",
      location: "Lisbon, Portugal",
      latitude: 38.7117,
      longitude: -9.1303,
      price: 78,
      duration: "3 hours",
      maxGroupSize: 6,
      category: "Photography",
      categories: ["Photography", "Food", "Art"],
      languages: ["English", "Spanish"],
      highlights: [
        "Composition tips for steep alleys & tile facades",
        "2 local tasca stops included",
      ],
      included: ["2 petiscos & drink stops", "Photography coaching"],
      excluded: ["Camera gear"],
      meetingPoint: "Miradouro de Santa Luzia Pergola, Alfama",
      images: [
        "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=1200&auto=format&fit=crop",
      ],
      guideId: sofia.id,
      destinationId: destId("lisbon"),
    },
    {
      title: "Lisbon Azulejo Tile Heritage & Artisan Studio Visit",
      description:
        "Trace five centuries of Portuguese ceramic storytelling from riverside squares to a working family tile workshop in Bairro Alto.",
      location: "Lisbon, Portugal",
      latitude: 38.7139,
      longitude: -9.1462,
      price: 68,
      duration: "2.5 hours",
      maxGroupSize: 8,
      category: "Art",
      categories: ["Art", "History", "Shopping"],
      languages: ["English", "French"],
      highlights: [
        "Behind-the-scenes visit to a working ceramic studio",
        "Hand-painted tile souvenir included",
      ],
      included: ["Studio entry", "1 hand-painted coaster tile"],
      excluded: ["Lunch"],
      meetingPoint: "Praca Luis de Camoes Statue, Lisbon",
      images: [
        "https://images.unsplash.com/photo-1585208798174-6cedd86e019a?w=1200&auto=format&fit=crop",
      ],
      guideId: sofia.id,
      destinationId: destId("lisbon"),
    },
    {
      title: "Sintra Coastal Cliffs & Atlantic Pastelaria Trail",
      description:
        "Leave central Lisbon for coastal Sintra trails, dramatic Atlantic headlands, and traditional travesseiro pastries in the old town.",
      location: "Lisbon, Portugal",
      latitude: 38.7979,
      longitude: -9.3906,
      price: 112,
      duration: "5 hours",
      maxGroupSize: 6,
      category: "Adventure",
      categories: ["Adventure", "Nature", "Food"],
      languages: ["English", "Spanish"],
      highlights: ["Atlantic cliffside walk", "Historic pastry stop"],
      included: ["Local guide", "Pastelaria tasting"],
      excluded: ["Train ticket ($5 round-trip)"],
      meetingPoint: "Rossio Train Station Main Hall",
      images: [
        "https://images.unsplash.com/photo-1513735492246-483525079686?w=1200&auto=format&fit=crop",
      ],
      guideId: sofia.id,
      destinationId: destId("lisbon"),
    },
    {
      title: "Two Continents Food & Ferry Walk: Karakoy to Kadikoy",
      description:
        "Start with Turkish coffee on the European side, board a public Bosphorus commuter ferry, and explore Kadikoy's vibrant Asian-side produce market.",
      location: "Istanbul, Turkey",
      latitude: 41.0226,
      longitude: 28.9756,
      price: 72,
      duration: "4 hours",
      maxGroupSize: 8,
      category: "Food",
      categories: ["Food", "Cultural", "Adventure"],
      languages: ["English", "Arabic"],
      highlights: [
        "Public Bosphorus ferry crossing at golden hour",
        "7 authentic bites including simit, pide, and baklava",
      ],
      included: ["Ferry tickets", "7 food & tea tastings"],
      excluded: ["Gratuities"],
      meetingPoint: "Karakoy Ferry Terminal Main Entrance",
      images: [
        "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=1200&auto=format&fit=crop",
      ],
      guideId: tariq.id,
      destinationId: destId("istanbul"),
    },
    {
      title: "Hidden Rooftops & Spice Routes of the Grand Bazaar",
      description:
        "Step beyond the main tourist corridors into 16th-century merchant hans, copper workshops, and quiet tea courtyards.",
      location: "Istanbul, Turkey",
      latitude: 41.0107,
      longitude: 28.9681,
      price: 65,
      duration: "3 hours",
      maxGroupSize: 8,
      category: "History",
      categories: ["History", "Shopping"],
      languages: ["English", "Arabic"],
      highlights: [
        "Access to historic caravanserai courtyards",
        "Ethical craft & spice buying tips",
      ],
      included: ["Licensed historian guide", "Turkish tea break"],
      excluded: ["Personal shopping"],
      meetingPoint: "Nuruosmaniye Gate (Gate 1), Grand Bazaar",
      images: [
        "https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?w=1200&auto=format&fit=crop",
      ],
      guideId: tariq.id,
      destinationId: destId("istanbul"),
    },
    {
      title: "Le Marais Artisan Bakeries & Hidden Courtyards",
      description:
        "Stroll medieval timbered lanes and private 17th-century mansion courtyards while sampling award-winning croissants, cheeses, and chocolate.",
      location: "Paris, France",
      latitude: 48.8575,
      longitude: 2.3584,
      price: 88,
      duration: "3 hours",
      maxGroupSize: 8,
      category: "Food",
      categories: ["Food", "History", "Art"],
      languages: ["English", "French"],
      highlights: ["5 artisan pastry & cheese tastings", "Secret Place des Vosges shortcuts"],
      included: ["All 5 tastings", "Local art & food host"],
      excluded: ["Hotel transfer"],
      meetingPoint: "Saint-Paul Metro Exit, Rue Saint-Antoine",
      images: [
        "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=1200&auto=format&fit=crop",
      ],
      guideId: claire.id,
      destinationId: destId("paris"),
    },
    {
      title: "Montmartre Evening Ateliers & Jazz Cellar Walk",
      description:
        "Follow Picasso and Toulouse-Lautrec's hilltop studios at dusk before descending into an intimate acoustic jazz cellar in Pigalle.",
      location: "Paris, France",
      latitude: 48.8867,
      longitude: 2.3431,
      price: 92,
      duration: "3 hours",
      maxGroupSize: 6,
      category: "Nightlife",
      categories: ["Nightlife", "Art", "Cultural"],
      languages: ["English", "French"],
      highlights: ["Quiet backstreet Montmartre viewpoints", "Reserved jazz cellar entry"],
      included: ["Guide & storytelling", "1 welcome drink"],
      excluded: ["Additional bar orders"],
      meetingPoint: "Abbesses Metro Art Nouveau Entrance",
      images: [
        "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=1200&auto=format&fit=crop",
      ],
      guideId: claire.id,
      destinationId: destId("paris"),
    },
    {
      title: "Trastevere Twilight Trattorias & Ancient Aqueducts",
      description:
        "Walk Rome's oldest riverside quarter with an archaeologist, pairing Roman street classics—suppli, artichokes, and gelato—with hidden basilicas.",
      location: "Rome, Italy",
      latitude: 41.8897,
      longitude: 12.4709,
      price: 82,
      duration: "3.5 hours",
      maxGroupSize: 8,
      category: "Food",
      categories: ["Food", "History", "Nightlife"],
      languages: ["English", "Italian"],
      highlights: ["5 Roman street food stops", "Early Christian mosaics visit"],
      included: ["All food tastings", "Archaeologist guide"],
      excluded: ["Extra drinks"],
      meetingPoint: "Piazza Santa Maria in Trastevere Fountain",
      images: [
        "https://images.unsplash.com/photo-1552832230-cb7a11ddba01?w=1200&auto=format&fit=crop",
      ],
      guideId: marco.id,
      destinationId: destId("rome"),
    },
    {
      title: "Appian Way Ancient Cobblestones & Catacombs Ride",
      description:
        "Cycle or walk along the 2,300-year-old Via Appia Antica past Roman tombs, umbrella pines, and monumental aqueduct ruins.",
      location: "Rome, Italy",
      latitude: 41.8433,
      longitude: 12.533,
      price: 96,
      duration: "4 hours",
      maxGroupSize: 8,
      category: "History",
      categories: ["History", "Adventure", "Nature"],
      languages: ["English", "Italian"],
      highlights: ["Original Roman basalt road", "Aqueduct Park panorama"],
      included: ["Archaeologist guide", "Helmet & bike rental"],
      excluded: ["Catacomb ticket ($10)"],
      meetingPoint: "Porta San Sebastiano Arch",
      images: [
        "https://images.unsplash.com/photo-1529260830199-42c24126f198?w=1200&auto=format&fit=crop",
      ],
      guideId: marco.id,
      destinationId: destId("rome"),
    },
    {
      title: "Yanaka Old Tokyo Crafts & Shitamachi Coffee Walk",
      description:
        "Discover pre-war wooden storefronts, copperware workshops, and quiet neighborhood roasters in Tokyo's untouched Yanaka district.",
      location: "Tokyo, Japan",
      latitude: 35.7277,
      longitude: 139.766,
      price: 75,
      duration: "3 hours",
      maxGroupSize: 6,
      category: "Cultural",
      categories: ["Cultural", "Shopping", "Photography"],
      languages: ["English", "Japanese"],
      highlights: ["Yanaka Ginza shopping street", "Traditional woodblock print studio"],
      included: ["Hand-drip coffee tasting", "Local guide"],
      excluded: ["Personal souvenirs"],
      meetingPoint: "Nippori Station West Exit",
      images: [
        "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1200&auto=format&fit=crop",
      ],
      guideId: kenji.id,
      destinationId: destId("tokyo"),
    },
    {
      title: "Marrakech Medina Craft Guilds & Rooftop Mint Tea",
      description:
        "Navigate the labyrinth of Marrakech's leather, brass, and cedarwood souks directly with third-generation master artisans.",
      location: "Marrakech, Morocco",
      latitude: 31.6315,
      longitude: -7.9866,
      price: 62,
      duration: "3 hours",
      maxGroupSize: 8,
      category: "Shopping",
      categories: ["Shopping", "Cultural", "History"],
      languages: ["English", "Arabic", "French"],
      highlights: ["Artisan tannery & brass workshops", "Panoramic medina rooftop tea"],
      included: ["Mint tea & Moroccan pastries", "Licensed medina guide"],
      excluded: ["Personal purchases"],
      meetingPoint: "Koutoubia Mosque Gardens Fountain",
      images: [
        "https://images.unsplash.com/photo-1597212618440-806262de4f6b?w=1200&auto=format&fit=crop",
      ],
      guideId: tariq.id,
      destinationId: destId("marrakech"),
    },
    {
      title: "Reykjavik Coastal Lava Fields & Geothermal Bakery",
      description:
        "Walk Iceland's volcanic coastline, learn how geothermal heat bakes traditional rye bread underground, and sample fresh Nordic seafood.",
      location: "Reykjavik, Iceland",
      latitude: 64.1475,
      longitude: -21.9347,
      price: 118,
      duration: "3.5 hours",
      maxGroupSize: 6,
      category: "Nature",
      categories: ["Nature", "Adventure", "Food"],
      languages: ["English"],
      highlights: ["Geothermal rye bread tasting", "North Atlantic basalt shoreline"],
      included: ["Tastings & hot chocolate", "Local nature guide"],
      excluded: ["Thermal lagoon admission"],
      meetingPoint: "Harpa Concert Hall Main Lobby",
      images: [
        "https://images.unsplash.com/photo-1504893524553-b855bce32c67?w=1200&auto=format&fit=crop",
      ],
      guideId: sofia.id,
      destinationId: destId("reykjavik"),
    },
    {
      title: "Cusco San Blas Stone Lanes & Andean Weaving Studio",
      description:
        "Explore Inca-foundation alleyways in San Blas, visit a cooperative of Chinchero weavers, and taste single-origin Cusco cacao.",
      location: "Cusco, Peru",
      latitude: -13.515,
      longitude: -71.9735,
      price: 58,
      duration: "3 hours",
      maxGroupSize: 8,
      category: "Cultural",
      categories: ["Cultural", "Art", "History"],
      languages: ["English", "Spanish"],
      highlights: ["Twelve-Angled Stone architectural walk", "Natural dye & weaving demo"],
      included: ["Single-origin cacao tasting", "Bilingual local guide"],
      excluded: ["Museum passes"],
      meetingPoint: "Plaza San Blas Stone Fountain",
      images: [
        "https://images.unsplash.com/photo-1526392060635-9d6019884377?w=1200&auto=format&fit=crop",
      ],
      guideId: marco.id,
      destinationId: destId("cusco"),
    },
  ];

  const createdListings = [];
  for (const l of listingSeeds) {
    const existing = await prisma.listing.findFirst({
      where: { title: l.title },
    });
    if (existing) {
      createdListings.push(existing);
    } else {
      const created = await prisma.listing.create({
        data: { ...l, status: ListingStatus.ACTIVE },
      });
      createdListings.push(created);
    }
  }

  // 5. Seed Availability blocks for Guides (if empty)
  const existingAvailability = await prisma.availability.count();
  if (existingAvailability === 0) {
    const d1 = new Date(Date.now() + 20 * 86400000);
    d1.setUTCHours(0, 0, 0, 0);
    const d2 = new Date(Date.now() + 25 * 86400000);
    d2.setUTCHours(0, 0, 0, 0);
    await prisma.availability.createMany({
      data: [
        {
          guideId: kenji.id,
          date: d1,
          startTime: new Date(d1.getTime() + 9 * 3600000),
          endTime: new Date(d1.getTime() + 17 * 3600000),
          isAvailable: false,
        },
        {
          guideId: sofia.id,
          date: d2,
          startTime: new Date(d2.getTime() + 9 * 3600000),
          endTime: new Date(d2.getTime() + 17 * 3600000),
          isAvailable: true,
        },
      ],
      skipDuplicates: true,
    });
  }

  // 6. Seed Reviews, Completed Bookings & Paid Payments (if no reviews yet)
  const existingReviews = await prisma.review.count();
  if (existingReviews === 0 && createdListings.length >= 11) {
    const reviewSamples = [
      {
        touristId: elena.id,
        listingId: createdListings[0]!.id,
        rating: 5,
        comment:
          "Kenji knew the exact alleyways that stay completely quiet at 7 AM. The private tea stop made the morning unforgettable.",
      },
      {
        touristId: sam.id,
        listingId: createdListings[0]!.id,
        rating: 5,
        comment:
          "Thoughtful pacing, zero tourist traps, and deep architectural detail. Worth every dollar.",
      },
      {
        touristId: elena.id,
        listingId: createdListings[3]!.id,
        rating: 5,
        comment:
          "Sofia showed us viewpoints we never would have found on Google Maps and the tasca food was phenomenal.",
      },
      {
        touristId: sam.id,
        listingId: createdListings[6]!.id,
        rating: 4.8,
        comment:
          "Crossing to Kadikoy with Tariq felt like exploring the city with an old friend. Bring an appetite!",
      },
      {
        touristId: maya.id,
        listingId: createdListings[8]!.id,
        rating: 4.9,
        comment:
          "Claire's bakery stops in Le Marais were extraordinary and the courtyard history brought the neighborhood to life.",
      },
      {
        touristId: maya.id,
        listingId: createdListings[10]!.id,
        rating: 5,
        comment:
          "Marco's archaeology background made every piazza story vivid, and the Trastevere suppli stop was a highlight.",
      },
    ];

    for (const [i, sample] of reviewSamples.entries()) {
      const listing = createdListings.find((l) => l.id === sample.listingId)!;
      const booking = await prisma.booking.create({
        data: {
          touristId: sample.touristId,
          listingId: sample.listingId,
          date: new Date(Date.now() - (i + 3) * 86400000),
          groupSize: 2,
          totalPrice: listing.price * 2,
          status: BookingStatus.COMPLETED,
        },
      });
      await prisma.payment.create({
        data: {
          bookingId: booking.id,
          transactionId: `DEMO-TXN-${i + 1}`,
          amount: listing.price * 2,
          status: PaymentStatus.PAID,
        },
      });
      await prisma.review.create({
        data: {
          touristId: sample.touristId,
          listingId: sample.listingId,
          bookingId: booking.id,
          rating: sample.rating,
          comment: sample.comment,
        },
      });
    }

    // Add 1 upcoming CONFIRMED booking + 1 PENDING booking for demo richness
    const confirmedListing = createdListings[1]!;
    const pendingListing = createdListings[4]!;
    await prisma.booking.create({
      data: {
        touristId: elena.id,
        listingId: confirmedListing.id,
        date: new Date(Date.now() + 10 * 86400000),
        groupSize: 2,
        totalPrice: confirmedListing.price * 2,
        status: BookingStatus.CONFIRMED,
      },
    });
    await prisma.booking.create({
      data: {
        touristId: maya.id,
        listingId: pendingListing.id,
        date: new Date(Date.now() + 14 * 86400000),
        groupSize: 1,
        totalPrice: pendingListing.price,
        status: BookingStatus.PENDING,
        holdExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    });
  }

  // 7. Seed Wishlist items for demo travelers
  const wishlistPairs: Array<[typeof elena, (typeof createdListings)[number] | undefined]> = [
    [elena, createdListings[1]],
    [elena, createdListings[8]],
    [sam, createdListings[3]],
    [maya, createdListings[0]],
  ];
  for (const [tourist, listing] of wishlistPairs) {
    if (listing) {
      await prisma.wishlistItem.upsert({
        where: { userId_listingId: { userId: tourist.id, listingId: listing.id } },
        update: {},
        create: { userId: tourist.id, listingId: listing.id },
      });
    }
  }

  // 8. Seed initial AuditLog entries if empty
  const existingLogs = await prisma.auditLog.count();
  if (existingLogs === 0) {
    await prisma.auditLog.createMany({
      data: [
        {
          actorId: adminDemo.id,
          action: "GUIDE_VERIFIED",
          entityType: "User",
          entityId: kenji.id,
          metadata: { verified: true, guideName: kenji.name },
        },
        {
          actorId: adminDemo.id,
          action: "GUIDE_VERIFIED",
          entityType: "User",
          entityId: sofia.id,
          metadata: { verified: true, guideName: sofia.name },
        },
      ],
    });
  }

  console.info(
    `Demo marketplace seeded successfully! (${destinations.length} destinations, ${createdListings.length} tours)`
  );
};

if (require.main === module) {
  const forceDemo =
    process.argv.includes("--force-demo-seed") ||
    process.env.ALLOW_DEMO_SEED === "true";
  if (envVars.NODE_ENV === "production" && !forceDemo) {
    console.error(
      "Refusing to run demo seed in production without --force-demo-seed."
    );
    process.exit(1);
  }
  seedDemoMarketplace()
    .then(() => prisma.$disconnect())
    .catch(async (err) => {
      console.error(err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
