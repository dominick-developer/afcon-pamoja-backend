import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

const POSTS = [
  'Karibu AFCON 2027! Niko tayari kushangilia timu yetu ⚽🇹🇿',
  'Who else is traveling to Nairobi for the games?',
  'Zanzibar beaches are calling 🏖️',
  'Serengeti safari booked for next June!',
  'The new stadium looks incredible',
  'Best local food spots in Dar?',
  'Kenya vs Tanzania will be epic',
  'Anyone know good hotels near the stadium?',
  'Uganda Cranes are ready 🔥',
  'Saving up for the finals tickets!',
  'Nairobi nightlife recommendations?',
  'Can\'t wait for the opening ceremony',
  'Who\'s watching from Kampala?',
  'Tourism in East Africa is underrated',
  'Match predictions thread 👇',
  'AFCON PAMOJA is going to be historic',
  'Kariakoo market haul today 🛍️',
  'Maasai Mara never disappoints',
  'First time flying to Zanzibar!',
  'Football unites us all 🌍',
];

const COMMENTS = ['Safi sana!', 'Niko pamoja!', 'Let\'s go!', 'Amazing!', 'Can\'t wait!', 'Nice!', 'True!'];

async function ensureFanUser(n: number): Promise<string> {
  const email = `seed-fan-${n}@afcon-seed.test`;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing.id;

  const country = await prisma.country.findFirst({
    where: { isoCode: n % 3 === 0 ? 'TZ' : n % 3 === 1 ? 'KE' : 'UG' },
  });
  const passwordHash = await argon2.hash('Test12345', { type: argon2.argon2id });

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          fullName: `Seed Fan ${n}`,
          countryId: country?.id,
          language: country?.defaultLocale ?? 'en',
        },
      },
      preferences: { create: {} },
      userRoles: {
        create: {
          role: {
            connectOrCreate: {
              where: { name: 'fan' },
              create: { name: 'fan', isSystem: true },
            },
          },
        },
      },
    },
  });
  return user.id;
}

export async function seedCommunity() {
  console.log('💬 Seeding community (fan users, posts, comments, reactions)...');

  // Fan users (10)
  const userIds: string[] = [];
  for (let n = 1; n <= 10; n++) {
    userIds.push(await ensureFanUser(n));
  }
  console.log(`  ✅ ${userIds.length} fan users`);

  // Posts (30)
  let postCount = 0;
  const postIds: string[] = [];
  for (let i = 0; i < 30; i++) {
    const userId = userIds[i % userIds.length];
    const content = `${POSTS[i % POSTS.length]} #${i + 1}`;
    const existing = await prisma.post.findFirst({
      where: { userId, content },
    });
    if (existing) {
      postIds.push(existing.id);
      continue;
    }
    const post = await prisma.post.create({
      data: { userId, content },
    });
    postIds.push(post.id);
    postCount++;
  }
  console.log(`  ✅ ${postCount} posts`);

  // Comments (100)
  let commentCount = 0;
  for (let i = 0; i < 100; i++) {
    const postId = postIds[i % postIds.length];
    const userId = userIds[(i + 1) % userIds.length];
    const content = COMMENTS[i % COMMENTS.length];
    const existing = await prisma.comment.findFirst({
      where: { postId, userId, content },
    });
    if (!existing) {
      await prisma.comment.create({ data: { postId, userId, content } });
      commentCount++;
    }
  }
  console.log(`  ✅ ${commentCount} comments`);

  // Reactions (150)
  let reactionCount = 0;
  const types = ['LIKE', 'LOVE', 'WOW'] as const;
  for (let i = 0; i < 150; i++) {
    const postId = postIds[i % postIds.length];
    const userId = userIds[i % userIds.length];
    const reactionType = types[i % types.length];
    try {
      await prisma.reaction.create({ data: { postId, userId, reactionType } });
      reactionCount++;
    } catch {
      // Duplicate — skip
    }
  }
  console.log(`  ✅ ${reactionCount} reactions (deduped)`);

  // Fan groups (3)
  for (let g = 0; g < 3; g++) {
    const name = `Seed Group ${g + 1}`;
    const existing = await prisma.fanGroup.findFirst({ where: { name } });
    if (existing) continue;
    const group = await prisma.fanGroup.create({
      data: {
        name,
        description: `Sample fan group ${g + 1}`,
        createdBy: userIds[g],
      },
    });
    for (let m = 0; m < 3; m++) {
      try {
        await prisma.fanGroupMember.create({
          data: { groupId: group.id, userId: userIds[(g + m) % userIds.length] },
        });
      } catch {
        // Duplicate
      }
    }
  }
  console.log(`  ✅ 3 fan groups`);

  const templates = [
    { code: 'MATCH_REMINDER', title: 'Match Reminder', body: 'Your match starts in 1 hour' },
    { code: 'ORDER_UPDATE', title: 'Order Update', body: 'Your order status has changed' },
    { code: 'BOOKING_CONFIRMED', title: 'Booking Confirmed', body: 'Your booking is confirmed' },
    { code: 'WELCOME', title: 'Welcome', body: 'Welcome to AFCON PAMOJA 2027' },
    { code: 'PROMOTION', title: 'Promotion', body: 'Special offers just for you' },
  ];
  for (const t of templates) {
    const existing = await prisma.notificationTemplate.findUnique({
      where: { templateCode: t.code },
    });
    if (!existing) {
      await prisma.notificationTemplate.create({
        data: { templateCode: t.code, title: t.title, body: t.body, language: 'en' },
      });
    }
  }
  console.log(`  ✅ ${templates.length} notification templates`);