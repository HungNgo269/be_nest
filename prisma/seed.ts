import {
  PrismaClient,
  FriendshipStatus,
  NotificationType,
} from '@prisma/client';
import { Prisma } from '@prisma/client';

const prisma = new PrismaClient();

function generateId(): string {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000000);
  return `${timestamp}${random}`;
}

function generateFakeEmbedding(): number[] {
  const embedding: number[] = [];
  for (let i = 0; i < 1024; i++) {
    embedding.push(Math.random() * 2 - 1);
  }
  return embedding;
}

function embeddingToSql(embedding: number[]): Prisma.Sql {
  const vectorString = `[${embedding.join(',')}]`;
  return Prisma.sql`${vectorString}`;
}

async function main() {
  console.log('🌱 Starting seed with embeddings...');

  console.log('🗑️  Clearing existing data...');
  await prisma.notification.deleteMany();
  await prisma.like.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.friendship.deleteMany();
  await prisma.post.deleteMany();
  await prisma.user.deleteMany();

  // Create Users with embeddings
  console.log('👥 Creating users with bio embeddings...');

  const userBios = [
    'Developer | Coffee lover ☕ | Hanoi',
    'Designer 🎨 | Travel enthusiast | HCMC',
    'Foodie 🍜 | Photographer | Da Nang',
    'Gamer 🎮 | Tech geek | Hanoi',
    'Yoga instructor 🧘‍♀️ | Healthy lifestyle',
  ];

  const users: Array<{ id: string }> = [];

  for (let i = 0; i < 5; i++) {
    const userId = generateId();
    const bio = userBios[i];
    const bioEmbedding = generateFakeEmbedding();

    await prisma.$executeRaw`
      INSERT INTO "User" (
        id, name, email, bio, "bioEmbedding", gender, "avatarUrl", 
        latitude, longitude, "createdAt", "updatedAt"
      ) VALUES (
        ${userId},
        ${['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Minh Châu', 'Phạm Đức Duy', 'Hoàng Thị Em'][i]},
        ${['an@example.com', 'binh@example.com', 'chau@example.com', 'duy@example.com', 'em@example.com'][i]},
        ${bio},
        ${embeddingToSql(bioEmbedding)}::vector,
        ${['MALE', 'FEMALE', 'FEMALE', 'MALE', 'FEMALE'][i]}::"Gender",
        ${`https://i.pravatar.cc/150?img=${[12, 45, 32, 68, 28][i]}`},
        ${[21.0285, 10.8231, 16.0544, 21.0245, 10.7769][i]},
        ${[105.8542, 106.6297, 108.2022, 105.8412, 106.7009][i]},
        NOW(),
        NOW()
      )
    `;

    users.push({ id: userId });
  }

  console.log(`✅ Created ${users.length} users with embeddings`);

  const createdUsers = await prisma.user.findMany();

  console.log('🤝 Creating friendships...');
  const friendships = await Promise.all([
    prisma.friendship.create({
      data: {
        id: generateId(),
        senderId: createdUsers[0].id,
        receiverId: createdUsers[1].id,
        status: FriendshipStatus.ACCEPTED,
      },
    }),
    prisma.friendship.create({
      data: {
        id: generateId(),
        senderId: createdUsers[0].id,
        receiverId: createdUsers[2].id,
        status: FriendshipStatus.ACCEPTED,
      },
    }),
    prisma.friendship.create({
      data: {
        id: generateId(),
        senderId: createdUsers[3].id,
        receiverId: createdUsers[0].id,
        status: FriendshipStatus.PENDING,
      },
    }),
    prisma.friendship.create({
      data: {
        id: generateId(),
        senderId: createdUsers[1].id,
        receiverId: createdUsers[2].id,
        status: FriendshipStatus.ACCEPTED,
      },
    }),
  ]);

  console.log(`✅ Created ${friendships.length} friendships`);

  console.log('📝 Creating posts with content embeddings...');

  const postContents = [
    'Hôm nay thử nghiệm NestJS + Prisma, smooth quá! 🚀',
    'Coffee và code - combo hoàn hảo ☕👨‍💻',
    'New design for mobile app 🎨✨ Mọi người nghĩ sao?',
    'Bún chả Hà Nội đích thực 🍜 Ai đói chưa?',
    'Just finished Elden Ring! Best game ever 🎮🔥',
    'Morning yoga session 🧘‍♀️ Starting the day right!',
  ];

  const postMediaUrls = [
    ['https://picsum.photos/800/600?random=1'],
    [],
    [
      'https://picsum.photos/800/600?random=2',
      'https://picsum.photos/800/600?random=3',
    ],
    ['https://picsum.photos/800/600?random=4'],
    [],
    ['https://picsum.photos/800/600?random=5'],
  ];

  const postAuthors = [0, 0, 1, 2, 3, 4];

  const posts: Array<{ id: string }> = [];

  for (let i = 0; i < postContents.length; i++) {
    const postId = generateId();
    const content = postContents[i];
    const contentEmbedding = generateFakeEmbedding();
    const authorId = createdUsers[postAuthors[i]].id;

    await prisma.$executeRaw`
      INSERT INTO "Post" (
        id, content, "contentEmbedding", "mediaUrls", "likesCount",
        "authorId", "createdAt", "updatedAt"
      ) VALUES (
        ${postId},
        ${content},
        ${embeddingToSql(contentEmbedding)}::vector,
        ${postMediaUrls[i]},
        0,
        ${authorId},
        NOW(),
        NOW()
      )
    `;

    posts.push({ id: postId });
  }

  console.log(`✅ Created ${posts.length} posts with embeddings`);

  const createdPosts = await prisma.post.findMany();

  console.log('💬 Creating comments...');
  const comments = await Promise.all([
    prisma.comment.create({
      data: {
        id: generateId(),
        content: 'Prisma type-safe quá xịn! Mình cũng đang dùng',
        postId: createdPosts[0].id,
        authorId: createdUsers[1].id,
      },
    }),
    prisma.comment.create({
      data: {
        id: generateId(),
        content: 'Tutorial đi bạn ơi!',
        postId: createdPosts[0].id,
        authorId: createdUsers[2].id,
      },
    }),
    prisma.comment.create({
      data: {
        id: generateId(),
        content: 'Đẹp quá! Color palette rất hài hòa 👏',
        postId: createdPosts[2].id,
        authorId: createdUsers[0].id,
      },
    }),
    prisma.comment.create({
      data: {
        id: generateId(),
        content: 'Nhìn ngon quá! Quán nào vậy bạn?',
        postId: createdPosts[3].id,
        authorId: createdUsers[1].id,
      },
    }),
    prisma.comment.create({
      data: {
        id: generateId(),
        content: 'Mình mới chơi được nửa game thôi, khó vãi 😅',
        postId: createdPosts[4].id,
        authorId: createdUsers[0].id,
      },
    }),
  ]);

  console.log(`✅ Created ${comments.length} comments`);

  // Create Likes
  console.log('❤️ Creating likes...');
  const likes = await Promise.all([
    // Post 0: 3 likes
    prisma.like.create({
      data: {
        id: generateId(),
        userId: createdUsers[1].id,
        postId: createdPosts[0].id,
      },
    }),
    prisma.like.create({
      data: {
        id: generateId(),
        userId: createdUsers[2].id,
        postId: createdPosts[0].id,
      },
    }),
    prisma.like.create({
      data: {
        id: generateId(),
        userId: createdUsers[3].id,
        postId: createdPosts[0].id,
      },
    }),
    // Post 2: 2 likes
    prisma.like.create({
      data: {
        id: generateId(),
        userId: createdUsers[0].id,
        postId: createdPosts[2].id,
      },
    }),
    prisma.like.create({
      data: {
        id: generateId(),
        userId: createdUsers[2].id,
        postId: createdPosts[2].id,
      },
    }),
    // Post 3: 2 likes
    prisma.like.create({
      data: {
        id: generateId(),
        userId: createdUsers[1].id,
        postId: createdPosts[3].id,
      },
    }),
    prisma.like.create({
      data: {
        id: generateId(),
        userId: createdUsers[0].id,
        postId: createdPosts[3].id,
      },
    }),
  ]);

  // Update post likes count
  await prisma.post.update({
    where: { id: createdPosts[0].id },
    data: { likesCount: 3 },
  });
  await prisma.post.update({
    where: { id: createdPosts[2].id },
    data: { likesCount: 2 },
  });
  await prisma.post.update({
    where: { id: createdPosts[3].id },
    data: { likesCount: 2 },
  });

  console.log(`✅ Created ${likes.length} likes`);

  // Create Notifications
  console.log('🔔 Creating notifications...');
  const notifications = await Promise.all([
    prisma.notification.create({
      data: {
        id: generateId(),
        userId: createdUsers[0].id,
        type: NotificationType.LIKE,
        actorId: createdUsers[1].id,
        referenceId: createdPosts[0].id,
        message: 'Trần Thị Bình đã thích bài viết của bạn',
        isRead: false,
      },
    }),
    prisma.notification.create({
      data: {
        id: generateId(),
        userId: createdUsers[0].id,
        type: NotificationType.COMMENT,
        actorId: createdUsers[2].id,
        referenceId: comments[1].id,
        message: 'Lê Minh Châu đã bình luận về bài viết của bạn',
        isRead: false,
      },
    }),
    prisma.notification.create({
      data: {
        id: generateId(),
        userId: createdUsers[0].id,
        type: NotificationType.FRIEND_REQUEST,
        actorId: createdUsers[3].id,
        referenceId: friendships[2].id,
        message: 'Phạm Đức Duy đã gửi lời mời kết bạn',
        isRead: false,
      },
    }),
    prisma.notification.create({
      data: {
        id: generateId(),
        userId: createdUsers[1].id,
        type: NotificationType.FRIEND_ACCEPTED,
        actorId: createdUsers[0].id,
        referenceId: friendships[0].id,
        message: 'Nguyễn Văn An đã chấp nhận lời mời kết bạn',
        isRead: true,
      },
    }),
  ]);

  console.log(`✅ Created ${notifications.length} notifications`);

  console.log('');
  console.log('🎉 Seed with embeddings completed successfully!');
  console.log('');
  console.log('📊 Summary:');
  console.log(`   - Users: ${createdUsers.length} (with bio embeddings)`);
  console.log(`   - Posts: ${createdPosts.length} (with content embeddings)`);
  console.log(`   - Comments: ${comments.length}`);
  console.log(`   - Likes: ${likes.length}`);
  console.log(`   - Friendships: ${friendships.length}`);
  console.log(`   - Notifications: ${notifications.length}`);
  console.log('');
  console.log('🔍 Vector dimensions: 1024 (OpenAI text-embedding-3-small)');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
